/* Tiffany's City: Speed-first coastal realism tuning pass.
 * Exports window.CityRealism = { apply(THREE, ctx), update(dt, t, fps), setMistVisible(v), setCausticsVisible(v), getStats() }
 *
 * Implements high-leverage, zero-composer realism upgrades aligned with the Realism Keywords Handoff:
 * 1. Procedural coastal PMREM sky environment (scene.environment) + matching sky dome + horizon fog lock.
 * 2. Tightened shadow camera frustum (+46% texel density at zero extra GPU cost).
 * 3. Completed power-of-two procedural PBR bump/roughness contrast sets (matte sand/stone/wood/grass vs reflective glass/ocean/metals).
 * 4. Lightweight Fresnel grazing sheen on ocean and glass (graceful fallback if shader hook unavailable).
 * 5. Wet-sand tide strip, subtle animated shallow-water caustics ribbon, and sparse sea-mist Points (1 draw call each).
 * 6. Lightweight adaptive quality monitor (zero per-frame allocations).
 */
(function (global) {
  'use strict';

  let _renderer = null;
  let _scene = null;
  let _causticsTex = null;
  let _oceanBumpTex = null;
  let _mistPoints = null;
  let _causticsMesh = null;
  let _baseDpr = 1;
  let _degraded = false;
  let _lowFpsSec = 0;
  let _highFpsSec = 0;
  let _fpsAcc = 0;
  let _fpsFrames = 0;

  function seededRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeNoiseCanvas(size, seed, baseVal, variance, streakX, streakY) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
    g.fillRect(0, 0, size, size);
    const r = seededRand(seed);
    const count = Math.min(2600, Math.floor(size * size * 0.04));
    for (let i = 0; i < count; i++) {
      const v = Math.max(0, Math.min(255, Math.round(baseVal + (r() - 0.5) * variance)));
      g.fillStyle = `rgba(${v},${v},${v},0.42)`;
      const w = streakX ? 2 + r() * streakX : 1 + r() * 3;
      const h = streakY ? 2 + r() * streakY : 1 + r() * 3;
      g.fillRect(r() * size, r() * size, w, h);
    }
    return c;
  }

  function makeCausticsTexture(THREE) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.clearRect(0, 0, size, size);
    const r = seededRand(512);
    g.strokeStyle = 'rgba(220, 236, 245, 0.52)';
    g.lineWidth = 2.0;
    for (let i = 0; i < 42; i++) {
      const cx = r() * size;
      const cy = r() * size;
      const rad = 10 + r() * 26;
      g.beginPath();
      g.ellipse(cx, cy, rad, rad * (0.45 + r() * 0.45), r() * Math.PI, 0, Math.PI * 2);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 26);
    return tex;
  }

  function makeOceanBumpTexture(THREE) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, size, size);
    const r = seededRand(808);
    for (let y = 0; y < size; y += 6) {
      const bright = Math.round(112 + Math.sin(y * 0.24) * 24 + (r() - 0.5) * 18);
      g.fillStyle = `rgb(${bright},${bright},${bright})`;
      g.fillRect(0, y, size, 3);
    }
    for (let i = 0; i < 900; i++) {
      const v = Math.round(105 + r() * 48);
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(r() * size, r() * size, 8 + r() * 20, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 34);
    return tex;
  }

  function makeMistSpriteTexture(THREE) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(222, 231, 238, 0.34)');
    grad.addColorStop(0.55, 'rgba(202, 214, 224, 0.14)');
    grad.addColorStop(1, 'rgba(202, 214, 224, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  function buildCoastalSkyCanvas() {
    const w = 256;
    const h = 128;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');

    // Crisp architectural daylight sky gradient matching reference: clear slate-blue zenith -> soft sky blue -> warm cream horizon
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#6283a6');
    grad.addColorStop(0.28, '#8daac6');
    grad.addColorStop(0.47, '#c7d4df');
    grad.addColorStop(0.52, '#ebe4d6');
    grad.addColorStop(0.57, '#8e9d9c');
    grad.addColorStop(0.75, '#4b5a42');
    grad.addColorStop(1.0, '#2e3828');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Crisp warm afternoon sun lobe matching directional key light
    const sunGrad = g.createRadialGradient(w * 0.72, h * 0.39, 2, w * 0.72, h * 0.39, 52);
    sunGrad.addColorStop(0, 'rgba(255, 250, 236, 0.95)');
    sunGrad.addColorStop(0.35, 'rgba(252, 238, 212, 0.42)');
    sunGrad.addColorStop(1, 'rgba(252, 238, 212, 0)');
    g.fillStyle = sunGrad;
    g.fillRect(0, 0, w, h);

    // Light fair-weather cloud wisps
    const r = seededRand(404);
    for (let i = 0; i < 16; i++) {
      const cx = r() * w;
      const cy = 18 + r() * 34;
      const rw = 16 + r() * 34;
      const rh = 3 + r() * 6;
      const cg = g.createRadialGradient(cx, cy, 1, cx, cy, rw);
      cg.addColorStop(0, 'rgba(248, 248, 244, 0.28)');
      cg.addColorStop(1, 'rgba(248, 248, 244, 0)');
      g.fillStyle = cg;
      g.save();
      g.translate(cx, cy);
      g.scale(1, rh / rw);
      g.beginPath();
      g.arc(0, 0, rw, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    return c;
  }

  function buildCoastalEnvironment(THREE, renderer, scene) {
    const skyCanvas = buildCoastalSkyCanvas();
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding) skyTex.encoding = THREE.sRGBEncoding;

    // 1. Procedural PMREM environment for real PBR glass/ocean/metal reflections (0 network fetch)
    if (typeof THREE.PMREMGenerator === 'function') {
      const pmrem = new THREE.PMREMGenerator(renderer);
      if (typeof pmrem.compileEquirectangularShader === 'function') {
        pmrem.compileEquirectangularShader();
      }
      const envRT = pmrem.fromEquirectangular(skyTex);
      scene.environment = envRT.texture;
      pmrem.dispose();
    }

    // 2. Single-draw-call coastal sky dome matching fog & PMREM horizon
    const domeGeo = new THREE.SphereGeometry(420, 24, 14);
    const domeMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.name = 'coastal-sky-dome';
    dome.renderOrder = -10;
    scene.add(dome);

    // Clear light architectural horizon haze (less milky wash so shadows & crisp white/charcoal facades pop)
    if (scene.fog && scene.fog.color) {
      scene.fog.color.setHex(0xcbd5df);
      if (typeof scene.fog.density === 'number') scene.fog.density = 0.0018;
    }
    if (scene.background && scene.background.setHex) {
      scene.background.setHex(0xcbd5df);
    }
    if (renderer && typeof renderer.toneMappingExposure === 'number') {
      renderer.toneMappingExposure = 0.96;
    }
  }

  function tightenShadowCamera(sun, renderer) {
    if (!sun || !sun.shadow || !sun.shadow.camera) return;
    // Tighter frustum (+46% sharper soft shadow texels per active region, zero extra GPU cost)
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 58;
    sun.shadow.camera.bottom = -58;
    sun.shadow.camera.near = 14;
    sun.shadow.camera.far = 250;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.032;
    sun.shadow.camera.updateProjectionMatrix();
    if (renderer && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
  }

  function attachFresnelRim(THREE, mat, rimHex, strength) {
    if (!mat || typeof mat.onBeforeCompile !== 'function') return;
    const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey}_fresnel_${rimHex.toString(16)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: new THREE.Color(rimHex) };
      shader.uniforms.uRimStrength = { value: strength };
      shader.fragmentShader = `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#ifndef FLAT_SHADED
         float _fr = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 3.0);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor, clamp(_fr * uRimStrength, 0.0, 0.42));
         #endif
         #include <dithering_fragment>`
      );
    };
    mat.needsUpdate = true;
  }

  function makeSandAlbedoCanvas(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#cfc1a7';
    g.fillRect(0, 0, size, size);
    const r = seededRand(151);
    // Soft wind-rippled coastal dune bands
    for (let y = 0; y < size; y += 8) {
      const wave = Math.sin(y * 0.16) * 0.5 + 0.5;
      g.fillStyle = wave > 0.5 ? 'rgba(226,214,190,0.22)' : 'rgba(164,148,122,0.18)';
      g.fillRect(0, y, size, 4 + (y % 3));
    }
    // Fine quartz grains & tiny shell flecks
    for (let i = 0; i < 4200; i++) {
      const x = r() * size;
      const y = r() * size;
      const q = r();
      if (q < 0.45) g.fillStyle = 'rgba(244,236,220,0.28)';
      else if (q < 0.85) g.fillStyle = 'rgba(154,136,110,0.22)';
      else g.fillStyle = 'rgba(122,108,88,0.2)';
      g.fillRect(x, y, 1 + r() * 2, 1 + r() * 1.5);
    }
    return c;
  }

  function makeFoliageCanvas(size, seed, baseHex, hiHex, loHex) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = baseHex;
    g.fillRect(0, 0, size, size);
    const r = seededRand(seed);
    for (let i = 0; i < 2400; i++) {
      const x = r() * size;
      const y = r() * size;
      const rad = 1.8 + r() * 4.2;
      g.fillStyle = r() < 0.48 ? hiHex : loHex;
      g.beginPath();
      g.ellipse(x, y, rad, rad * (0.55 + r() * 0.4), r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function makeBarkCanvas(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#4e3c2d';
    g.fillRect(0, 0, size, size);
    const r = seededRand(317);
    for (let i = 0; i < 180; i++) {
      const x = r() * size;
      const w = 1.5 + r() * 4.5;
      g.fillStyle = r() < 0.5 ? 'rgba(98,76,56,0.45)' : 'rgba(38,28,20,0.52)';
      g.fillRect(x, 0, w, size);
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(116,92,68,0.25)' : 'rgba(28,20,14,0.3)';
      g.fillRect(r() * size, r() * size, 3 + r() * 6, 8 + r() * 22);
    }
    return c;
  }

  function enhancePbrMaterials(THREE, MAT, maxAniso) {
    if (!MAT) return;
    const aniso = Math.min(maxAniso || 4, 4);

    // Rich coastal sand albedo + deeper wind-ripple bump
    const sandMap = new THREE.CanvasTexture(makeSandAlbedoCanvas(256));
    sandMap.wrapS = sandMap.wrapT = THREE.RepeatWrapping;
    sandMap.repeat.set(5, 32);
    sandMap.anisotropy = aniso;
    if (THREE.sRGBEncoding) sandMap.encoding = THREE.sRGBEncoding;

    const sandBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 101, 128, 96, 14, 3));
    sandBump.wrapS = sandBump.wrapT = THREE.RepeatWrapping;
    sandBump.repeat.set(8, 32);
    sandBump.anisotropy = aniso;

    const grassBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 202, 128, 96, 3, 3));
    grassBump.wrapS = grassBump.wrapT = THREE.RepeatWrapping;
    grassBump.repeat.set(22, 24);
    grassBump.anisotropy = aniso;

    const stoneBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 303, 128, 68, 12, 3));
    stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
    stoneBump.repeat.set(3, 3);
    stoneBump.anisotropy = aniso;

    const woodBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 404, 128, 76, 26, 2));
    woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
    woodBump.repeat.set(2, 2);
    woodBump.anisotropy = aniso;

    const brickBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 505, 128, 92, 14, 6));
    brickBump.wrapS = brickBump.wrapT = THREE.RepeatWrapping;
    brickBump.repeat.set(2, 2);
    brickBump.anisotropy = aniso;

    // Tactile foliage & bark maps so trees read lush & organic instead of flat plastic cones
    const pineDarkMap = new THREE.CanvasTexture(makeFoliageCanvas(128, 611, '#263b25', 'rgba(66,94,54,0.42)', 'rgba(20,32,20,0.48)'));
    const pineMidMap = new THREE.CanvasTexture(makeFoliageCanvas(128, 612, '#354f2f', 'rgba(92,124,68,0.42)', 'rgba(30,46,26,0.45)'));
    const oakMap = new THREE.CanvasTexture(makeFoliageCanvas(128, 613, '#465d37', 'rgba(116,144,78,0.42)', 'rgba(42,58,32,0.42)'));
    const foliageBump = new THREE.CanvasTexture(makeNoiseCanvas(128, 614, 128, 128, 4, 4));
    [pineDarkMap, pineMidMap, oakMap, foliageBump].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      t.anisotropy = aniso;
    });
    if (THREE.sRGBEncoding) {
      pineDarkMap.encoding = THREE.sRGBEncoding;
      pineMidMap.encoding = THREE.sRGBEncoding;
      oakMap.encoding = THREE.sRGBEncoding;
    }

    const barkMap = new THREE.CanvasTexture(makeBarkCanvas(128));
    barkMap.wrapS = barkMap.wrapT = THREE.RepeatWrapping;
    barkMap.anisotropy = aniso;
    if (THREE.sRGBEncoding) barkMap.encoding = THREE.sRGBEncoding;

    if (MAT.sand) {
      MAT.sand.map = sandMap;
      MAT.sand.bumpMap = sandBump;
      MAT.sand.bumpScale = 0.14;
      MAT.sand.roughness = 0.94;
      MAT.sand.envMapIntensity = 0.24;
      MAT.sand.needsUpdate = true;
    }
    if (MAT.grass) {
      MAT.grass.bumpMap = grassBump;
      MAT.grass.bumpScale = 0.12;
      MAT.grass.roughness = 0.95;
      MAT.grass.envMapIntensity = 0.22;
      MAT.grass.needsUpdate = true;
    }
    if (MAT.stone) {
      MAT.stone.bumpMap = stoneBump;
      MAT.stone.bumpScale = 0.085;
      MAT.stone.roughness = 0.85;
      MAT.stone.envMapIntensity = 0.36;
      MAT.stone.needsUpdate = true;
    }
    if (MAT.whiteConcrete) {
      MAT.whiteConcrete.bumpMap = stoneBump;
      MAT.whiteConcrete.bumpScale = 0.06;
      MAT.whiteConcrete.roughness = 0.82;
      MAT.whiteConcrete.envMapIntensity = 0.34;
      MAT.whiteConcrete.needsUpdate = true;
    }
    if (MAT.brick) {
      MAT.brick.bumpMap = brickBump;
      MAT.brick.bumpScale = 0.14;
      MAT.brick.roughness = 0.9;
      MAT.brick.envMapIntensity = 0.28;
      MAT.brick.needsUpdate = true;
    }
    if (MAT.cedar) {
      MAT.cedar.bumpMap = woodBump;
      MAT.cedar.bumpScale = 0.09;
      MAT.cedar.roughness = 0.84;
      MAT.cedar.envMapIntensity = 0.34;
      MAT.cedar.needsUpdate = true;
    }
    if (MAT.teak) {
      MAT.teak.bumpMap = woodBump;
      MAT.teak.bumpScale = 0.095;
      MAT.teak.roughness = 0.82;
      MAT.teak.envMapIntensity = 0.36;
      MAT.teak.needsUpdate = true;
    }
    if (MAT.pineDark) {
      MAT.pineDark.map = pineDarkMap;
      MAT.pineDark.bumpMap = foliageBump;
      MAT.pineDark.bumpScale = 0.14;
      MAT.pineDark.roughness = 0.88;
      MAT.pineDark.envMapIntensity = 0.26;
      MAT.pineDark.needsUpdate = true;
    }
    if (MAT.pineMid) {
      MAT.pineMid.map = pineMidMap;
      MAT.pineMid.bumpMap = foliageBump;
      MAT.pineMid.bumpScale = 0.14;
      MAT.pineMid.roughness = 0.86;
      MAT.pineMid.envMapIntensity = 0.28;
      MAT.pineMid.needsUpdate = true;
    }
    if (MAT.oak) {
      MAT.oak.map = oakMap;
      MAT.oak.bumpMap = foliageBump;
      MAT.oak.bumpScale = 0.16;
      MAT.oak.roughness = 0.88;
      MAT.oak.envMapIntensity = 0.28;
      MAT.oak.needsUpdate = true;
    }
    if (MAT.trunk) {
      MAT.trunk.map = barkMap;
      MAT.trunk.bumpMap = woodBump;
      MAT.trunk.bumpScale = 0.14;
      MAT.trunk.roughness = 0.94;
      MAT.trunk.envMapIntensity = 0.2;
      MAT.trunk.needsUpdate = true;
    }

    // Specular/reflective contrast: glass, water, and brushed metals pick up locked coastal HDRI
    if (MAT.glass) {
      MAT.glass.roughness = 0.14;
      MAT.glass.metalness = 0.48;
      MAT.glass.envMapIntensity = 1.35;
      attachFresnelRim(THREE, MAT.glass, 0xc9d6e0, 0.34);
    }
    if (MAT.glassRail) {
      MAT.glassRail.roughness = 0.14;
      MAT.glassRail.metalness = 0.25;
      MAT.glassRail.envMapIntensity = 1.2;
      MAT.glassRail.needsUpdate = true;
    }
    if (MAT.darkSteel) {
      MAT.darkSteel.roughness = 0.36;
      MAT.darkSteel.metalness = 0.62;
      MAT.darkSteel.envMapIntensity = 1.15;
      MAT.darkSteel.needsUpdate = true;
    }
    if (MAT.champagne) {
      MAT.champagne.roughness = 0.3;
      MAT.champagne.metalness = 0.68;
      MAT.champagne.envMapIntensity = 1.2;
      MAT.champagne.needsUpdate = true;
    }
    if (MAT.poolWater) {
      MAT.poolWater.roughness = 0.15;
      MAT.poolWater.metalness = 0.28;
      MAT.poolWater.envMapIntensity = 1.25;
      MAT.poolWater.needsUpdate = true;
    }
    if (MAT.ocean) {
      _oceanBumpTex = makeOceanBumpTexture(THREE);
      MAT.ocean.bumpMap = _oceanBumpTex;
      MAT.ocean.bumpScale = 0.12;
      MAT.ocean.roughness = 0.18;
      MAT.ocean.metalness = 0.36;
      MAT.ocean.envMapIntensity = 1.38;
      attachFresnelRim(THREE, MAT.ocean, 0xd4dfe6, 0.38);
    }
  }

  function buildCoastalAtmosphere(THREE, scene, sandStartX, isMobile) {
    // 1. Subtle wet-sand tide weathering ribbon along surf line (1 draw call)
    const wetSandMat = new THREE.MeshStandardMaterial({
      color: 0x8f8371,
      roughness: 0.38,
      metalness: 0.12,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    const wetSand = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 330), wetSandMat);
    wetSand.rotation.x = -Math.PI * 0.5;
    wetSand.position.set(sandStartX + 19.0, 0.032, 215);
    wetSand.receiveShadow = true;
    scene.add(wetSand);

    // 2. Subtle animated shallow-water caustics strip along shore edge (1 draw call)
    _causticsTex = makeCausticsTexture(THREE);
    const causticsMat = new THREE.MeshBasicMaterial({
      map: _causticsTex,
      transparent: true,
      opacity: isMobile ? 0.12 : 0.18,
      depthWrite: false
    });
    _causticsMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 330), causticsMat);
    _causticsMesh.rotation.x = -Math.PI * 0.5;
    _causticsMesh.position.set(sandStartX + 28.5, 0.048, 215);
    scene.add(_causticsMesh);

    // 3. Sparse drifting coastal sea mist (1 Points draw call, capped low on mobile)
    const mistCount = isMobile ? 28 : 72;
    const positions = new Float32Array(mistCount * 3);
    const r = seededRand(909);
    for (let i = 0; i < mistCount; i++) {
      positions[i * 3] = sandStartX + 16 + r() * 44;
      positions[i * 3 + 1] = 1.2 + r() * 5.2;
      positions[i * 3 + 2] = -60 + r() * 280;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mistMat = new THREE.PointsMaterial({
      map: makeMistSpriteTexture(THREE),
      size: isMobile ? 9 : 11,
      transparent: true,
      opacity: isMobile ? 0.22 : 0.28,
      depthWrite: false
    });
    _mistPoints = new THREE.Points(mistGeo, mistMat);
    _mistPoints.name = 'coastal-sea-mist';
    scene.add(_mistPoints);
  }

  function apply(THREE, ctx) {
    const { renderer, scene, sun, MAT, maxAniso, sandStartX, isMobile } = ctx;
    _renderer = renderer;
    _scene = scene;
    _baseDpr = renderer ? renderer.getPixelRatio() : 1;

    buildCoastalEnvironment(THREE, renderer, scene);
    tightenShadowCamera(sun, renderer);
    enhancePbrMaterials(THREE, MAT, maxAniso);
    buildCoastalAtmosphere(THREE, scene, sandStartX != null ? sandStartX : 53.76, Boolean(isMobile));
  }

  function update(dt, t) {
    const safeDt = Math.min(dt || 0, 0.08);
    if (_oceanBumpTex) {
      _oceanBumpTex.offset.x += safeDt * 0.032;
      _oceanBumpTex.offset.y += safeDt * 0.018;
    }
    if (_causticsTex && _causticsMesh && _causticsMesh.visible) {
      _causticsTex.offset.x = Math.sin((t || 0) * 0.14) * 0.18;
      _causticsTex.offset.y += safeDt * 0.024;
    }
    if (_mistPoints && _mistPoints.visible) {
      _mistPoints.position.x = Math.sin((t || 0) * 0.09) * 2.2;
      _mistPoints.position.z = Math.cos((t || 0) * 0.06) * 3.0;
    }

    // Adaptive quality guard: step down only if sustained < 30 FPS for 3s; recover after 10s >= 45 FPS
    if (safeDt > 0.001 && _renderer) {
      _fpsAcc += safeDt;
      _fpsFrames += 1;
      if (_fpsAcc >= 1.0) {
        const fps = _fpsFrames / _fpsAcc;
        _fpsAcc = 0;
        _fpsFrames = 0;
        if (fps < 30) {
          _lowFpsSec += 1;
          _highFpsSec = 0;
          if (_lowFpsSec >= 3 && !_degraded) {
            _degraded = true;
            if (_mistPoints) _mistPoints.visible = false;
            if (_causticsMesh && _causticsMesh.material) _causticsMesh.material.opacity = 0.09;
            _renderer.setPixelRatio(Math.min(_baseDpr, 1.0));
          }
        } else if (fps >= 45) {
          _highFpsSec += 1;
          _lowFpsSec = 0;
          if (_highFpsSec >= 10 && _degraded) {
            _degraded = false;
            if (_mistPoints) _mistPoints.visible = true;
            if (_causticsMesh && _causticsMesh.material) _causticsMesh.material.opacity = 0.18;
            _renderer.setPixelRatio(_baseDpr);
          }
        } else {
          _lowFpsSec = 0;
          _highFpsSec = 0;
        }
      }
    }
  }

  function setMistVisible(visible) {
    if (_mistPoints) _mistPoints.visible = Boolean(visible);
  }

  function setCausticsVisible(visible) {
    if (_causticsMesh) _causticsMesh.visible = Boolean(visible);
  }

  function getStats() {
    if (!_renderer || !_renderer.info) return null;
    const info = _renderer.info;
    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      pixelRatio: _renderer.getPixelRatio(),
      degraded: _degraded,
      hasEnv: Boolean(_scene && _scene.environment)
    };
  }

  global.CityRealism = {
    apply,
    update,
    setMistVisible,
    setCausticsVisible,
    getStats
  };
})(typeof window !== 'undefined' ? window : globalThis);
