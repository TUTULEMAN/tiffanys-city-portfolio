/* Tiffany's City: 3D Property Guide character & interactive Interior Room Tour (1st & 3rd person) */
(function (global) {
  'use strict';

  const _cache = {
    threeRef: null,
    geo: null,
    tex: null,
    mat: null,
  };

  function makeNoiseRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeOakFloorMaps(THREE) {
    const r = makeNoiseRand(101);
    const size = 256;

    const cMap = document.createElement('canvas');
    cMap.width = cMap.height = size;
    const g = cMap.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = cBump.height = size;
    const gb = cBump.getContext('2d');

    const cRough = document.createElement('canvas');
    cRough.width = cRough.height = size;
    const gr = cRough.getContext('2d');

    g.fillStyle = '#8e7355';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#888';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#d0d0d0';
    gr.fillRect(0, 0, size, size);

    const plankH = 32;
    for (let row = 0; row < size / plankH; row++) {
      const y = row * plankH;
      const shade = Math.round((r() - 0.5) * 16);
      const baseR = 142 + shade;
      const baseG = 114 + Math.round(shade * 0.8);
      const baseB = 84 + Math.round(shade * 0.6);
      g.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      g.fillRect(0, y, size, plankH - 1);

      const roughVal = 198 + Math.round((r() - 0.5) * 28);
      gr.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      gr.fillRect(0, y, size, plankH - 1);

      // Subtle wood grain fibers
      for (let i = 0; i < 18; i++) {
        const gy = y + 2 + r() * (plankH - 4);
        const alpha = 0.05 + r() * 0.08;
        g.strokeStyle = r() < 0.5 ? `rgba(52,36,20,${alpha})` : `rgba(225,204,174,${alpha * 0.7})`;
        g.lineWidth = 0.8 + r() * 0.8;
        g.beginPath();
        g.moveTo(0, gy);
        g.bezierCurveTo(size * 0.3, gy + (r() - 0.5) * 3, size * 0.7, gy + (r() - 0.5) * 3, size, gy);
        g.stroke();

        gb.strokeStyle = `rgba(110,110,110,${alpha * 1.4})`;
        gb.beginPath();
        gb.moveTo(0, gy);
        gb.lineTo(size, gy);
        gb.stroke();
      }

      // Occasional organic knot
      if (r() < 0.45) {
        const kx = 28 + r() * (size - 56);
        const ky = y + 10 + r() * (plankH - 20);
        g.fillStyle = 'rgba(58,40,24,0.28)';
        g.beginPath();
        g.ellipse(kx, ky, 7 + r() * 4, 3 + r() * 1.5, 0, 0, Math.PI * 2);
        g.fill();
        gb.fillStyle = 'rgba(70,70,70,0.4)';
        gb.beginPath();
        gb.ellipse(kx, ky, 6, 2.5, 0, 0, Math.PI * 2);
        gb.fill();
      }

      // Staggered plank end joint
      const jointX = ((row * 97 + 40) % (size - 32)) + 16;
      g.fillStyle = 'rgba(58,42,26,0.52)';
      g.fillRect(jointX, y, 1.5, plankH);
      gb.fillStyle = '#303030';
      gb.fillRect(jointX, y, 2, plankH);

      // Horizontal seam
      g.fillStyle = 'rgba(52,38,24,0.58)';
      g.fillRect(0, y + plankH - 1.5, size, 1.5);
      gb.fillStyle = '#2a2a2a';
      gb.fillRect(0, y + plankH - 2, size, 2);
    }

    const wrap = (canvas) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      return tex;
    };

    return {
      map: wrap(cMap),
      bumpMap: wrap(cBump),
      roughnessMap: wrap(cRough),
    };
  }

  function makeTravertineMaps(THREE) {
    const r = makeNoiseRand(202);
    const size = 256;

    const cMap = document.createElement('canvas');
    cMap.width = cMap.height = size;
    const g = cMap.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = cBump.height = size;
    const gb = cBump.getContext('2d');

    g.fillStyle = '#c8c2b6';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#a0a0a0';
    gb.fillRect(0, 0, size, size);

    // Subtle porous sedimentary veins
    for (let i = 0; i < 65; i++) {
      const y = r() * size;
      g.strokeStyle = r() < 0.5 ? 'rgba(242,238,229,0.22)' : 'rgba(130,122,108,0.16)';
      g.lineWidth = 1 + r() * 3.5;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(size * 0.35, y + (r() - 0.5) * 14, size * 0.65, y + (r() - 0.5) * 14, size, y);
      g.stroke();
    }

    // Tile pitting flecks
    for (let i = 0; i < 420; i++) {
      const px = r() * size;
      const py = r() * size;
      const w = 1 + r() * 3;
      g.fillStyle = r() < 0.5 ? 'rgba(90,84,74,0.08)' : 'rgba(255,252,244,0.12)';
      g.fillRect(px, py, w, 1.5);
      gb.fillStyle = 'rgba(120,120,120,0.15)';
      gb.fillRect(px, py, w, 1.5);
    }

    // Mortar lines
    g.strokeStyle = 'rgba(90,84,74,0.26)';
    g.lineWidth = 2;
    gb.strokeStyle = '#383838';
    gb.lineWidth = 2.5;
    for (let i = 0; i <= size; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(size, i); g.stroke();
      gb.beginPath(); gb.moveTo(i, 0); gb.lineTo(i, size); gb.stroke();
      gb.beginPath(); gb.moveTo(0, i); gb.lineTo(size, i); gb.stroke();
    }

    const wrap = (canvas) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      return tex;
    };

    return { map: wrap(cMap), bumpMap: wrap(cBump) };
  }

  function makePlasterBump(THREE) {
    const r = makeNoiseRand(303);
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 2200; i++) {
      const v = 112 + Math.floor(r() * 32);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * size, r() * size, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  }

  function makeLinenRugMaps(THREE) {
    const r = makeNoiseRand(404);
    const size = 128;
    const cMap = document.createElement('canvas');
    cMap.width = cMap.height = size;
    const g = cMap.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = cBump.height = size;
    const gb = cBump.getContext('2d');

    g.fillStyle = '#969086';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#7f7f7f';
    gb.fillRect(0, 0, size, size);

    for (let i = 0; i < size; i += 4) {
      g.fillStyle = i % 8 === 0 ? 'rgba(232,226,214,0.12)' : 'rgba(66,62,56,0.14)';
      g.fillRect(0, i, size, 2);
      g.fillRect(i, 0, 2, size);
      gb.fillStyle = i % 8 === 0 ? '#a8a8a8' : '#585858';
      gb.fillRect(0, i, size, 2);
    }
    for (let i = 0; i < 240; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(240,235,225,0.08)' : 'rgba(40,36,32,0.08)';
      g.fillRect(r() * size, r() * size, 4, 2);
    }

    const wrap = (canvas) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(5, 4);
      return tex;
    };

    return { map: wrap(cMap), bumpMap: wrap(cBump) };
  }

  function makeArtworkTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const g = c.getContext('2d');

    // Warm archival cotton mat
    g.fillStyle = '#ebe6dc';
    g.fillRect(0, 0, 512, 320);

    // Inner print plate
    g.fillStyle = '#ded8cc';
    g.fillRect(58, 42, 396, 236);

    // Minimalist architectural composition (muted olive, charcoal, limestone)
    g.fillStyle = '#2d3530';
    g.fillRect(102, 86, 134, 154);

    // Arched opening
    g.fillStyle = '#ece8df';
    g.beginPath();
    g.arc(169, 178, 36, Math.PI, 0, false);
    g.lineTo(205, 240);
    g.lineTo(133, 240);
    g.closePath();
    g.fill();

    // Terracotta/ochre drafting accent block
    g.fillStyle = '#8b6f52';
    g.fillRect(262, 114, 138, 126);

    // Crisp modernist elevation hairlines
    g.strokeStyle = '#1d201d';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(86, 240);
    g.lineTo(426, 240);
    g.moveTo(262, 86);
    g.lineTo(400, 86);
    g.moveTo(331, 86);
    g.lineTo(331, 240);
    g.stroke();

    // Subtle edition line
    g.fillStyle = '#4e524e';
    g.font = '11px monospace';
    g.fillText('FIG. 04 / SECTION STUDY', 58, 294);

    return new THREE.CanvasTexture(c);
  }

  function ensureCache(THREE) {
    if (_cache.threeRef === THREE && _cache.geo) {
      return _cache;
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    const sphereGeo = new THREE.SphereGeometry(1, 14, 12);
    const coneGeo = new THREE.ConeGeometry(1, 1, 12);
    const leafGeo = new THREE.DodecahedronGeometry(0.55, 1);
    const planeGeo = new THREE.PlaneGeometry(1, 1);

    const oak = makeOakFloorMaps(THREE);
    const stone = makeTravertineMaps(THREE);
    const plasterBump = makePlasterBump(THREE);
    const rug = makeLinenRugMaps(THREE);
    const artwork = makeArtworkTexture(THREE);

    _cache.threeRef = THREE;
    _cache.geo = { boxGeo, cylGeo, sphereGeo, coneGeo, leafGeo, planeGeo };
    _cache.tex = { oak, stone, plasterBump, rug, artwork };
    _cache.mat = {
      floorWood: new THREE.MeshStandardMaterial({
        map: oak.map,
        bumpMap: oak.bumpMap,
        bumpScale: 0.015,
        roughnessMap: oak.roughnessMap,
        roughness: 0.84,
      }),
      floorStone: new THREE.MeshStandardMaterial({
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 0.018,
        roughness: 0.78,
      }),
      wall: new THREE.MeshStandardMaterial({
        color: 0xe6e0d4,
        bumpMap: plasterBump,
        bumpScale: 0.008,
        roughness: 0.94,
      }),
      accentCourtyard: new THREE.MeshStandardMaterial({
        color: 0x7f463b,
        bumpMap: plasterBump,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      accentBeach: new THREE.MeshStandardMaterial({
        color: 0xb5afa3,
        bumpMap: plasterBump,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      accentSlate: new THREE.MeshStandardMaterial({
        color: 0x5c6466,
        bumpMap: plasterBump,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      trim: new THREE.MeshStandardMaterial({ color: 0xded8cc, roughness: 0.86 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x785b3f, roughness: 0.82 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.56 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.95 }),
      rug: new THREE.MeshStandardMaterial({
        map: rug.map,
        bumpMap: rug.bumpMap,
        bumpScale: 0.015,
        roughness: 0.97,
      }),
      artwork: new THREE.MeshStandardMaterial({ map: artwork, roughness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x7f97a5,
        roughness: 0.22,
        metalness: 0.25,
        transparent: true,
        opacity: 0.3,
      }),
      plant: new THREE.MeshStandardMaterial({ color: 0x364d36, roughness: 0.92 }),
      pot: new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.9 }),
      counter: new THREE.MeshStandardMaterial({ color: 0xe3dfd6, roughness: 0.58 }),
      brass: new THREE.MeshStandardMaterial({ color: 0x9c8d73, roughness: 0.42, metalness: 0.58 }),
      sunPatch: new THREE.MeshBasicMaterial({
        color: 0xfff3dc,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      }),
      skyStrip: new THREE.MeshBasicMaterial({ color: 0xb0bcc4, side: THREE.DoubleSide }),
    };

    return _cache;
  }

  function addBox(G, parent, w, h, d, x, y, z, mat, cast = false) {
    const m = new THREE.Mesh(G.boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y + h * 0.5, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // Tailored architectural Property Guide character with subtle face, lapels, badge & breathing/nod refs
  function createGuideFigure(THREE) {
    const { geo: G } = ensureCache(THREE);
    const g = new THREE.Group();

    const blazerMat = new THREE.MeshStandardMaterial({ color: 0x2c3430, roughness: 0.84 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x202326, roughness: 0.88 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.86 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdab99c, roughness: 0.82 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x271f1a, roughness: 0.88 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x38281c, roughness: 0.56 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x211914, roughness: 0.62 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb09665, roughness: 0.36, metalness: 0.68 });
    const rollMat = new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.88 });
    const featureMat = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.9 });
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x9c6e5c, roughness: 0.85 });
    const lanyardMat = new THREE.MeshStandardMaterial({ color: 0x3f4c44, roughness: 0.88 });

    // Leather loafers/shoes (castShadow = false on trim)
    addBox(G, g, 0.13, 0.065, 0.24, -0.095, 0, 0.04, shoeMat, false);
    addBox(G, g, 0.13, 0.065, 0.24, 0.095, 0, 0.04, shoeMat, false);

    // Tailored trousers (core legs cast shadow)
    addBox(G, g, 0.14, 0.68, 0.15, -0.095, 0.065, 0, trouserMat, true);
    addBox(G, g, 0.14, 0.68, 0.15, 0.095, 0.065, 0, trouserMat, true);

    // Upper torso pivot for subtle breathing animation
    const torso = new THREE.Group();
    torso.position.set(0, 0.745, 0);
    g.add(torso);

    // Belt + brass buckle
    addBox(G, torso, 0.36, 0.05, 0.21, 0, 0, 0, beltMat, false);
    addBox(G, torso, 0.055, 0.04, 0.02, 0, 0.005, 0.11, brassMat, false);

    // Charcoal-olive tailored blazer core
    addBox(G, torso, 0.38, 0.56, 0.21, 0, 0.05, 0, blazerMat, true);

    // Crisp white shirt V-front & collar neckline
    addBox(G, torso, 0.11, 0.28, 0.02, 0, 0.33, 0.102, shirtMat, false);
    addBox(G, torso, 0.15, 0.06, 0.15, 0, 0.59, 0.01, shirtMat, false);

    // Notched blazer lapels & subtle front buttons
    const lapL = addBox(G, torso, 0.065, 0.26, 0.025, -0.068, 0.34, 0.11, blazerMat, false);
    lapL.rotation.z = 0.22;
    const lapR = addBox(G, torso, 0.065, 0.26, 0.025, 0.068, 0.34, 0.11, blazerMat, false);
    lapR.rotation.z = -0.22;
    addBox(G, torso, 0.022, 0.022, 0.015, 0.018, 0.2, 0.112, brassMat, false);
    addBox(G, torso, 0.022, 0.022, 0.015, 0.018, 0.12, 0.112, brassMat, false);

    // Subtle lanyard badge on chest
    addBox(G, torso, 0.02, 0.16, 0.012, -0.085, 0.36, 0.116, lanyardMat, false);
    addBox(G, torso, 0.065, 0.09, 0.012, -0.085, 0.27, 0.122, shirtMat, false);

    // Left arm (relaxed at side with subtle wristwatch)
    const armL = new THREE.Group();
    armL.position.set(-0.23, 0.56, 0);
    armL.rotation.z = 0.08;
    addBox(G, armL, 0.1, 0.44, 0.11, 0, -0.44, 0, blazerMat, false);
    addBox(G, armL, 0.085, 0.03, 0.095, 0, -0.435, 0, shirtMat, false);
    addBox(G, armL, 0.078, 0.022, 0.088, 0, -0.455, 0, brassMat, false); // wristwatch
    const handL = new THREE.Mesh(G.sphereGeo, skinMat);
    handL.scale.set(0.046, 0.052, 0.042);
    handL.position.set(0, -0.49, 0);
    armL.add(handL);
    torso.add(armL);

    // Right arm (articulated forward holding rolled architectural blueprint tube)
    const armR = new THREE.Group();
    armR.position.set(0.23, 0.56, 0);
    armR.rotation.x = -0.52;
    armR.rotation.z = -0.16;
    addBox(G, armR, 0.1, 0.42, 0.11, 0, -0.42, 0, blazerMat, false);
    addBox(G, armR, 0.085, 0.03, 0.095, 0, -0.415, 0, shirtMat, false);
    const handR = new THREE.Mesh(G.sphereGeo, skinMat);
    handR.scale.set(0.046, 0.052, 0.042);
    handR.position.set(0, -0.46, 0.01);
    armR.add(handR);

    // Rolled blueprint tube held in right hand
    const tube = new THREE.Mesh(G.cylGeo, rollMat);
    tube.scale.set(0.046, 0.54, 0.046);
    tube.position.set(0.03, -0.44, 0.1);
    tube.rotation.x = Math.PI * 0.42;
    tube.rotation.z = 0.25;
    armR.add(tube);
    torso.add(armR);

    // Neck & head pivot (for gentle nod/turn animation in app.js)
    const neck = new THREE.Mesh(G.cylGeo, skinMat);
    neck.scale.set(0.058, 0.11, 0.058);
    neck.position.set(0, 0.65, 0);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.81, 0.005);
    torso.add(head);

    const skull = new THREE.Mesh(G.sphereGeo, skinMat);
    skull.scale.set(0.135, 0.155, 0.14);
    skull.castShadow = false;
    head.add(skull);

    // Sculpted dark hair cap & back volume
    const hairTop = new THREE.Mesh(G.sphereGeo, hairMat);
    hairTop.scale.set(0.142, 0.13, 0.148);
    hairTop.position.set(0, 0.042, -0.018);
    head.add(hairTop);
    const hairBack = new THREE.Mesh(G.boxGeo, hairMat);
    hairBack.scale.set(0.245, 0.19, 0.11);
    hairBack.position.set(0, -0.01, -0.085);
    head.add(hairBack);

    // Subtle facial features (eyes, brows, nose bridge, gentle mouth)
    [-0.048, 0.048].forEach((ex) => {
      const eye = new THREE.Mesh(G.sphereGeo, featureMat);
      eye.scale.set(0.014, 0.012, 0.01);
      eye.position.set(ex, 0.018, 0.13);
      head.add(eye);
      addBox(G, head, 0.036, 0.009, 0.01, ex, 0.04, 0.13, hairMat, false);
    });
    addBox(G, head, 0.018, 0.042, 0.022, 0, -0.018, 0.136, skinMat, false);
    addBox(G, head, 0.046, 0.011, 0.01, 0, -0.056, 0.129, mouthMat, false);

    // Expose animation handles for app.js
    g.userData.head = head;
    g.userData.torso = torso;

    return g;
  }

  // Build a calm, richly textured 3D Interior Room at origin (isolated scene)
  function buildInteriorScene(THREE, plot) {
    const { geo: G, mat: M } = ensureCache(THREE);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x283036);

    // Calibrated photographic lighting: warm daylight through right window + gentle fills
    const hemi = new THREE.HemisphereLight(0xdfe6eb, 0x3b352d, 0.62);
    scene.add(hemi);

    const windowSun = new THREE.DirectionalLight(0xfff0d4, 1.15);
    windowSun.position.set(14, 8.5, 2.5);
    scene.add(windowSun);

    const cornerFill = new THREE.DirectionalLight(0xc2d0dc, 0.34);
    cornerFill.position.set(-10, 6, 8);
    scene.add(cornerFill);

    const pendantGlow = new THREE.PointLight(0xffe1b0, 0.68, 16);
    pendantGlow.position.set(0, 3.55, -0.6);
    scene.add(pendantGlow);

    const isModernStone =
      plot.style === 'modern' || plot.style === 'pavilion' || plot.style === 'tower' || plot.style === 'skyscraper';
    const isCommercial = plot.style === 'tower' || plot.style === 'skyscraper' || plot.style === 'pavilion';

    const floorMat = isModernStone ? M.floorStone : M.floorWood;
    const accentWallMat =
      plot.style === 'courtyard' ? M.accentCourtyard : plot.style === 'beach' ? M.accentBeach : M.accentSlate;

    const W = 12, D = 10, H = 4.2;

    // Floor slab + soft translucent daylight patch streaming from right window
    addBox(G, scene, W, 0.2, D, 0, -0.2, 0, floorMat);
    const sunPatch = new THREE.Mesh(G.planeGeo, M.sunPatch);
    sunPatch.rotation.x = -Math.PI * 0.5;
    sunPatch.scale.set(5.4, 7.6, 1);
    sunPatch.position.set(2.9, 0.015, 0.2);
    scene.add(sunPatch);

    // Back wall + left wall (keep front & right open for clean dollhouse 3rd-person view)
    addBox(G, scene, W, H, 0.22, 0, 0, -D * 0.5, accentWallMat);
    addBox(G, scene, 0.22, H, D, -W * 0.5, 0, 0, M.wall);

    // Subtle baseboard & crown molding trim
    addBox(G, scene, W, 0.14, 0.04, 0, 0, -D * 0.5 + 0.13, M.trim);
    addBox(G, scene, 0.04, 0.14, D, -W * 0.5 + 0.13, 0, 0, M.trim);
    addBox(G, scene, W, 0.1, 0.06, 0, H - 0.1, -D * 0.5 + 0.14, M.trim);
    addBox(G, scene, 0.06, 0.1, D, -W * 0.5 + 0.14, H - 0.1, 0, M.trim);

    // Floor-to-ceiling window opening along right wall + crisp sill & mullions
    addBox(G, scene, 0.14, 0.45, D, W * 0.5, 0, 0, M.wall);
    addBox(G, scene, 0.24, 0.055, D, W * 0.5 - 0.03, 0.45, 0, M.trim); // window sill
    addBox(G, scene, 0.14, 0.55, D, W * 0.5, H - 0.55, 0, M.wall);
    addBox(G, scene, 0.05, H - 1.0, D - 0.4, W * 0.5, 0.45, 0, M.glass);
    for (let z = -3.6; z <= 3.6; z += 2.4) {
      addBox(G, scene, 0.12, H - 1.0, 0.08, W * 0.5, 0.45, z, M.dark);
    }

    // Framed minimalist architectural print on back wall (CanvasTexture)
    addBox(G, scene, 2.4, 1.5, 0.06, -1.8, 1.85, -D * 0.5 + 0.15, M.dark);
    addBox(G, scene, 2.22, 1.32, 0.03, -1.8, 1.94, -D * 0.5 + 0.19, M.artwork);

    // Woven linen area rug
    addBox(G, scene, 5.2, 0.04, 3.8, -1.6, 0.01, 0.9, M.rug);

    // Living area sofa & coffee table (exact existing layout)
    addBox(G, scene, 3.4, 0.42, 1.05, -1.8, 0.04, -0.5, M.fabric);
    addBox(G, scene, 3.4, 0.46, 0.24, -1.8, 0.46, -0.9, M.fabric);
    addBox(G, scene, 0.22, 0.36, 1.05, -3.4, 0.34, -0.5, M.fabric);
    addBox(G, scene, 0.22, 0.36, 1.05, -0.2, 0.34, -0.5, M.fabric);
    addBox(G, scene, 1.65, 0.08, 0.9, -1.8, 0.34, 1.25, M.wood);
    addBox(G, scene, 0.1, 0.34, 0.1, -2.4, 0, 1.25, M.dark);
    addBox(G, scene, 0.1, 0.34, 0.1, -1.2, 0, 1.25, M.dark);

    // Sculptural indoor potted plant
    const pot = new THREE.Mesh(G.cylGeo, M.pot);
    pot.scale.set(0.28, 0.55, 0.28);
    pot.position.set(4.5, 0.275, -3.6);
    scene.add(pot);
    const leaf = new THREE.Mesh(G.leafGeo, M.plant);
    leaf.position.set(4.5, 1.05, -3.6);
    scene.add(leaf);

    if (isCommercial) {
      addBox(G, scene, 3.8, 0.12, 1.6, 2.6, 0.72, -1.2, M.wood);
      [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]].forEach(([dx, dz]) => {
        addBox(G, scene, 0.09, 0.72, 0.09, 2.6 + dx, 0, -1.2 + dz, M.dark);
      });
      addBox(G, scene, 0.45, 2.8, 3.8, -W * 0.5 + 0.38, 0, -1.2, M.wood);
      for (let sy = 0.6; sy <= 2.4; sy += 0.6) {
        addBox(G, scene, 0.48, 0.06, 3.82, -W * 0.5 + 0.38, sy, -1.2, M.dark);
      }
    } else {
      addBox(G, scene, 3.2, 0.92, 1.15, 2.8, 0, -2.1, M.dark);
      addBox(G, scene, 3.36, 0.09, 1.3, 2.8, 0.92, -2.1, M.counter);
      [1.8, 2.8, 3.8].forEach((sx) => {
        addBox(G, scene, 0.38, 0.07, 0.38, sx, 0.62, -1.25, M.wood);
        addBox(G, scene, 0.06, 0.62, 0.06, sx, 0, -1.25, M.dark);
      });
      [2.1, 3.5].forEach((px) => {
        addBox(G, scene, 0.03, 1.4, 0.03, px, 2.8, -2.1, M.dark);
        const shade = new THREE.Mesh(G.coneGeo, M.brass);
        shade.scale.set(0.24, 0.22, 0.24);
        shade.position.set(px, 2.7, -2.1);
        scene.add(shade);
      });
      addBox(G, scene, 2.4, 0.09, 1.25, 2.6, 0.72, 1.8, M.wood);
      addBox(G, scene, 0.1, 0.72, 0.1, 1.65, 0, 1.8, M.dark);
      addBox(G, scene, 0.1, 0.72, 0.1, 3.55, 0, 1.8, M.dark);
      [1.9, 3.3].forEach((cx) => {
        addBox(G, scene, 0.44, 0.06, 0.44, cx, 0.44, 0.95, M.fabric);
        addBox(G, scene, 0.44, 0.06, 0.44, cx, 0.44, 2.65, M.fabric);
      });
    }

    // Exterior horizon backdrop glow outside right window
    const skyStrip = new THREE.Mesh(G.planeGeo, M.skyStrip);
    skyStrip.scale.set(36, 16, 1);
    skyStrip.rotation.y = Math.PI * 0.5;
    skyStrip.position.set(W * 0.5 + 8, 4.5, 0);
    scene.add(skyStrip);

    // Guide positioned facing toward visitor spawn point (-2.6, 1.65, 3.6)
    const guide = createGuideFigure(THREE);
    guide.position.set(-4.1, 0, 1.9);
    guide.rotation.y = Math.atan2(-2.6 - -4.1, 3.6 - 1.9);
    scene.add(guide);

    return { scene, guide };
  }

  global.CityInterior = {
    createGuideFigure,
    buildInteriorScene,
  };
})(window);
