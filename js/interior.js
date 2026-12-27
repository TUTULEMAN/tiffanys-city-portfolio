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

  function wrapTex(THREE, canvas, rx, ry) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    return tex;
  }

  // Oak floor planks with cathedral grain, knots, bevel groove AO, staggered joints & roughness variance
  function makeOakFloorMaps(THREE) {
    const r = makeNoiseRand(101);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = cRough.width = cRough.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');
    const gr = cRough.getContext('2d');

    g.fillStyle = '#8a6f51';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#8f8f8f';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#c8c8c8';
    gr.fillRect(0, 0, size, size);

    const plankH = 32;
    for (let row = 0; row < size / plankH; row++) {
      const y = row * plankH;
      const shade = Math.round((r() - 0.5) * 18);
      const bR = 138 + shade;
      const bG = 110 + Math.round(shade * 0.8);
      const bB = 80 + Math.round(shade * 0.6);
      g.fillStyle = `rgb(${bR},${bG},${bB})`;
      g.fillRect(0, y, size, plankH - 1);

      // Satin plank body vs matte bevel pores
      const rVal = 182 + Math.round((r() - 0.5) * 28);
      gr.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      gr.fillRect(0, y + 2, size, plankH - 4);

      // Subtle bevel groove AO darkening along top & bottom edges of each plank
      const aoTop = g.createLinearGradient(0, y, 0, y + 4);
      aoTop.addColorStop(0, 'rgba(38,26,14,0.34)');
      aoTop.addColorStop(1, 'rgba(38,26,14,0)');
      g.fillStyle = aoTop;
      g.fillRect(0, y, size, 4);
      const aoBot = g.createLinearGradient(0, y + plankH - 4, 0, y + plankH);
      aoBot.addColorStop(0, 'rgba(38,26,14,0)');
      aoBot.addColorStop(1, 'rgba(38,26,14,0.42)');
      g.fillStyle = aoBot;
      g.fillRect(0, y + plankH - 4, size, 4);

      // Cathedral wood grain arches & linear fibers
      for (let i = 0; i < 20; i++) {
        const gy = y + 3 + r() * (plankH - 6);
        const a = 0.06 + r() * 0.09;
        g.strokeStyle = r() < 0.55 ? `rgba(48,32,16,${a})` : `rgba(222,198,166,${a * 0.65})`;
        g.lineWidth = 0.8 + r() * 0.9;
        g.beginPath();
        g.moveTo(0, gy);
        const arch = (r() - 0.5) * 6.5;
        g.bezierCurveTo(size * 0.3, gy + arch, size * 0.7, gy - arch * 0.6, size, gy);
        g.stroke();

        gb.strokeStyle = `rgba(98,98,98,${a * 1.5})`;
        gb.beginPath();
        gb.moveTo(0, gy);
        gb.lineTo(size, gy);
        gb.stroke();

        gr.strokeStyle = 'rgba(232,232,232,0.45)';
        gr.beginPath();
        gr.moveTo(0, gy);
        gr.lineTo(size, gy);
        gr.stroke();
      }

      if (r() < 0.45) {
        const kx = 28 + r() * (size - 56);
        const ky = y + 10 + r() * (plankH - 20);
        g.fillStyle = 'rgba(52,36,20,0.3)';
        g.beginPath();
        g.ellipse(kx, ky, 7 + r() * 4, 3 + r() * 1.5, 0, 0, Math.PI * 2);
        g.fill();
        gb.fillStyle = 'rgba(62,62,62,0.45)';
        gb.beginPath();
        gb.ellipse(kx, ky, 6, 2.5, 0, 0, Math.PI * 2);
        gb.fill();
      }

      const jointX = ((row * 97 + 40) % (size - 32)) + 16;
      g.fillStyle = 'rgba(46,32,18,0.62)';
      g.fillRect(jointX, y, 1.5, plankH);
      gb.fillStyle = '#262626';
      gb.fillRect(jointX, y, 2, plankH);
      gr.fillStyle = '#ececec';
      gr.fillRect(jointX, y, 2, plankH);

      g.fillStyle = 'rgba(42,30,18,0.66)';
      g.fillRect(0, y + plankH - 1.5, size, 1.5);
      gb.fillStyle = '#222222';
      gb.fillRect(0, y + plankH - 2, size, 2);
      gr.fillStyle = '#efefef';
      gr.fillRect(0, y + plankH - 2, size, 2);
    }

    return {
      map: wrapTex(THREE, cMap, 3, 3),
      bumpMap: wrapTex(THREE, cBump, 3, 3),
      roughnessMap: wrapTex(THREE, cRough, 3, 3),
    };
  }

  // Travertine / Calacatta stone tiles with diagonal mineral veining, specular variance & thin grout
  function makeTravertineMaps(THREE) {
    const r = makeNoiseRand(202);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = cRough.width = cRough.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');
    const gr = cRough.getContext('2d');

    g.fillStyle = '#cdc7ba';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#a4a4a4';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#c0c0c0';
    gr.fillRect(0, 0, size, size);

    // Subtle tile-to-tile tone variation
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const d = Math.round((r() - 0.5) * 10);
        g.fillStyle = `rgb(${205 + d},${199 + d},${186 + d})`;
        g.fillRect(tx * 64, ty * 64, 64, 64);
        const rv = 172 + Math.round((r() - 0.5) * 26);
        gr.fillStyle = `rgb(${rv},${rv},${rv})`;
        gr.fillRect(tx * 64, ty * 64, 64, 64);
      }
    }

    // Layered diagonal Calacatta/travertine mineral veining
    for (let i = 0; i < 42; i++) {
      const x0 = -30 + r() * (size + 60);
      const y0 = r() * size;
      const isWarm = r() < 0.35;
      g.strokeStyle = isWarm ? 'rgba(154,132,102,0.16)' : 'rgba(104,102,96,0.14)';
      g.lineWidth = 0.8 + r() * 2.8;
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + 55, y0 - 24 + (r() - 0.5) * 18, x0 + 115, y0 - 48 + (r() - 0.5) * 22, x0 + 170, y0 - 68);
      g.stroke();

      gr.strokeStyle = 'rgba(135,135,135,0.28)';
      gr.lineWidth = 1.4;
      gr.stroke();
    }

    for (let i = 0; i < 360; i++) {
      const px = r() * size;
      const py = r() * size;
      const w = 1 + r() * 3;
      g.fillStyle = r() < 0.5 ? 'rgba(90,84,74,0.08)' : 'rgba(255,252,244,0.14)';
      g.fillRect(px, py, w, 1.5);
      gb.fillStyle = 'rgba(116,116,116,0.16)';
      gb.fillRect(px, py, w, 1.5);
    }

    // Crisp thin grout seams
    g.strokeStyle = 'rgba(92,86,76,0.34)';
    g.lineWidth = 1.5;
    gb.strokeStyle = '#303030';
    gb.lineWidth = 2;
    gr.strokeStyle = '#efefef';
    gr.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(size, i); g.stroke();
      gb.beginPath(); gb.moveTo(i, 0); gb.lineTo(i, size); gb.stroke();
      gb.beginPath(); gb.moveTo(0, i); gb.lineTo(size, i); gb.stroke();
      gr.beginPath(); gr.moveTo(i, 0); gr.lineTo(i, size); gr.stroke();
      gr.beginPath(); gr.moveTo(0, i); gr.lineTo(size, i); gr.stroke();
    }

    return {
      map: wrapTex(THREE, cMap, 3, 3),
      bumpMap: wrapTex(THREE, cBump, 3, 3),
      roughnessMap: wrapTex(THREE, cRough, 3, 3),
    };
  }

  // Boucle / wool-linen upholstery with tight cross-hatch weave & organic nubs
  function makeBoucleLinenMaps(THREE) {
    const r = makeNoiseRand(505);
    const size = 128;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = cRough.width = cRough.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');
    const gr = cRough.getContext('2d');

    g.fillStyle = '#cdc6b8';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#e8e8e8';
    gr.fillRect(0, 0, size, size);

    for (let i = 0; i < size; i += 4) {
      g.fillStyle = i % 8 === 0 ? 'rgba(244,238,226,0.22)' : 'rgba(96,88,76,0.12)';
      g.fillRect(0, i, size, 2);
      g.fillRect(i, 0, 2, size);
      gb.fillStyle = i % 8 === 0 ? '#a8a8a8' : '#5e5e5e';
      gb.fillRect(0, i, size, 2);
    }

    // Subtle boucle yarn nubs
    for (let i = 0; i < 650; i++) {
      const x = r() * size;
      const y = r() * size;
      const rad = 0.8 + r() * 1.4;
      g.fillStyle = r() < 0.55 ? 'rgba(248,244,234,0.34)' : 'rgba(116,108,94,0.2)';
      g.fillRect(x, y, rad, rad);
      gb.fillStyle = r() < 0.5 ? '#c6c6c6' : '#505050';
      gb.fillRect(x, y, rad, rad);
    }

    return {
      map: wrapTex(THREE, cMap, 4, 3),
      bumpMap: wrapTex(THREE, cBump, 4, 3),
      roughnessMap: wrapTex(THREE, cRough, 4, 3),
    };
  }

  // Deep ribbon-grain walnut / oiled oak for coffee & dining tables
  function makeWalnutMaps(THREE) {
    const r = makeNoiseRand(606);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = cRough.width = cRough.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');
    const gr = cRough.getContext('2d');

    g.fillStyle = '#5c412c';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#888888';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#b4b4b4';
    gr.fillRect(0, 0, size, size);

    // Subtle butcher-block / wide-board plank joinery
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      const d = Math.round((r() - 0.5) * 14);
      g.fillStyle = `rgb(${92 + d},${65 + Math.round(d * 0.7)},${44 + Math.round(d * 0.5)})`;
      g.fillRect(0, y, size, 63);
      for (let i = 0; i < 30; i++) {
        const gy = y + 2 + r() * 60;
        g.strokeStyle = r() < 0.6 ? 'rgba(34,20,10,0.2)' : 'rgba(154,116,82,0.14)';
        g.lineWidth = 0.8 + r() * 1.4;
        g.beginPath();
        g.moveTo(0, gy);
        g.bezierCurveTo(size * 0.35, gy + (r() - 0.5) * 5, size * 0.7, gy + (r() - 0.5) * 5, size, gy);
        g.stroke();
        gb.strokeStyle = 'rgba(72,72,72,0.22)';
        gb.stroke();
        gr.strokeStyle = 'rgba(155,155,155,0.28)';
        gr.stroke();
      }
      g.fillStyle = 'rgba(28,18,10,0.45)';
      g.fillRect(0, y + 63, size, 1);
    }

    return {
      map: wrapTex(THREE, cMap, 2, 1),
      bumpMap: wrapTex(THREE, cBump, 2, 1),
      roughnessMap: wrapTex(THREE, cRough, 2, 1),
    };
  }

  // Honed Carrara veined marble countertop
  function makeMarbleCounterMaps(THREE) {
    const r = makeNoiseRand(707);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = cRough.width = cRough.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');
    const gr = cRough.getContext('2d');

    g.fillStyle = '#e5e0d7';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#a0a0a0';
    gb.fillRect(0, 0, size, size);
    gr.fillStyle = '#969696';
    gr.fillRect(0, 0, size, size);

    // Flowing grey-gold veins
    for (let i = 0; i < 24; i++) {
      const y0 = r() * size;
      const gold = r() < 0.25;
      g.strokeStyle = gold ? 'rgba(166,142,102,0.2)' : 'rgba(110,114,118,0.22)';
      g.lineWidth = 1 + r() * 3.2;
      g.beginPath();
      g.moveTo(0, y0);
      g.bezierCurveTo(size * 0.3, y0 + (r() - 0.5) * 44, size * 0.65, y0 + (r() - 0.5) * 54, size, y0 + (r() - 0.5) * 32);
      g.stroke();
      gb.strokeStyle = 'rgba(130,130,130,0.18)';
      gb.lineWidth = 1.2;
      gb.stroke();
      gr.strokeStyle = 'rgba(128,128,128,0.25)';
      gr.stroke();
    }

    return {
      map: wrapTex(THREE, cMap, 2, 1),
      bumpMap: wrapTex(THREE, cBump, 2, 1),
      roughnessMap: wrapTex(THREE, cRough, 2, 1),
    };
  }

  // Dark fluted vertical cabinet paneling for kitchen island base
  function makeFlutedWoodMaps(THREE) {
    const size = 128;
    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');

    for (let x = 0; x < size; x += 8) {
      const grad = g.createLinearGradient(x, 0, x + 8, 0);
      grad.addColorStop(0, '#1e2124');
      grad.addColorStop(0.5, '#33383c');
      grad.addColorStop(1, '#1b1d20');
      g.fillStyle = grad;
      g.fillRect(x, 0, 8, size);

      const bg = gb.createLinearGradient(x, 0, x + 8, 0);
      bg.addColorStop(0, '#2a2a2a');
      bg.addColorStop(0.5, '#dcdcdc');
      bg.addColorStop(1, '#2a2a2a');
      gb.fillStyle = bg;
      gb.fillRect(x, 0, 8, size);
    }

    return {
      map: wrapTex(THREE, cMap, 3, 1),
      bumpMap: wrapTex(THREE, cBump, 3, 1),
    };
  }

  // Venetian limewash plaster cloud map + micro-grain bump
  function makeLimewashPlasterMaps(THREE, baseHex, seed) {
    const r = makeNoiseRand(seed);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');

    g.fillStyle = baseHex;
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, size, size);

    // Soft organic limewash tonal clouds
    for (let i = 0; i < 48; i++) {
      const cx = r() * size;
      const cy = r() * size;
      const rad = 26 + r() * 54;
      const light = r() < 0.5;
      const grad = g.createRadialGradient(cx, cy, 4, cx, cy, rad);
      grad.addColorStop(0, light ? 'rgba(255,252,244,0.08)' : 'rgba(24,22,20,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle micro-grain plaster tooth
    for (let i = 0; i < 1800; i++) {
      const v = 112 + Math.floor(r() * 32);
      gb.fillStyle = `rgb(${v},${v},${v})`;
      gb.fillRect(r() * size, r() * size, 2, 2);
    }

    return {
      map: wrapTex(THREE, cMap, 2, 1),
      bumpMap: wrapTex(THREE, cBump, 2, 1),
    };
  }

  // Woven linen rug with subtle geometric border stripe
  function makeLinenRugMaps(THREE) {
    const r = makeNoiseRand(404);
    const size = 256;

    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cMap.width = cMap.height = cBump.width = cBump.height = size;
    const g = cMap.getContext('2d');
    const gb = cBump.getContext('2d');

    g.fillStyle = '#9b958b';
    g.fillRect(0, 0, size, size);
    gb.fillStyle = '#7f7f7f';
    gb.fillRect(0, 0, size, size);

    for (let i = 0; i < size; i += 4) {
      g.fillStyle = i % 8 === 0 ? 'rgba(232,226,214,0.13)' : 'rgba(62,58,52,0.14)';
      g.fillRect(0, i, size, 2);
      g.fillRect(i, 0, 2, size);
      gb.fillStyle = i % 8 === 0 ? '#acacac' : '#585858';
      gb.fillRect(0, i, size, 2);
    }

    // Geometric inset border stripe
    g.strokeStyle = 'rgba(44,48,46,0.34)';
    g.lineWidth = 6;
    g.strokeRect(18, 18, size - 36, size - 36);
    g.strokeStyle = 'rgba(232,226,214,0.3)';
    g.lineWidth = 2;
    g.strokeRect(28, 28, size - 56, size - 56);

    for (let i = 0; i < 320; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(240,235,225,0.08)' : 'rgba(40,36,32,0.08)';
      g.fillRect(r() * size, r() * size, 4, 2);
    }

    return {
      map: wrapTex(THREE, cMap, 1, 1),
      bumpMap: wrapTex(THREE, cBump, 2, 2),
    };
  }

  // Minimalist abstract architectural print (<=256px)
  function makeArtworkTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const g = c.getContext('2d');

    g.fillStyle = '#ebe6dc';
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#ded8cc';
    g.fillRect(29, 21, 198, 118);

    g.fillStyle = '#2d3530';
    g.fillRect(51, 43, 67, 77);
    g.fillStyle = '#ece8df';
    g.beginPath();
    g.arc(84.5, 89, 18, Math.PI, 0, false);
    g.lineTo(102.5, 120);
    g.lineTo(66.5, 120);
    g.closePath();
    g.fill();

    g.fillStyle = '#8b6f52';
    g.fillRect(131, 57, 69, 63);

    g.strokeStyle = '#1d201d';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(43, 120);
    g.lineTo(213, 120);
    g.moveTo(131, 43);
    g.lineTo(200, 43);
    g.moveTo(165.5, 43);
    g.lineTo(165.5, 120);
    g.stroke();

    g.fillStyle = '#4e524e';
    g.font = '7px monospace';
    g.fillText('FIG. 04 / SECTION STUDY', 29, 148);

    return new THREE.CanvasTexture(c);
  }

  function ensureCache(THREE) {
    if (_cache.threeRef === THREE && _cache.geo) {
      return _cache;
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    const sphereGeo = new THREE.SphereGeometry(1, 10, 8);
    const coneGeo = new THREE.ConeGeometry(1, 1, 10);
    const leafGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const planeGeo = new THREE.PlaneGeometry(1, 1);

    const oak = makeOakFloorMaps(THREE);
    const stone = makeTravertineMaps(THREE);
    const boucle = makeBoucleLinenMaps(THREE);
    const walnut = makeWalnutMaps(THREE);
    const marble = makeMarbleCounterMaps(THREE);
    const fluted = makeFlutedWoodMaps(THREE);
    const wallPlaster = makeLimewashPlasterMaps(THREE, '#e5dfd3', 303);
    const accentCourt = makeLimewashPlasterMaps(THREE, '#7f463b', 311);
    const accentBeach = makeLimewashPlasterMaps(THREE, '#b5afa3', 312);
    const accentSlate = makeLimewashPlasterMaps(THREE, '#5c6466', 313);
    const rug = makeLinenRugMaps(THREE);
    const artwork = makeArtworkTexture(THREE);

    _cache.threeRef = THREE;
    _cache.geo = { boxGeo, cylGeo, sphereGeo, coneGeo, leafGeo, planeGeo };
    _cache.tex = {
      oak,
      stone,
      boucle,
      walnut,
      marble,
      fluted,
      wallPlaster,
      accentCourt,
      accentBeach,
      accentSlate,
      rug,
      artwork,
    };
    _cache.mat = {
      floorWood: new THREE.MeshStandardMaterial({
        map: oak.map,
        bumpMap: oak.bumpMap,
        bumpScale: 0.016,
        roughnessMap: oak.roughnessMap,
        roughness: 0.86,
      }),
      floorStone: new THREE.MeshStandardMaterial({
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 0.018,
        roughnessMap: stone.roughnessMap,
        roughness: 0.8,
      }),
      wall: new THREE.MeshStandardMaterial({
        map: wallPlaster.map,
        bumpMap: wallPlaster.bumpMap,
        bumpScale: 0.008,
        roughness: 0.94,
      }),
      accentCourtyard: new THREE.MeshStandardMaterial({
        map: accentCourt.map,
        bumpMap: accentCourt.bumpMap,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      accentBeach: new THREE.MeshStandardMaterial({
        map: accentBeach.map,
        bumpMap: accentBeach.bumpMap,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      accentSlate: new THREE.MeshStandardMaterial({
        map: accentSlate.map,
        bumpMap: accentSlate.bumpMap,
        bumpScale: 0.01,
        roughness: 0.92,
      }),
      trim: new THREE.MeshStandardMaterial({ color: 0xded8cc, roughness: 0.86 }),
      walnut: new THREE.MeshStandardMaterial({
        map: walnut.map,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.014,
        roughnessMap: walnut.roughnessMap,
        roughness: 0.78,
      }),
      flutedDark: new THREE.MeshStandardMaterial({
        map: fluted.map,
        bumpMap: fluted.bumpMap,
        bumpScale: 0.022,
        roughness: 0.68,
      }),
      dark: new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.56, metalness: 0.25 }),
      boucle: new THREE.MeshStandardMaterial({
        map: boucle.map,
        bumpMap: boucle.bumpMap,
        bumpScale: 0.016,
        roughnessMap: boucle.roughnessMap,
        roughness: 0.95,
      }),
      bouclePiping: new THREE.MeshStandardMaterial({ color: 0x9c9589, roughness: 0.92 }),
      throwBlanket: new THREE.MeshStandardMaterial({ color: 0x5c665f, roughness: 0.94 }),
      rug: new THREE.MeshStandardMaterial({
        map: rug.map,
        bumpMap: rug.bumpMap,
        bumpScale: 0.016,
        roughness: 0.97,
      }),
      fringe: new THREE.MeshStandardMaterial({ color: 0xd4cec2, roughness: 0.98 }),
      artwork: new THREE.MeshStandardMaterial({ map: artwork, roughness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x7f97a5,
        roughness: 0.24,
        metalness: 0.22,
        transparent: true,
        opacity: 0.3,
      }),
      plant: new THREE.MeshStandardMaterial({ color: 0x364d36, roughness: 0.92 }),
      pot: new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.9 }),
      marbleCounter: new THREE.MeshStandardMaterial({
        map: marble.map,
        bumpMap: marble.bumpMap,
        bumpScale: 0.008,
        roughnessMap: marble.roughnessMap,
        roughness: 0.62,
      }),
      brass: new THREE.MeshStandardMaterial({ color: 0xa18d69, roughness: 0.4, metalness: 0.62 }),
      sunPatch: new THREE.MeshBasicMaterial({
        color: 0xfff3dc,
        transparent: true,
        opacity: 0.12,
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

    addBox(G, g, 0.13, 0.065, 0.24, -0.095, 0, 0.04, shoeMat, false);
    addBox(G, g, 0.13, 0.065, 0.24, 0.095, 0, 0.04, shoeMat, false);

    addBox(G, g, 0.14, 0.68, 0.15, -0.095, 0.065, 0, trouserMat, true);
    addBox(G, g, 0.14, 0.68, 0.15, 0.095, 0.065, 0, trouserMat, true);

    const torso = new THREE.Group();
    torso.position.set(0, 0.745, 0);
    g.add(torso);

    addBox(G, torso, 0.36, 0.05, 0.21, 0, 0, 0, beltMat, false);
    addBox(G, torso, 0.055, 0.04, 0.02, 0, 0.005, 0.11, brassMat, false);
    addBox(G, torso, 0.38, 0.56, 0.21, 0, 0.05, 0, blazerMat, true);
    addBox(G, torso, 0.11, 0.28, 0.02, 0, 0.33, 0.102, shirtMat, false);
    addBox(G, torso, 0.15, 0.06, 0.15, 0, 0.59, 0.01, shirtMat, false);

    const lapL = addBox(G, torso, 0.065, 0.26, 0.025, -0.068, 0.34, 0.11, blazerMat, false);
    lapL.rotation.z = 0.22;
    const lapR = addBox(G, torso, 0.065, 0.26, 0.025, 0.068, 0.34, 0.11, blazerMat, false);
    lapR.rotation.z = -0.22;
    addBox(G, torso, 0.022, 0.022, 0.015, 0.018, 0.2, 0.112, brassMat, false);
    addBox(G, torso, 0.022, 0.022, 0.015, 0.018, 0.12, 0.112, brassMat, false);

    addBox(G, torso, 0.02, 0.16, 0.012, -0.085, 0.36, 0.116, lanyardMat, false);
    addBox(G, torso, 0.065, 0.09, 0.012, -0.085, 0.27, 0.122, shirtMat, false);

    const armL = new THREE.Group();
    armL.position.set(-0.23, 0.56, 0);
    armL.rotation.z = 0.08;
    addBox(G, armL, 0.1, 0.44, 0.11, 0, -0.44, 0, blazerMat, false);
    addBox(G, armL, 0.085, 0.03, 0.095, 0, -0.435, 0, shirtMat, false);
    addBox(G, armL, 0.078, 0.022, 0.088, 0, -0.455, 0, brassMat, false);
    const handL = new THREE.Mesh(G.sphereGeo, skinMat);
    handL.scale.set(0.046, 0.052, 0.042);
    handL.position.set(0, -0.49, 0);
    armL.add(handL);
    torso.add(armL);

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

    const tube = new THREE.Mesh(G.cylGeo, rollMat);
    tube.scale.set(0.046, 0.54, 0.046);
    tube.position.set(0.03, -0.44, 0.1);
    tube.rotation.x = Math.PI * 0.42;
    tube.rotation.z = 0.25;
    armR.add(tube);
    torso.add(armR);

    const neck = new THREE.Mesh(G.cylGeo, skinMat);
    neck.scale.set(0.058, 0.11, 0.058);
    neck.position.set(0, 0.65, 0);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.81, 0.005);
    torso.add(head);

    const skull = new THREE.Mesh(G.sphereGeo, skinMat);
    skull.scale.set(0.135, 0.155, 0.14);
    head.add(skull);

    const hairTop = new THREE.Mesh(G.sphereGeo, hairMat);
    hairTop.scale.set(0.142, 0.13, 0.148);
    hairTop.position.set(0, 0.042, -0.018);
    head.add(hairTop);
    const hairBack = new THREE.Mesh(G.boxGeo, hairMat);
    hairBack.scale.set(0.245, 0.19, 0.11);
    hairBack.position.set(0, -0.01, -0.085);
    head.add(hairBack);

    [-0.048, 0.048].forEach((ex) => {
      const eye = new THREE.Mesh(G.sphereGeo, featureMat);
      eye.scale.set(0.014, 0.012, 0.01);
      eye.position.set(ex, 0.018, 0.13);
      head.add(eye);
      addBox(G, head, 0.036, 0.009, 0.01, ex, 0.04, 0.13, hairMat, false);
    });
    addBox(G, head, 0.018, 0.042, 0.022, 0, -0.018, 0.136, skinMat, false);
    addBox(G, head, 0.046, 0.011, 0.01, 0, -0.056, 0.129, mouthMat, false);

    g.userData.head = head;
    g.userData.torso = torso;

    return g;
  }

  // Build a calm, richly textured 3D Interior Room at origin (exact W=12, D=10, H=4.2 layout)
  function buildInteriorScene(THREE, plot) {
    const { geo: G, mat: M } = ensureCache(THREE);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x283036);

    // Calibrated soft photographic daylight without clipping marble countertop white
    const hemi = new THREE.HemisphereLight(0xdce4ea, 0x3b352d, 0.64);
    scene.add(hemi);

    const windowSun = new THREE.DirectionalLight(0xfff0d4, 1.05);
    windowSun.position.set(14, 8.5, 2.5);
    scene.add(windowSun);

    const cornerFill = new THREE.DirectionalLight(0xc2d0dc, 0.34);
    cornerFill.position.set(-10, 6, 8);
    scene.add(cornerFill);

    const pendantGlow = new THREE.PointLight(0xffdfb0, 0.56, 15);
    pendantGlow.position.set(0, 3.55, -0.6);
    scene.add(pendantGlow);

    const isModernStone =
      plot.style === 'modern' || plot.style === 'pavilion' || plot.style === 'tower' || plot.style === 'skyscraper';
    const isCommercial = plot.style === 'tower' || plot.style === 'skyscraper' || plot.style === 'pavilion';

    const floorMat = isModernStone ? M.floorStone : M.floorWood;
    const accentWallMat =
      plot.style === 'courtyard' ? M.accentCourtyard : plot.style === 'beach' ? M.accentBeach : M.accentSlate;

    const W = 12, D = 10, H = 4.2;

    // Floor slab + soft translucent daylight sun patch from right window
    addBox(G, scene, W, 0.2, D, 0, -0.2, 0, floorMat);
    const sunPatch = new THREE.Mesh(G.planeGeo, M.sunPatch);
    sunPatch.rotation.x = -Math.PI * 0.5;
    sunPatch.scale.set(5.4, 7.6, 1);
    sunPatch.position.set(2.9, 0.015, 0.2);
    scene.add(sunPatch);

    // Back wall + left wall (Venetian limewash plaster)
    addBox(G, scene, W, H, 0.22, 0, 0, -D * 0.5, accentWallMat);
    addBox(G, scene, 0.22, H, D, -W * 0.5, 0, 0, M.wall);

    // Subtle baseboard & crown molding trim
    addBox(G, scene, W, 0.14, 0.04, 0, 0, -D * 0.5 + 0.13, M.trim);
    addBox(G, scene, 0.04, 0.14, D, -W * 0.5 + 0.13, 0, 0, M.trim);
    addBox(G, scene, W, 0.1, 0.06, 0, H - 0.1, -D * 0.5 + 0.14, M.trim);
    addBox(G, scene, 0.06, 0.1, D, -W * 0.5 + 0.14, H - 0.1, 0, M.trim);

    // Floor-to-ceiling window opening along right wall
    addBox(G, scene, 0.14, 0.45, D, W * 0.5, 0, 0, M.wall);
    addBox(G, scene, 0.24, 0.055, D, W * 0.5 - 0.03, 0.45, 0, M.trim);
    addBox(G, scene, 0.14, 0.55, D, W * 0.5, H - 0.55, 0, M.wall);
    addBox(G, scene, 0.05, H - 1.0, D - 0.4, W * 0.5, 0.45, 0, M.glass);
    for (let z = -3.6; z <= 3.6; z += 2.4) {
      addBox(G, scene, 0.12, H - 1.0, 0.08, W * 0.5, 0.45, z, M.dark);
    }

    // Framed minimalist architectural print on back wall
    addBox(G, scene, 2.4, 1.5, 0.06, -1.8, 1.85, -D * 0.5 + 0.15, M.dark);
    addBox(G, scene, 2.22, 1.32, 0.03, -1.8, 1.94, -D * 0.5 + 0.19, M.artwork);

    // Woven linen area rug with border stripe & fringed end trims
    addBox(G, scene, 5.2, 0.04, 3.8, -1.6, 0.01, 0.9, M.rug);
    addBox(G, scene, 0.1, 0.02, 3.74, -4.25, 0.01, 0.9, M.fringe);
    addBox(G, scene, 0.1, 0.02, 3.74, 1.05, 0.01, 0.9, M.fringe);

    // Living area sofa (boucle linen, 3 tufted seat pads, 3 angled back cushions, piping, throw, walnut legs)
    addBox(G, scene, 3.4, 0.12, 1.02, -1.8, 0.14, -0.5, M.boucle); // upholstered deck base
    addBox(G, scene, 3.42, 0.022, 0.022, -1.8, 0.25, 0.015, M.bouclePiping); // front base piping
    // Tapered walnut legs with brass ferrule caps
    [[-3.32, -0.92], [-0.28, -0.92], [-3.32, -0.08], [-0.28, -0.08]].forEach(([lx, lz]) => {
      addBox(G, scene, 0.065, 0.14, 0.065, lx, 0, lz, M.walnut);
      addBox(G, scene, 0.068, 0.032, 0.068, lx, 0, lz, M.brass);
    });
    // 3 distinct spaced seat cushions with subtle height variation
    [-2.78, -1.8, -0.82].forEach((cx, idx) => {
      const ch = idx === 1 ? 0.185 : 0.175;
      addBox(G, scene, 0.94, ch, 0.88, cx, 0.26, -0.44, M.boucle);
      addBox(G, scene, 0.92, 0.018, 0.02, cx, 0.26 + ch - 0.01, 0.005, M.bouclePiping);
    });
    // Structural sofa back & arms
    addBox(G, scene, 3.4, 0.56, 0.2, -1.8, 0.26, -0.91, M.boucle);
    addBox(G, scene, 0.22, 0.44, 1.02, -3.39, 0.26, -0.5, M.boucle);
    addBox(G, scene, 0.22, 0.44, 1.02, -0.21, 0.26, -0.5, M.boucle);
    // 3 angled backrest cushions
    [-2.78, -1.8, -0.82].forEach((cx) => {
      const bc = addBox(G, scene, 0.9, 0.36, 0.17, cx, 0.43, -0.74, M.boucle);
      bc.rotation.x = -0.18;
    });
    // Tucked throw blanket draped softly across right arm
    addBox(G, scene, 0.28, 0.05, 0.62, -0.21, 0.7, -0.44, M.throwBlanket);
    addBox(G, scene, 0.05, 0.34, 0.58, -0.09, 0.38, -0.44, M.throwBlanket);

    // Coffee table (walnut ribbon grain top, lip trim, apron frame, steel legs & brass foot caps)
    addBox(G, scene, 1.68, 0.065, 0.92, -1.8, 0.355, 1.25, M.walnut);
    addBox(G, scene, 1.72, 0.022, 0.96, -1.8, 0.338, 1.25, M.dark); // beveled edge lip
    addBox(G, scene, 1.48, 0.065, 0.74, -1.8, 0.275, 1.25, M.walnut); // chamfered apron
    [[-2.48, 0.9], [-1.12, 0.9], [-2.48, 1.6], [-1.12, 1.6]].forEach(([lx, lz]) => {
      addBox(G, scene, 0.06, 0.34, 0.06, lx, 0, lz, M.dark);
      addBox(G, scene, 0.066, 0.04, 0.066, lx, 0, lz, M.brass);
    });

    // Sculptural indoor potted plant
    const pot = new THREE.Mesh(G.cylGeo, M.pot);
    pot.scale.set(0.28, 0.55, 0.28);
    pot.position.set(4.5, 0.275, -3.6);
    scene.add(pot);
    const leaf = new THREE.Mesh(G.leafGeo, M.plant);
    leaf.position.set(4.5, 1.05, -3.6);
    scene.add(leaf);

    if (isCommercial) {
      // Studio conference/drafting table (walnut top, apron, steel legs, brass caps) & bookcase
      addBox(G, scene, 3.82, 0.09, 1.62, 2.6, 0.75, -1.2, M.walnut);
      addBox(G, scene, 3.52, 0.075, 1.38, 2.6, 0.675, -1.2, M.dark);
      [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]].forEach(([dx, dz]) => {
        addBox(G, scene, 0.085, 0.72, 0.085, 2.6 + dx, 0, -1.2 + dz, M.dark);
        addBox(G, scene, 0.092, 0.045, 0.092, 2.6 + dx, 0, -1.2 + dz, M.brass);
      });
      addBox(G, scene, 0.45, 2.8, 3.8, -W * 0.5 + 0.38, 0, -1.2, M.walnut);
      for (let sy = 0.6; sy <= 2.4; sy += 0.6) {
        addBox(G, scene, 0.48, 0.06, 3.82, -W * 0.5 + 0.38, sy, -1.2, M.dark);
      }
    } else {
      // Kitchen island with fluted dark cabinet base, brass pulls, honed Carrara marble top & 3 stools
      addBox(G, scene, 3.2, 0.92, 1.15, 2.8, 0, -2.1, M.flutedDark);
      addBox(G, scene, 3.16, 0.08, 1.08, 2.8, 0, -2.1, M.dark); // subtle recessed toe-kick
      // Brushed brass cabinet bar pulls
      [1.95, 2.8, 3.65].forEach((px) => {
        addBox(G, scene, 0.24, 0.022, 0.028, px, 0.74, -1.515, M.brass);
      });
      // Honed Carrara veined marble countertop with overhang lip
      addBox(G, scene, 3.4, 0.085, 1.34, 2.8, 0.92, -2.1, M.marbleCounter);
      addBox(G, scene, 3.42, 0.022, 1.36, 2.8, 0.905, -2.1, M.trim);

      // Wood-and-steel counter stools with footrest bars & cushioned linen pads
      [1.8, 2.8, 3.8].forEach((sx) => {
        addBox(G, scene, 0.36, 0.055, 0.36, sx, 0.61, -1.25, M.walnut);
        addBox(G, scene, 0.32, 0.045, 0.32, sx, 0.665, -1.25, M.boucle);
        [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([ox, oz]) => {
          addBox(G, scene, 0.032, 0.61, 0.032, sx + ox, 0, -1.25 + oz, M.dark);
        });
        addBox(G, scene, 0.28, 0.022, 0.022, sx, 0.22, -1.11, M.brass); // footrest bar
      });

      // Hanging brass pendant lamps above island
      [2.1, 3.5].forEach((px) => {
        addBox(G, scene, 0.03, 1.4, 0.03, px, 2.8, -2.1, M.dark);
        const shade = new THREE.Mesh(G.coneGeo, M.brass);
        shade.scale.set(0.24, 0.22, 0.24);
        shade.position.set(px, 2.7, -2.1);
        scene.add(shade);
      });

      // Dining table (walnut ribbon grain, apron, steel legs, brass foot caps) & chairs
      addBox(G, scene, 2.44, 0.08, 1.28, 2.6, 0.72, 1.8, M.walnut);
      addBox(G, scene, 2.2, 0.07, 1.04, 2.6, 0.65, 1.8, M.dark);
      [[1.65, 1.32], [3.55, 1.32], [1.65, 2.28], [3.55, 2.28]].forEach(([lx, lz]) => {
        addBox(G, scene, 0.075, 0.72, 0.075, lx, 0, lz, M.dark);
        addBox(G, scene, 0.082, 0.04, 0.082, lx, 0, lz, M.brass);
      });
      [1.9, 3.3].forEach((cx) => {
        addBox(G, scene, 0.44, 0.06, 0.44, cx, 0.44, 0.95, M.boucle);
        addBox(G, scene, 0.44, 0.06, 0.44, cx, 0.44, 2.65, M.boucle);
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
