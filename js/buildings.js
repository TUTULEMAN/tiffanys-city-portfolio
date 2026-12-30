/* Realistic, GPU-friendly procedural 3D architectural buildings for Tiffany's City.
 * Exports window.CityBuildings = { buildPlot(THREE, ctx, plot), getPlotHeight(plot) }
 *
 * Performance & shadow discipline:
 * - Shared unit geometries (Box, Cylinder, Cone, Dodecahedron, Edges, Gable, Shed)
 *   are allocated once and reused across every plot and loop.
 * - Zero MeshPhysicalMaterial or clearcoat passes; reuses ctx.MAT + cached
 *   muted MeshStandardMaterial fallbacks aligned to grounded architectural tones.
 * - Anti-z-fighting discipline: every window backing, glazing pane, mullion,
 *   louver, spandrel panel, siding band, door groove, and flashing edge is offset
 *   outward along the face normal (dir = +1/-1) with zero coplanar boxes.
 * - castShadow = false on all tiny trim (mullions, railings, steps, louvers, fins,
 *   sills, lintels, sconces, vents, siding bands, post bases, chairs, stepping stones,
 *   roof ribs, cables, hedges, garage panel grooves).
 */
(() => {
  'use strict';

  const _cache = {
    threeRef: null,
    matRef: null,
    geo: null,
    mat: null,
    helpers: null,
  };

  function ensureCache(THREE, baseMAT) {
    if (_cache.threeRef === THREE && _cache.matRef === baseMAT && _cache.geo) {
      return _cache;
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 7);
    const coneGeo = new THREE.ConeGeometry(1, 1, 6);
    const shrubGeo = new THREE.DodecahedronGeometry(1, 0);
    const edgesGeo = new THREE.EdgesGeometry(boxGeo);

    // Normalized unit gabled roof prism: X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5]
    // Ridge runs along X axis by default (rotateY PI/2 for ridge along Z).
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.5, 0);
    gableShape.lineTo(0.5, 0);
    gableShape.lineTo(0, 1);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 1,
      bevelEnabled: false,
      steps: 1,
    });
    gableGeo.translate(0, 0, -0.5);
    gableGeo.rotateY(Math.PI * 0.5);
    gableGeo.computeVertexNormals();

    // Normalized unit sloped shed roof wedge: X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5]
    // High edge at -Z, low edge at +Z (facing front/ocean).
    const shedShape = new THREE.Shape();
    shedShape.moveTo(-0.5, 0);
    shedShape.lineTo(0.5, 0);
    shedShape.lineTo(0.5, 1);
    shedShape.lineTo(-0.5, 0.14);
    shedShape.closePath();
    const shedGeo = new THREE.ExtrudeGeometry(shedShape, {
      depth: 1,
      bevelEnabled: false,
      steps: 1,
    });
    shedGeo.translate(0, 0, -0.5);
    shedGeo.rotateY(Math.PI * 0.5);
    shedGeo.computeVertexNormals();

    const makeStd = (opts) => new THREE.MeshStandardMaterial(opts);
    const darkSteelShared = baseMAT.darkSteel || makeStd({ color: 0x26292c, roughness: 0.55, metalness: 0.4 });

    _cache.threeRef = THREE;
    _cache.matRef = baseMAT;
    _cache.geo = {
      boxGeo,
      cylGeo,
      coneGeo,
      shrubGeo,
      edgesGeo,
      gableGeo,
      shedGeo,
    };
    // Muted grounded Nordic architectural photography palette (aligned with DESLOP_GUIDE)
    _cache.mat = {
      roofSlate: baseMAT.roofSlate || makeStd({ color: 0x2b3136, roughness: 0.72, metalness: 0.28 }),
      sand: baseMAT.sand || makeStd({ color: 0xb8ae9c, roughness: 0.97, metalness: 0.0 }),
      driftwood: baseMAT.driftwood || makeStd({ color: 0x6b6054, roughness: 0.94, metalness: 0.0 }),
      driveway: baseMAT.driveway || makeStd({ color: 0x4c4e4f, roughness: 0.9, metalness: 0.02 }),
      lotGrass: baseMAT.lotGrass || makeStd({ color: 0x455241, roughness: 0.96, metalness: 0.0 }),
      lineBorder: new THREE.LineBasicMaterial({ color: 0x1f3026, transparent: true, opacity: 0.48 }),
      hitMat: new THREE.MeshBasicMaterial({ visible: false }),
      cableMat: darkSteelShared,
      garageMuted: baseMAT.coping || makeStd({ color: 0xcbc5b9, roughness: 0.85 }),
      duneGrass: baseMAT.roofGreen || makeStd({ color: 0x3a473a, roughness: 0.96 }),
      sconceGlow: makeStd({ color: 0xc9b999, emissive: 0x8a6d43, emissiveIntensity: 0.16, roughness: 0.48 }),
      plinthStone: baseMAT.stone || makeStd({ color: 0x8c877d, roughness: 0.88 }),
      flashing: darkSteelShared,
      spandrel: makeStd({ color: 0x343d44, roughness: 0.56, metalness: 0.28 }),
      thatch: makeStd({ color: 0x9b845d, roughness: 0.96, metalness: 0.0 }),
      bamboo: makeStd({ color: 0x8b7450, roughness: 0.88, metalness: 0.0 }),
      stuccoWarm: makeStd({ color: 0xdfd8c9, roughness: 0.9, metalness: 0.0 }),
      surfTeal: makeStd({ color: 0x4f787e, roughness: 0.58, metalness: 0.08 }),
    };
    _cache.helpers = makeHelpers(THREE, baseMAT, _cache.geo, _cache.mat);

    return _cache;
  }

  function makeHelpers(THREE, MAT, G, EM) {
    function addFastBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
      const m = new THREE.Mesh(G.boxGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y + h * 0.5, z);
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    function addCyl(parent, r, h, x, y, z, mat, cast = false, receive = true) {
      const m = new THREE.Mesh(G.cylGeo, mat);
      m.scale.set(r, h, r);
      m.position.set(x, y + h * 0.5, z);
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    function addCone(parent, r, h, x, y, z, mat, cast = false, receive = false) {
      const m = new THREE.Mesh(G.coneGeo, mat);
      m.scale.set(r, h, r);
      m.position.set(x, y + h * 0.5, z);
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    function addGable(parent, w, h, d, x, y, z, mat, rotY = 0, cast = true, receive = true) {
      const m = new THREE.Mesh(G.gableGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      if (rotY) m.rotation.y = rotY;
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    function addShed(parent, w, h, d, x, y, z, mat, rotY = 0, cast = true, receive = true) {
      const m = new THREE.Mesh(G.shedGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      if (rotY) m.rotation.y = rotY;
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    function addShrub(parent, x, y, z, r = 0.3, mat = MAT.oak, cast = false) {
      const m = new THREE.Mesh(G.shrubGeo, mat);
      m.scale.set(r, r * 0.85, r);
      m.position.set(x, y + r * 0.52, z);
      m.castShadow = cast;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function addHedgeRow(parent, x1, z1, x2, z2, y, count, r, mat) {
      const matUse = mat || MAT.pineMid;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const hx = x1 + (x2 - x1) * t;
        const hz = z1 + (z2 - z1) * t;
        const scaleR = r * (i % 2 === 0 ? 1.0 : 0.88);
        addShrub(parent, hx, y, hz, scaleR, matUse, false);
      }
    }

    // Anti-z-fighting architectural window assembly.
    // axis: 'z' faces +/-Z (width along X), 'x' faces +/-X (width along Z).
    // dir: +1 for +Z/+X outer face, -1 for -Z/-X outer face.
    // Wall face sits at (x, z); backing reveal clears wall by 0.02, glass sits at 0.085,
    // mullions project +0.035 beyond glass (at 0.12), sill & drip-cap lintel project to 0.16.
    function addRecessedWindow(parent, w, h, x, y, z, axis, cols, rows, warm = false, dir = 1) {
      const isZ = axis === 'z';
      const paneMat = warm ? EM.sconceGlow : MAT.glass;
      const frameT = 0.055;

      const backOff = dir * 0.05; // depth 0.06 -> spans [0.02, 0.08]
      const glassOff = dir * 0.095; // depth 0.03 -> spans [0.08, 0.11]
      const mullOff = dir * 0.132; // depth 0.035 -> spans [0.115, 0.15]
      const trimOff = dir * 0.11; // depth 0.14 -> spans [0.04, 0.18]

      // Dark backing frame (clear of wall face)
      addFastBox(
        parent,
        isZ ? w + 0.1 : 0.06,
        h + 0.08,
        isZ ? 0.06 : w + 0.1,
        isZ ? x : x + backOff,
        y - 0.03,
        isZ ? z + backOff : z,
        MAT.darkSteel,
        false,
        false
      );
      // Glazing pane clearly proud of backing
      addFastBox(
        parent,
        isZ ? w : 0.03,
        h,
        isZ ? 0.03 : w,
        isZ ? x : x + glassOff,
        y,
        isZ ? z + glassOff : z,
        paneMat,
        false,
        false
      );
      // Projecting stone sill
      addFastBox(
        parent,
        isZ ? w + 0.18 : 0.14,
        0.065,
        isZ ? 0.14 : w + 0.18,
        isZ ? x : x + trimOff,
        y - 0.07,
        isZ ? z + trimOff : z,
        MAT.coping,
        false,
        true
      );
      // Drip-cap lintel above header
      addFastBox(
        parent,
        isZ ? w + 0.18 : 0.15,
        0.06,
        isZ ? 0.15 : w + 0.18,
        isZ ? x : x + trimOff,
        y + h + 0.025,
        isZ ? z + trimOff : z,
        MAT.coping,
        false,
        false
      );
      // Thin metal drip flashing edge
      addFastBox(
        parent,
        isZ ? w + 0.2 : 0.16,
        0.025,
        isZ ? 0.16 : w + 0.2,
        isZ ? x : x + trimOff,
        y + h + 0.085,
        isZ ? z + trimOff : z,
        EM.flashing,
        false,
        false
      );
      // Vertical mullions clearly +0.035 in front of glass
      for (let i = 0; i <= cols; i++) {
        const off = -w * 0.5 + (w * i) / cols;
        addFastBox(
          parent,
          isZ ? frameT : 0.036,
          h,
          isZ ? 0.036 : frameT,
          isZ ? x + off : x + mullOff,
          y,
          isZ ? z + mullOff : z + off,
          MAT.darkSteel,
          false,
          false
        );
      }
      // Horizontal mullions clearly +0.035 in front of glass
      for (let j = 1; j < rows; j++) {
        const oy = y + (h * j) / rows;
        addFastBox(
          parent,
          isZ ? w : 0.036,
          frameT,
          isZ ? 0.036 : w,
          isZ ? x : x + mullOff,
          oy,
          isZ ? z + mullOff : z,
          MAT.darkSteel,
          false,
          false
        );
      }
    }

    // Exterior warm architectural sconce mounted cleanly proud of wall face
    function addWallSconce(parent, x, y, z, axis = 'z', dir = 1) {
      const isZ = axis === 'z';
      const plateOff = dir * 0.095;
      const bulbOff = dir * 0.128;
      addFastBox(
        parent,
        isZ ? 0.065 : 0.04,
        0.16,
        isZ ? 0.04 : 0.065,
        isZ ? x : x + plateOff,
        y,
        isZ ? z + plateOff : z,
        MAT.darkSteel,
        false,
        false
      );
      addFastBox(
        parent,
        isZ ? 0.048 : 0.036,
        0.095,
        isZ ? 0.036 : 0.048,
        isZ ? x : x + bulbOff,
        y + 0.032,
        isZ ? z + bulbOff : z,
        EM.sconceGlow,
        false,
        false
      );
    }

    // Foundation plinth water-table band around massing base
    function addWaterTable(parent, w, d, x, y, z, h = 0.28) {
      addFastBox(parent, w + 0.12, h, d + 0.12, x, y, z, EM.plinthStone, true, true);
      addFastBox(parent, w + 0.18, 0.045, d + 0.18, x, y + h, z, MAT.coping, false, true);
    }

    // Parapet cap flashing overhanging wall top cleanly
    function addParapetCap(parent, w, d, x, y, z, h = 0.16) {
      addFastBox(parent, w + 0.18, h, d + 0.18, x, y, z, EM.flashing, true, true);
      addFastBox(parent, w + 0.24, 0.04, d + 0.24, x, y + h, z, MAT.coping, false, true);
    }

    // Horizontal timber siding accent strips offset cleanly from wall face
    function addSidingBands(parent, w, x, yStart, count, gap, zFace, dir = 1) {
      const zOff = zFace + dir * 0.045;
      for (let i = 0; i < count; i++) {
        addFastBox(parent, w, 0.035, 0.03, x, yStart + i * gap, zOff, MAT.teak, false, false);
      }
    }

    function addSteps(parent, x, y, z, width, count, stepH, stepD, dirZ, mat) {
      for (let i = 0; i < count; i++) {
        const sz = z + (count - 1 - i) * stepD * dirZ;
        addFastBox(parent, width, stepH * (i + 1), stepD, x, y, sz, mat, false, true);
      }
    }

    function addColumn(parent, x, y, z, h, r, mat, capMat) {
      const mUse = mat || MAT.coping;
      const cUse = capMat || MAT.coping;
      // Steel/stone post base shoe
      addFastBox(parent, r * 3.0, 0.075, r * 3.0, x, y, z, EM.flashing, false, true);
      addFastBox(parent, r * 2.6, 0.065, r * 2.6, x, y + 0.075, z, cUse, false, true);
      addCyl(parent, r, Math.max(0.2, h - 0.21), x, y + 0.14, z, mUse, true, true);
      addFastBox(parent, r * 2.5, 0.07, r * 2.5, x, y + h - 0.07, z, cUse, false, false);
    }

    function addCableRailing(parent, x, y, z, length, height, axis) {
      const isZ = axis === 'z';
      const posts = Math.max(2, Math.round(length / 1.15) + 1);
      addFastBox(parent, isZ ? length : 0.055, 0.045, isZ ? 0.055 : length, x, y + height - 0.045, z, MAT.darkSteel, false, false);
      for (let i = 0; i < posts; i++) {
        const off = -length * 0.5 + (length * i) / (posts - 1);
        addFastBox(parent, 0.045, height, 0.045, isZ ? x + off : x, y, isZ ? z : z + off, MAT.darkSteel, false, false);
      }
      addFastBox(parent, isZ ? length - 0.08 : 0.022, height - 0.12, isZ ? 0.022 : length - 0.08, x, y + 0.06, z, MAT.glassRail, false, false);
      for (let c = 1; c <= 2; c++) {
        const cy = y + (height * c) / 3;
        addFastBox(parent, isZ ? length : 0.02, 0.014, isZ ? 0.02 : length, x, cy, z, EM.cableMat, false, false);
      }
    }

    function addChimney(parent, x, y, z, w, h, d, mat) {
      addFastBox(parent, w, h, d, x, y, z, mat || MAT.brick, true, true);
      addFastBox(parent, w + 0.12, 0.09, d + 0.12, x, y + h, z, MAT.coping, false, true);
      addCyl(parent, 0.065, 0.22, x - w * 0.18, y + h + 0.09, z, MAT.darkSteel, false, false);
      if (w >= 0.42) {
        addCyl(parent, 0.065, 0.18, x + w * 0.18, y + h + 0.09, z, MAT.darkSteel, false, false);
      }
    }

    function addRoofVent(parent, x, y, z) {
      addFastBox(parent, 0.24, 0.06, 0.24, x, y, z, EM.flashing, false, false); // curb
      addFastBox(parent, 0.18, 0.18, 0.18, x, y + 0.06, z, MAT.darkSteel, false, false);
      addFastBox(parent, 0.26, 0.045, 0.26, x, y + 0.24, z, MAT.champagne, false, false);
    }

    function addSkylightCurb(parent, w, d, x, y, z) {
      addFastBox(parent, w + 0.14, 0.12, d + 0.14, x, y, z, EM.flashing, false, true);
      addFastBox(parent, w, 0.18, d, x, y + 0.12, z, MAT.glass, false, false);
      addFastBox(parent, w + 0.08, 0.035, 0.045, x, y + 0.3, z, MAT.darkSteel, false, false);
    }

    function addLoungerLite(parent, x, y, z, rotY = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      addFastBox(g, 0.34, 0.07, 0.72, 0, 0.07, 0, MAT.teak, false, true);
      addFastBox(g, 0.3, 0.05, 0.64, 0, 0.14, 0, MAT.fabric, false, false);
      const back = addFastBox(g, 0.3, 0.05, 0.24, 0, 0.21, -0.23, MAT.fabric, false, false);
      back.rotation.x = 0.45;
      parent.add(g);
    }

    function addUmbrellaLite(parent, x, y, z, rad = 0.72, canopyMat = MAT.fabric) {
      addCyl(parent, 0.025, 1.25, x, y, z, MAT.darkSteel, false, false);
      addCone(parent, rad, 0.26, x, y + 1.18, z, canopyMat, true, false);
    }

    function addPatioSetLite(parent, x, y, z) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      addFastBox(g, 0.54, 0.055, 0.54, 0, 0.3, 0, MAT.teak, false, true);
      addFastBox(g, 0.07, 0.3, 0.07, 0, 0, 0, MAT.darkSteel, false, false);
      [[-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.4]].forEach(([cx, cz]) => {
        addFastBox(g, 0.2, 0.045, 0.2, cx, 0.17, cz, MAT.darkSteel, false, false);
        addFastBox(g, 0.035, 0.17, 0.035, cx, 0, cz, MAT.darkSteel, false, false);
      });
      addUmbrellaLite(g, 0, 0.34, 0, 0.72, MAT.fabric);
      parent.add(g);
    }

    function addSteppingStones(parent, x, y, zStart, count, stepGap, w = 0.56, d = 0.32) {
      for (let i = 0; i < count; i++) {
        addFastBox(parent, w, 0.045, d, x, y, zStart + i * stepGap, MAT.coping, false, true);
      }
    }

    return {
      addFastBox,
      addCyl,
      addCone,
      addGable,
      addShed,
      addShrub,
      addHedgeRow,
      addRecessedWindow,
      addWallSconce,
      addWaterTable,
      addParapetCap,
      addSidingBands,
      addSteps,
      addColumn,
      addCableRailing,
      addChimney,
      addRoofVent,
      addSkylightCurb,
      addLoungerLite,
      addUmbrellaLite,
      addPatioSetLite,
      addSteppingStones,
    };
  }

  // Accurate peak heights for collision-free 360 spiral camera
  function getPlotHeight(plot) {
    if (!plot) return 4.0;
    if (plot.status === 'empty') return 0.9;
    if (plot.status === 'in-progress') return 6.4;

    const minDim = plot.worldSize
      ? Math.min(plot.worldSize.w, plot.worldSize.d) / 3.2
      : Math.min(plot.w || 2, plot.h || 2);
    switch (plot.style) {
      case 'skyscraper':
        return minDim >= 3 ? 20.6 : 16.6;
      case 'tower':
        return 11.6;
      case 'university':
        return 11.2;
      case 'museum':
        return 6.8;
      case 'library':
        return 6.4;
      case 'beverly':
        return 6.2;
      case 'malibu':
        return 6.0;
      case 'suburban':
        return 5.4;
      case 'clubhouse':
        return 6.2;
      case 'cantilever':
        return 8.6;
      case 'brickloft':
        return 9.2;
      case 'containerport':
        return 8.2;
      case 'portwarehouse':
        return 5.4;
      case 'tikibar':
        return 4.4;
      case 'beach':
        return 6.0;
      case 'house':
        return 5.5;
      case 'modern':
        return 6.4;
      case 'courtyard':
        return 5.2;
      case 'cabin':
        return 4.2;
      case 'pavilion':
        return 4.3;
      default:
        return 5.0;
    }
  }

  function buildPlot(THREE, ctx, plot) {
    const { MAT, TILE, gridToWorld, addRoundedShell, craneBooms, pickables } = ctx;
    const { geo: G, mat: EM, helpers: H } = ensureCache(THREE, MAT);

    const g = new THREE.Group();
    const center = plot.worldPos
      ? plot.worldPos
      : gridToWorld(plot.gx + plot.w * 0.5, plot.gy + plot.h * 0.5);
    const pw = plot.worldSize ? plot.worldSize.w : plot.w * TILE - 0.28;
    const pd = plot.worldSize ? plot.worldSize.d : plot.h * TILE - 0.28;
    const s = Math.min(pw, pd) / 6.12;
    g.position.set(center.x, 0, center.z);
    if (plot.rotY) g.rotation.y = plot.rotY;
    g.userData.plotId = plot.id;

    // Hitbox scaled to actual building height so clicking skyscrapers works anywhere
    const hitH = plot.status === 'built' ? Math.max(4.5, getPlotHeight(plot) * 0.92) : plot.status === 'in-progress' ? 5.2 : 0.9;
    const hit = new THREE.Mesh(G.boxGeo, EM.hitMat);
    hit.scale.set(pw, hitH, pd);
    hit.position.y = hitH * 0.5;
    hit.userData.plotId = plot.id;
    hit.userData.plotGroupId = plot.id;
    g.add(hit);
    if (Array.isArray(pickables)) pickables.push(hit);

    if (plot.status === 'empty') {
      buildEmptyLot(H, MAT, EM, G, g, pw, pd, plot);
    } else if (plot.status === 'in-progress') {
      buildInProgress(THREE, H, MAT, g, pw, pd, craneBooms);
    } else {
      switch (plot.style) {
        case 'university':
          buildUniversity(H, MAT, EM, g, pw, pd, s);
          break;
        case 'library':
          buildLibrary(H, MAT, EM, g, pw, pd, s);
          break;
        case 'museum':
          buildMuseum(H, MAT, EM, g, pw, pd, s);
          break;
        case 'beverly':
          buildBeverlyEstate(H, MAT, EM, g, pw, pd, s);
          break;
        case 'malibu':
          buildMalibuHouse(H, MAT, EM, g, pw, pd, s);
          break;
        case 'suburban':
          buildSuburbanHome(H, MAT, EM, g, pw, pd, s, plot);
          break;
        case 'tikibar':
          buildTikiBar(H, MAT, EM, g, pw, pd, s);
          break;
        case 'clubhouse':
          buildClubhouse(H, MAT, EM, g, pw, pd, s);
          break;
        case 'house':
          buildHouse(H, MAT, EM, g, pw, pd, s);
          break;
        case 'beach':
          buildBeachHouse(H, MAT, EM, g, pw, pd, s);
          break;
        case 'skyscraper':
          buildSkyscraper(H, MAT, EM, g, pw, pd, s);
          break;
        case 'cabin':
          buildCabin(H, MAT, EM, g, pw, pd, s);
          break;
        case 'courtyard':
          buildCourtyard(H, MAT, EM, g, pw, pd, s);
          break;
        case 'pavilion':
          buildPavilion(H, MAT, EM, addRoundedShell, g, pw, pd, s);
          break;
        case 'tower':
          buildTower(H, MAT, EM, g, pw, pd, s);
          break;
        case 'cantilever':
          buildCantileverVilla(THREE, H, MAT, EM, g, pw, pd, s, plot);
          break;
        case 'brickloft':
          buildBrickLoft(H, MAT, EM, g, pw, pd, s);
          break;
        case 'containerport':
          buildContainerPort(THREE, H, MAT, EM, g, pw, pd, s, plot);
          break;
        case 'portwarehouse':
          buildPortWarehouse(THREE, H, MAT, EM, g, pw, pd, s);
          break;
        case 'modern':
        default:
          buildModernVilla(H, MAT, EM, g, pw, pd, s);
          break;
      }
    }

    if (plot.status === 'built') {
      batchStaticPlotMeshes(THREE, g, hit);
    }

    // Tag every mesh inside the plot group so app.js can fade/ghost neighbors during focus
    g.traverse((obj) => {
      if (obj.isMesh || obj.isLineSegments) {
        obj.userData.plotGroupId = plot.id;
      }
    });

    return g;
  }

  // Merge static meshes sharing material/shadow/uv signature to cut draw calls 5-10x
  function batchStaticPlotMeshes(THREE, plotGroup, hitMesh) {
    plotGroup.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(plotGroup.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const normMat = new THREE.Matrix3();
    const buckets = new Map();
    const toRemove = [];

    plotGroup.traverse((obj) => {
      if (!obj.isMesh || obj === hitMesh || obj.userData.skipBatch) return;
      if (!obj.geometry || !obj.material || Array.isArray(obj.material)) return;
      const posAttr = obj.geometry.attributes.position;
      if (!posAttr) return;
      const hasUV = Boolean(obj.geometry.attributes.uv);
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}${obj.receiveShadow ? 1 : 0}|${hasUV ? 1 : 0}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          material: obj.material,
          castShadow: Boolean(obj.castShadow),
          receiveShadow: Boolean(obj.receiveShadow),
          hasUV,
          positions: [],
          normals: [],
          uvs: [],
          vertCount: 0,
        });
      }
      const b = buckets.get(key);
      const src = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry;
      const pA = src.attributes.position;
      const nA = src.attributes.normal;
      const uA = hasUV ? src.attributes.uv : null;

      relMat.multiplyMatrices(invRoot, obj.matrixWorld);
      normMat.getNormalMatrix(relMat);
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const posArr = new Float32Array(pA.count * 3);
      const norArr = new Float32Array(pA.count * 3);
      const uvArr = hasUV ? new Float32Array(pA.count * 2) : null;
      for (let i = 0; i < pA.count; i++) {
        v.fromBufferAttribute(pA, i).applyMatrix4(relMat);
        posArr[i * 3] = v.x;
        posArr[i * 3 + 1] = v.y;
        posArr[i * 3 + 2] = v.z;
        if (nA) {
          n.fromBufferAttribute(nA, i).applyMatrix3(normMat).normalize();
        } else {
          n.set(0, 1, 0);
        }
        norArr[i * 3] = n.x;
        norArr[i * 3 + 1] = n.y;
        norArr[i * 3 + 2] = n.z;
        if (uA) {
          uvArr[i * 2] = uA.getX(i);
          uvArr[i * 2 + 1] = uA.getY(i);
        }
      }
      b.positions.push(posArr);
      b.normals.push(norArr);
      if (hasUV) b.uvs.push(uvArr);
      b.vertCount += pA.count;
      if (src !== obj.geometry) src.dispose();
      toRemove.push(obj);
    });

    if (toRemove.length <= 2) return;
    for (const mesh of toRemove) {
      if (mesh.parent) mesh.parent.remove(mesh);
    }
    for (const b of buckets.values()) {
      const posOut = new Float32Array(b.vertCount * 3);
      const norOut = new Float32Array(b.vertCount * 3);
      const uvOut = b.hasUV ? new Float32Array(b.vertCount * 2) : null;
      let offset3 = 0;
      let offset2 = 0;
      for (let i = 0; i < b.positions.length; i++) {
        posOut.set(b.positions[i], offset3);
        norOut.set(b.normals[i], offset3);
        offset3 += b.positions[i].length;
        if (b.hasUV) {
          uvOut.set(b.uvs[i], offset2);
          offset2 += b.uvs[i].length;
        }
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(norOut, 3));
      if (b.hasUV) merged.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
      const m = new THREE.Mesh(merged, b.material);
      m.castShadow = b.castShadow;
      m.receiveShadow = b.receiveShadow;
      plotGroup.add(m);
    }
  }

  // --- Empty lot (district-aware ground surface) ---
  function buildEmptyLot(H, MAT, EM, G, g, pw, pd, plot) {
    const isBeach = plot.district === 'beach';
    const isComm = plot.district === 'commercial';
    const baseMat = isBeach ? EM.sand : isComm ? MAT.stone : EM.lotGrass;
    H.addFastBox(g, pw, 0.08, pd, 0, 0, 0, baseMat, false, true);

    const border = new THREE.LineSegments(G.edgesGeo, EM.lineBorder);
    border.scale.set(pw * 0.88, 0.04, pd * 0.88);
    border.position.y = 0.14;
    g.add(border);

    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
      H.addFastBox(g, 0.075, 0.52, 0.075, sx * pw * 0.43, 0.08, sz * pd * 0.43, MAT.trunk, false, false);
      H.addFastBox(g, 0.2, 0.11, 0.03, sx * pw * 0.43 + 0.08, 0.48, sz * pd * 0.43, MAT.crane, false, false);
    });
    if (isBeach) {
      H.addShrub(g, -pw * 0.28, 0.08, -pd * 0.24, 0.26, EM.duneGrass, false);
      H.addShrub(g, pw * 0.26, 0.08, pd * 0.22, 0.22, EM.duneGrass, false);
    }
  }

  // --- Active construction site with rotating tower crane ---
  function buildInProgress(THREE, H, MAT, g, pw, pd, craneBooms) {
    H.addFastBox(g, pw, 0.1, pd, 0, 0, 0, MAT.dirt, false, true);
    H.addFastBox(g, pw * 0.84, 0.4, pd * 0.84, 0, 0.08, 0, MAT.stone, true, true);

    for (let i = -2; i <= 2; i++) {
      H.addFastBox(g, 0.06, 0.45, 0.06, i * pw * 0.2, 0.1, pd * 0.46, MAT.crane, false, false);
    }
    H.addFastBox(g, pw * 0.82, 0.045, 0.045, 0, 0.48, pd * 0.46, MAT.crane, false, false);

    const spanX = Math.min(pw * 0.24, 1.35);
    const spanZ = Math.min(pd * 0.24, 1.35);
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        H.addFastBox(g, 0.13, 2.9, 0.13, ix * spanX - 0.35, 0.48, iz * spanZ - 0.3, MAT.darkSteel, false, true);
      }
    }
    H.addFastBox(g, spanX * 2.25, 0.16, spanZ * 2.25, -0.35, 1.82, -0.3, MAT.whiteConcrete, true, true);
    H.addFastBox(g, spanX * 2.25, 0.14, spanZ * 2.25, -0.35, 3.22, -0.3, MAT.stone, true, true);

    H.addFastBox(g, 1.05, 0.24, 0.54, pw * 0.24, 0.12, pd * 0.22, MAT.cedar, false, true);
    H.addFastBox(g, 0.88, 0.22, 0.48, pw * 0.22, 0.36, pd * 0.24, MAT.teak, false, true);

    const craneX = pw * 0.32;
    const craneZ = -pd * 0.26;
    H.addFastBox(g, 0.32, 5.4, 0.32, craneX, 0.1, craneZ, MAT.crane, true, true);
    const boomPivot = new THREE.Group();
    boomPivot.position.set(craneX, 5.4, craneZ);
    H.addFastBox(boomPivot, 0.52, 0.48, 0.48, 0, 0, 0, MAT.darkSteel, true, true);
    H.addFastBox(boomPivot, 4.2, 0.2, 0.22, -1.1, 0.2, 0, MAT.crane, true, false);
    H.addFastBox(boomPivot, 0.68, 0.42, 0.4, 0.95, 0.08, 0, MAT.stone, false, false);
    H.addFastBox(boomPivot, 0.035, 1.75, 0.035, -2.65, -1.55, 0, MAT.darkSteel, false, false);
    g.add(boomPivot);
    if (Array.isArray(craneBooms)) craneBooms.push(boomPivot);
  }

  // --- Residential Gabled Family House ("house") ---
  function buildHouse(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.18);
    H.addFastBox(g, pw, 0.12, pd, 0, 0, 0, MAT.lawnBright, false, true);

    const garX = 1.68 * k;
    const driveD = Math.max(1.5, pd * 0.42);
    H.addFastBox(g, 1.95 * k, 0.05, driveD, garX, 0.1, pd * 0.5 - driveD * 0.5, EM.driveway, false, true);
    H.addSteppingStones(g, -0.78 * k, 0.11, 1.25 * k, 4, 0.44 * k, 0.68 * k, 0.28 * k);

    const mainW = 3.25 * k;
    const mainD = 2.75 * k;
    const mainX = -0.82 * k;
    const mainZ = -0.78 * k;
    const frontFace = mainZ + (mainD - 0.06) * 0.5;
    const leftFace = mainX - (mainW - 0.06) * 0.5;

    // Foundation plinth water-table band
    H.addWaterTable(g, mainW - 0.06, mainD - 0.06, mainX, 0.1, mainZ, 0.28);
    H.addFastBox(g, mainW - 0.06, 2.08, mainD - 0.06, mainX, 0.38, mainZ, MAT.whiteConcrete, true, true);

    // Pitched standing-seam roof with overhanging eaves & fascia gutter
    const roofH = 1.55 * k;
    H.addGable(g, mainW + 0.56 * k, roofH, mainD + 0.62 * k, mainX, 2.46, mainZ, EM.roofSlate, 0, true, true);
    H.addFastBox(g, mainW + 0.6 * k, 0.07, 0.08, mainX, 2.43, mainZ + (mainD + 0.62 * k) * 0.5, EM.flashing, false, false);
    H.addFastBox(g, mainW + 0.6 * k, 0.07, 0.08, mainX, 2.43, mainZ - (mainD + 0.62 * k) * 0.5, EM.flashing, false, false);
    // Standing-seam ribs offset cleanly above slope
    const slopeAng = Math.atan2(roofH, (mainD + 0.62 * k) * 0.5);
    for (let rx = -1.35; rx <= 1.35; rx += 0.45) {
      H.addFastBox(g, 0.03, 0.045, (mainD + 0.52 * k) * 0.54, mainX + rx * k, 3.12, mainZ + mainD * 0.27, MAT.darkSteel, false, false).rotation.x = slopeAng;
      H.addFastBox(g, 0.03, 0.045, (mainD + 0.52 * k) * 0.54, mainX + rx * k, 3.12, mainZ - mainD * 0.27, MAT.darkSteel, false, false).rotation.x = -slopeAng;
    }
    H.addChimney(g, mainX - 0.92 * k, 2.52, mainZ - 0.42 * k, 0.48 * k, 1.85 * k, 0.48 * k, MAT.brick);
    H.addRoofVent(g, mainX + 1.05 * k, 2.95, mainZ - 0.55 * k);

    // Front gable dormer accent
    const dormZ = mainZ + mainD * 0.24;
    H.addFastBox(g, 0.92 * k, 0.58 * k, 0.65 * k, mainX, 2.68, dormZ, MAT.whiteConcrete, false, true);
    H.addGable(g, 1.14 * k, 0.42 * k, 0.8 * k, mainX, 2.68 + 0.58 * k, dormZ, EM.roofSlate, Math.PI * 0.5, false, true);
    H.addRecessedWindow(g, 0.52 * k, 0.42 * k, mainX, 2.78, dormZ + 0.325 * k, 'z', 2, 1, true, 1);

    // Front porch deck, shed roof, columns with base shoes & steps
    const porchD = 1.05 * k;
    const porchZ = mainZ + mainD * 0.5 + porchD * 0.5;
    H.addFastBox(g, mainW, 0.28, porchD, mainX, 0.1, porchZ, MAT.teak, true, true);
    H.addShed(g, mainW + 0.3 * k, 0.42 * k, porchD + 0.24 * k, mainX, 1.62 * k, porchZ + 0.04, EM.roofSlate, 0, true, true);
    for (let i = 0; i < 4; i++) {
      const cx = mainX - mainW * 0.44 + (mainW * 0.88 * i) / 3;
      H.addColumn(g, cx, 0.38, porchZ + porchD * 0.39, 1.28 * k, 0.065 * k, MAT.coping, MAT.coping);
    }
    H.addSteps(g, mainX, 0.1, porchZ + porchD * 0.5 + 0.16, 1.2 * k, 2, 0.14, 0.2, 1, MAT.stone);

    // Recessed front door + warm flanking sconces
    H.addFastBox(g, 0.68 * k, 1.24 * k, 0.06, mainX, 0.38, frontFace + 0.04, MAT.darkSteel, false, false);
    H.addFastBox(g, 0.58 * k, 1.16 * k, 0.05, mainX, 0.38, frontFace + 0.085, MAT.cedar, false, true);
    H.addFastBox(g, 0.24 * k, 0.3 * k, 0.03, mainX, 1.02 * k, frontFace + 0.12, EM.sconceGlow, false, false);
    H.addWallSconce(g, mainX - 0.45 * k, 1.06, frontFace, 'z', 1);
    H.addWallSconce(g, mainX + 0.45 * k, 1.06, frontFace, 'z', 1);

    // Outward-offset recessed windows (zero Z-fighting)
    H.addRecessedWindow(g, 0.72 * k, 0.88 * k, mainX - 0.92 * k, 0.72, frontFace, 'z', 2, 2, true, 1);
    H.addRecessedWindow(g, 0.72 * k, 0.88 * k, mainX + 0.92 * k, 0.72, frontFace, 'z', 2, 2, false, 1);
    H.addRecessedWindow(g, 0.8 * k, 0.66 * k, mainX - 0.92 * k, 1.66, frontFace, 'z', 2, 1, false, 1);
    H.addRecessedWindow(g, 0.8 * k, 0.66 * k, mainX + 0.92 * k, 1.66, frontFace, 'z', 2, 1, true, 1);
    H.addRecessedWindow(g, 1.15 * k, 0.92 * k, leftFace, 0.82, mainZ, 'x', 2, 1, false, -1);

    // Attached garage with recessed paneled grooves & sconces
    const garW = 2.02 * k;
    const garD = 2.28 * k;
    const garZ = -0.35 * k;
    const garFront = garZ + (garD - 0.05) * 0.5;
    H.addWaterTable(g, garW - 0.05, garD - 0.05, garX, 0.1, garZ, 0.24);
    H.addFastBox(g, garW - 0.05, 1.48 * k, garD - 0.05, garX, 0.34, garZ, MAT.whiteConcrete, true, true);
    H.addGable(g, garW + 0.36 * k, 0.78 * k, garD + 0.38 * k, garX, 0.34 + 1.48 * k, garZ, EM.roofSlate, 0, true, true);

    // Dark recessed garage opening + door leaf + horizontal & vertical panel grooves
    H.addFastBox(g, 1.56 * k, 1.2 * k, 0.05, garX, 0.34, garFront + 0.03, MAT.darkSteel, false, false);
    H.addFastBox(g, 1.46 * k, 1.14 * k, 0.05, garX, 0.34, garFront + 0.08, EM.garageMuted, false, true);
    for (let r = 1; r <= 3; r++) {
      H.addFastBox(g, 1.42 * k, 0.025, 0.025, garX, 0.34 + r * 0.28 * k, garFront + 0.115, MAT.stone, false, false);
    }
    for (let ci = -1; ci <= 1; ci += 2) {
      H.addFastBox(g, 0.025, 1.08 * k, 0.025, garX + ci * 0.36 * k, 0.37, garFront + 0.115, MAT.stone, false, false);
    }
    H.addWallSconce(g, garX - 0.88 * k, 1.05 * k, garFront, 'z', 1);
    H.addWallSconce(g, garX + 0.88 * k, 1.05 * k, garFront, 'z', 1);

    // Landscaped front hedges & layered corner shrubs
    H.addHedgeRow(g, -2.35 * k, 1.32 * k, -1.2 * k, 1.32 * k, 0.12, 4, 0.26 * k, MAT.pineMid);
    H.addHedgeRow(g, -0.35 * k, 1.32 * k, 0.48 * k, 1.32 * k, 0.12, 3, 0.24 * k, MAT.pineMid);
    H.addShrub(g, -2.35 * k, 0.12, -1.95 * k, 0.42 * k, MAT.oak, false);
    H.addShrub(g, 2.38 * k, 0.12, -1.78 * k, 0.36 * k, MAT.pineDark, false);
  }

  // --- Coastal Stilted Beach House ("beach") ---
  function buildBeachHouse(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.18);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, EM.sand, false, true);
    H.addShrub(g, -pw * 0.28, -0.25, -pd * 0.2, 1.25 * k, EM.sand, false);
    H.addShrub(g, pw * 0.24, -0.3, -pd * 0.16, 1.05 * k, EM.sand, false);
    H.addShrub(g, -pw * 0.34, 0.12, pd * 0.28, 0.36 * k, EM.duneGrass, false);
    H.addShrub(g, -pw * 0.22, 0.12, pd * 0.34, 0.28 * k, EM.duneGrass, false);
    H.addShrub(g, pw * 0.32, 0.12, -pd * 0.28, 0.32 * k, EM.duneGrass, false);

    // Weathered timber pilings with concrete footing collars
    const deckY = 1.48 * k;
    const deckW = pw * 0.86;
    const deckD = pd * 0.78;
    const pileXs = [-deckW * 0.42, -deckW * 0.14, deckW * 0.14, deckW * 0.42];
    const pileZs = [-deckD * 0.38, 0, deckD * 0.38];
    pileXs.forEach((px) => {
      pileZs.forEach((pz) => {
        H.addFastBox(g, 0.3 * k, 0.14, 0.3 * k, px, 0.08, pz, EM.plinthStone, false, true);
        H.addCyl(g, 0.115 * k, deckY, px, 0.16, pz, EM.driftwood, true, true);
      });
    });
    H.addFastBox(g, deckW - 0.18, 0.14, 0.16, 0, deckY - 0.16, -deckD * 0.38, EM.driftwood, false, true);
    H.addFastBox(g, deckW - 0.18, 0.14, 0.16, 0, deckY - 0.16, deckD * 0.38, EM.driftwood, false, true);

    H.addFastBox(g, deckW, 0.16, deckD, 0, deckY, 0, MAT.teak, true, true);
    H.addFastBox(g, deckW + 0.08, 0.045, deckD + 0.08, 0, deckY + 0.13, 0, EM.flashing, false, false);

    H.addCableRailing(g, 0, deckY + 0.16, deckD * 0.5 - 0.05, deckW - 0.06, 0.52, 'z');
    H.addCableRailing(g, -deckW * 0.5 + 0.05, deckY + 0.16, 0, deckD - 0.06, 0.52, 'x');
    H.addCableRailing(g, deckW * 0.5 - 0.05, deckY + 0.16, 0, deckD - 0.06, 0.52, 'x');

    // Wooden beach staircase
    const stairX = -deckW * 0.24;
    const stepCount = 6;
    for (let i = 0; i < stepCount; i++) {
      const t = i / (stepCount - 1);
      const sy = 0.16 + t * (deckY - 0.16);
      const sz = deckD * 0.5 + 0.85 * k * (1 - t);
      H.addFastBox(g, 0.92 * k, 0.06, 0.24 * k, stairX, sy, sz, MAT.cedar, false, true);
    }
    const railLen = Math.hypot(deckY, 0.9 * k);
    const railAng = Math.atan2(deckY, 0.9 * k);
    [-0.46 * k, 0.46 * k].forEach((ox) => {
      const sr = H.addFastBox(g, 0.05, 0.05, railLen, stairX + ox, deckY * 0.5 + 0.42, deckD * 0.5 + 0.44 * k, EM.driftwood, false, false);
      sr.rotation.x = railAng;
    });

    // Coastal cabin body with horizontal timber siding accent bands
    const bodyW = deckW * 0.8;
    const bodyD = deckD * 0.56;
    const bodyZ = -deckD * 0.14;
    const bodyH = 2.05 * k;
    H.addFastBox(g, bodyW, bodyH, bodyD, 0, deckY + 0.16, bodyZ, MAT.cedar, true, true);
    // Horizontal siding accent bands on front and rear walls
    H.addSidingBands(g, bodyW - 0.06, 0, deckY + 0.42, 4, 0.42 * k, bodyZ - bodyD * 0.5, -1);
    [-1, 1].forEach((sx) => {
      H.addFastBox(g, 0.13, bodyH, bodyD + 0.08, sx * (bodyW * 0.5 - 0.02), deckY + 0.16, bodyZ, MAT.coping, false, false);
    });

    // Wide oceanfront sliding glass wall + side clerestory windows (correct outward dir)
    H.addRecessedWindow(g, bodyW * 0.82, bodyH * 0.76, 0, deckY + 0.3, bodyZ + bodyD * 0.5, 'z', 4, 1, true, 1);
    H.addRecessedWindow(g, bodyD * 0.64, bodyH * 0.6, bodyW * 0.5, deckY + 0.46, bodyZ, 'x', 2, 1, false, 1);
    H.addRecessedWindow(g, bodyD * 0.64, bodyH * 0.6, -bodyW * 0.5, deckY + 0.46, bodyZ, 'x', 2, 1, true, -1);
    H.addWallSconce(g, -bodyW * 0.46, deckY + 1.15, bodyZ + bodyD * 0.5, 'z', 1);
    H.addWallSconce(g, bodyW * 0.46, deckY + 1.15, bodyZ + bodyD * 0.5, 'z', 1);

    // Sloped coastal shed roof with overhanging fascia & steel stove flue
    const roofW = deckW * 0.96;
    const roofD = deckD * 0.92;
    H.addShed(g, roofW, 0.95 * k, roofD, 0, deckY + 0.16 + bodyH, bodyZ + 0.45 * k, EM.roofSlate, 0, true, true);
    H.addFastBox(g, roofW + 0.06, 0.07, 0.08, 0, deckY + 0.14 + bodyH, bodyZ + 0.45 * k + roofD * 0.5, EM.flashing, false, false);
    H.addFastBox(g, bodyW * 0.8, 0.035, 0.16, 0, deckY + 0.12 + bodyH, bodyZ + bodyD * 0.5 + 0.3, EM.sconceGlow, false, false);
    H.addCyl(g, 0.075, 0.85, bodyW * 0.32, deckY + 0.16 + bodyH + 0.55, bodyZ - bodyD * 0.22, MAT.darkSteel, false, false);

    H.addLoungerLite(g, 1.35 * k, deckY + 0.16, deckD * 0.28, -0.18);
    H.addLoungerLite(g, 0.72 * k, deckY + 0.16, deckD * 0.28, -0.12);
    H.addUmbrellaLite(g, 1.05 * k, deckY + 0.16, deckD * 0.2, 0.78 * k, MAT.fabric);
    H.addLoungerLite(g, -1.25 * k, deckY + 0.16, deckD * 0.26, 0.18);
  }

  // --- Commercial Landmark Skyscraper ("skyscraper") ---
  function buildSkyscraper(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.35);
    H.addFastBox(g, pw * 0.98, 0.2, pd * 0.98, 0, 0, 0, EM.plinthStone, false, true);
    const podW = pw * 0.9;
    const podD = pd * 0.88;
    const podH = 2.05 * k;
    H.addWaterTable(g, podW, podD, 0, 0.2, 0, 0.28);
    H.addFastBox(g, podW, podH, podD, 0, 0.2, 0, MAT.stone, true, true);
    H.addParapetCap(g, podW, podD, 0, 0.2 + podH, 0, 0.14);

    // Double-height glass arcade & cantilevered canopy
    H.addRecessedWindow(g, podW * 0.72, podH * 0.74, 0, 0.38, podD * 0.5, 'z', 6, 2, true, 1);
    H.addRecessedWindow(g, podD * 0.62, podH * 0.72, podW * 0.5, 0.38, 0, 'x', 4, 2, false, 1);
    H.addFastBox(g, podW * 0.56, 0.11, 1.05, 0, 1.55 * k, podD * 0.5 + 0.54, EM.flashing, true, false);
    [-1, 1].forEach((sx) => {
      H.addColumn(g, sx * podW * 0.24, 0.2, podD * 0.5 + 0.88, 1.35 * k, 0.08, MAT.champagne, MAT.darkSteel);
    });

    const y1 = 0.2 + podH + 0.18;
    H.addFastBox(g, podW * 0.88, 0.12, podD * 0.86, 0, y1, 0, MAT.roofGreen, false, true);
    H.addCableRailing(g, 0, y1 + 0.12, podD * 0.42, podW * 0.86, 0.32, 'z');
    H.addShrub(g, -podW * 0.34, y1 + 0.12, podD * 0.32, 0.32, MAT.oak, false);
    H.addShrub(g, podW * 0.34, y1 + 0.12, podD * 0.32, 0.28, MAT.pineMid, false);

    // Tier 1: Lower curtain-wall shaft with clearly offset spandrel panels & champagne fins
    const t1W = pw * 0.68;
    const t1D = pd * 0.66;
    const t1H = 5.4 * k;
    H.addFastBox(g, t1W, t1H, t1D, 0, y1 + 0.1, -0.1, MAT.glass, true, true);
    const floors1 = 6;
    for (let i = 1; i <= floors1; i++) {
      const fy = y1 + 0.1 + (t1H * i) / floors1;
      // Spandrel panel clears glass by +0.08 on every side
      H.addFastBox(g, t1W + 0.16, 0.18, t1D + 0.16, 0, fy - 0.09, -0.1, EM.spandrel, false, false);
      H.addFastBox(g, t1W + 0.22, 0.05, t1D + 0.22, 0, fy + 0.09, -0.1, MAT.coping, false, false);
    }
    for (let fi = -2; fi <= 2; fi++) {
      const fx = (fi / 2) * (t1W * 0.42);
      // Vertical champagne fins sit +0.13 clear of glass
      H.addFastBox(g, 0.075, t1H, 0.1, fx, y1 + 0.1, -0.1 + t1D * 0.5 + 0.13, MAT.champagne, false, false);
      H.addFastBox(g, 0.075, t1H, 0.1, fx, y1 + 0.1, -0.1 - t1D * 0.5 - 0.13, MAT.champagne, false, false);
    }

    // Tier 2: Tapered setback shaft
    const y2 = y1 + 0.1 + t1H;
    H.addFastBox(g, t1W * 0.94, 0.12, t1D * 0.94, 0, y2, -0.1, MAT.lawnBright, false, true);
    H.addShrub(g, -t1W * 0.38, y2 + 0.12, t1D * 0.34, 0.24, MAT.pineMid, false);
    H.addShrub(g, t1W * 0.38, y2 + 0.12, t1D * 0.34, 0.24, MAT.oak, false);

    const t2W = t1W * 0.78;
    const t2D = t1D * 0.78;
    const t2H = 3.8 * k;
    H.addFastBox(g, t2W, t2H, t2D, 0, y2 + 0.1, -0.1, MAT.glass, true, true);
    for (let i = 1; i <= 4; i++) {
      const fy = y2 + 0.1 + (t2H * i) / 4;
      H.addFastBox(g, t2W + 0.15, 0.16, t2D + 0.15, 0, fy - 0.08, -0.1, EM.spandrel, false, false);
      H.addFastBox(g, t2W + 0.2, 0.045, t2D + 0.2, 0, fy + 0.08, -0.1, MAT.coping, false, false);
    }
    for (let fi = -1; fi <= 1; fi++) {
      const fx = fi * (t2W * 0.34);
      H.addFastBox(g, 0.07, t2H, 0.09, fx, y2 + 0.1, -0.1 + t2D * 0.5 + 0.12, MAT.champagne, false, false);
      H.addFastBox(g, 0.07, t2H, 0.09, fx, y2 + 0.1, -0.1 - t2D * 0.5 - 0.12, MAT.champagne, false, false);
    }

    // Mechanical crown with parapet cap, warm band, vents & spire
    const y3 = y2 + 0.1 + t2H;
    const crownW = t2W * 0.76;
    const crownD = t2D * 0.76;
    H.addFastBox(g, crownW, 0.72 * k, crownD, 0, y3, -0.1, MAT.darkSteel, true, true);
    H.addFastBox(g, crownW + 0.12, 0.16 * k, crownD + 0.12, 0, y3 + 0.42 * k, -0.1, EM.sconceGlow, false, false);
    H.addParapetCap(g, crownW, crownD, 0, y3 + 0.72 * k, -0.1, 0.08);
    const spireBaseY = y3 + 0.72 * k + 0.12;
    H.addCone(g, 0.18, 2.35 * k, 0, spireBaseY, -0.1, MAT.champagne, false, false);
    H.addFastBox(g, 0.07, 0.07, 0.07, 0, spireBaseY + 2.3 * k, -0.1, EM.sconceGlow, false, false);
  }

  // --- Upgraded Cabin ("cabin") ---
  function buildCabin(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.15);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);
    H.addFastBox(g, pw * 0.92, 0.18, pd * 0.46, 0, 0.06, pd * 0.24, MAT.water, false, true);
    H.addFastBox(g, 1.6 * k, 0.1, 0.45 * k, 0, 0.1, pd * 0.06, MAT.coping, false, true);

    // Support piers with steel post bases
    [-2.05, -0.68, 0.68, 2.05].forEach((px) => {
      H.addFastBox(g, 0.24, 0.12, 0.24, px * k, 0, 0.28 * k, EM.plinthStone, false, true);
      H.addFastBox(g, 0.16, 0.46, 0.16, px * k, 0.1, 0.28 * k, MAT.darkSteel, false, true);
      H.addFastBox(g, 0.24, 0.12, 0.24, px * k, 0, 1.15 * k, EM.plinthStone, false, true);
      H.addFastBox(g, 0.16, 0.46, 0.16, px * k, 0.1, 1.15 * k, MAT.darkSteel, false, true);
    });
    H.addFastBox(g, pw * 0.9, 0.18, 1.7 * k, 0, 0.36, 0.55 * k, MAT.teak, true, true);
    H.addCableRailing(g, 0, 0.54, 1.36 * k, pw * 0.88, 0.46, 'z');
    H.addLoungerLite(g, -1.72 * k, 0.54, 0.84 * k, 0.2);
    H.addLoungerLite(g, -1.16 * k, 0.54, 0.84 * k, 0.12);
    H.addPatioSetLite(g, 1.3 * k, 0.54, 0.86 * k);
    H.addSteppingStones(g, -0.05, 0.14, -2.55 * k, 3, 0.52 * k, 0.55 * k, 0.32 * k);

    // Left cedar volume + siding bands + parapet flashing + green roof + chimney
    const lW = 2.45 * k;
    const lD = 2.2 * k;
    const lX = -1.35 * k;
    const lZ = -1.15 * k;
    H.addWaterTable(g, lW, lD, lX, 0.36, lZ, 0.22);
    H.addFastBox(g, lW, 1.75 * k, lD, lX, 0.46, lZ, MAT.cedar, true, true);
    H.addSidingBands(g, lW - 0.08, lX, 0.72, 3, 0.46 * k, lZ - lD * 0.5, -1);
    H.addParapetCap(g, lW + 0.12, lD + 0.12, lX, 0.46 + 1.75 * k, lZ, 0.18);
    H.addFastBox(g, 2.25 * k, 0.12, 2.0 * k, lX, 0.68 + 1.75 * k, lZ, MAT.roofGreen, false, true);
    H.addChimney(g, -2.05 * k, 0.8 + 1.75 * k, -1.55 * k, 0.36 * k, 0.72 * k, 0.36 * k, MAT.darkSteel);
    H.addRecessedWindow(g, 1.88 * k, 1.24 * k, lX, 0.74, lZ + lD * 0.5, 'z', 3, 1, false, 1);

    // Right taller cedar volume + skylight curb + warm soffit glow + sconce + louvers
    const rW = 2.55 * k;
    const rD = 2.35 * k;
    const rX = 1.32 * k;
    const rZ = -1.08 * k;
    H.addWaterTable(g, rW, rD, rX, 0.36, rZ, 0.22);
    H.addFastBox(g, rW, 2.52 * k, rD, rX, 0.46, rZ, MAT.cedar, true, true);
    H.addParapetCap(g, rW + 0.14, rD + 0.14, rX, 0.46 + 2.52 * k, rZ, 0.2);
    H.addFastBox(g, 2.35 * k, 0.12, 2.15 * k, rX, 0.7 + 2.52 * k, rZ, MAT.lawnBright, false, true);
    H.addSkylightCurb(g, 0.8 * k, 0.8 * k, rX - 0.35 * k, 0.8 + 2.52 * k, rZ - 0.25 * k);
    H.addFastBox(g, 2.3 * k, 0.035, 0.16, rX, 0.44 + 2.52 * k, rZ + rD * 0.5 + 0.16, EM.sconceGlow, false, false);
    H.addColumn(g, 2.56 * k, 0.54, rZ + rD * 0.5 + 0.14, 2.42 * k, 0.055, MAT.darkSteel, MAT.darkSteel);
    H.addRecessedWindow(g, 1.98 * k, 1.82 * k, rX, 0.74, rZ + rD * 0.5, 'z', 3, 2, true, 1);
    H.addWallSconce(g, rX - 1.12 * k, 1.15, rZ + rD * 0.5, 'z', 1);
    for (let lx = 0.3; lx <= 2.35; lx += 0.3) {
      H.addFastBox(g, 0.05, 0.88 * k, 0.11, lx * k, 2.08 * k, rZ + rD * 0.5 + 0.19, MAT.teak, false, false);
    }

    H.addHedgeRow(g, -2.5 * k, -2.25 * k, -1.1 * k, -2.25 * k, 0.14, 3, 0.28 * k, MAT.pineMid);
    H.addShrub(g, 2.48 * k, 0.14, -2.28 * k, 0.34 * k, MAT.oak, false);
  }

  // --- Upgraded Courtyard Residence ("courtyard") ---
  function buildCourtyard(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.15);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);
    H.addFastBox(g, pw * 0.86, 0.12, pd * 0.84, 0, 0.1, 0, MAT.teak, false, true);
    H.addFastBox(g, 1.6 * k, 0.04, 1.2 * k, 1.9 * k, 0.12, 2.35 * k, EM.driveway, false, true);
    H.addSteppingStones(g, -0.35 * k, 0.16, 1.85 * k, 3, 0.42 * k, 0.56 * k, 0.28 * k);

    H.addFastBox(g, 2.9 * k, 0.18, 1.46 * k, 0.65 * k, 0.1, 1.32 * k, MAT.coping, false, true);
    H.addFastBox(g, 2.6 * k, 0.19, 1.16 * k, 0.65 * k, 0.1, 1.32 * k, MAT.poolWater, false, true);
    H.addLoungerLite(g, 1.42 * k, 0.22, 0.22 * k, -0.3);
    H.addLoungerLite(g, 0.84 * k, 0.22, 0.22 * k, -0.3);
    H.addPatioSetLite(g, -0.05, 0.22, 0.06);

    // Main brick wing + water table + parapet cap + chimney
    const mW = 5.0 * k;
    const mD = 1.72 * k;
    const mZ = -1.52 * k;
    H.addWaterTable(g, mW, mD, 0, 0.1, mZ, 0.24);
    H.addFastBox(g, mW, 2.3 * k, mD, 0, 0.2, mZ, MAT.brick, true, true);
    H.addParapetCap(g, mW, mD, 0, 0.2 + 2.3 * k, mZ, 0.16);
    H.addFastBox(g, 4.68 * k, 0.12, 1.42 * k, 0, 0.4 + 2.3 * k, mZ, MAT.roofGreen, false, true);
    H.addChimney(g, 1.9 * k, 0.48 + 2.3 * k, -1.68 * k, 0.4 * k, 0.9 * k, 0.4 * k, MAT.brick);

    // Upper cantilevered timber loft + vent
    const uX = -1.18 * k;
    const uZ = -1.48 * k;
    H.addFastBox(g, 2.2 * k, 1.38 * k, 1.5 * k, uX, 0.4 + 2.3 * k, uZ, MAT.cedar, true, true);
    H.addParapetCap(g, 2.2 * k, 1.5 * k, uX, 0.4 + 3.68 * k, uZ, 0.12);
    H.addRecessedWindow(g, 1.66 * k, 0.92 * k, uX, 0.6 + 2.3 * k, uZ + 0.75 * k, 'z', 2, 1, true, 1);
    H.addRoofVent(g, -0.35 * k, 0.56 + 3.68 * k, -1.62 * k);

    // West brick wing + water table + parapet cap
    const wX = -1.7 * k;
    const wW = 1.65 * k;
    const wD = 3.0 * k;
    const wZ = 0.72 * k;
    H.addWaterTable(g, wW, wD, wX, 0.1, wZ, 0.24);
    H.addFastBox(g, wW, 1.9 * k, wD, wX, 0.2, wZ, MAT.brick, true, true);
    H.addParapetCap(g, wW, wD, wX, 0.2 + 1.9 * k, wZ, 0.14);

    // Stepped teak pergola & steel columns
    for (let pz = -0.32; pz <= 0.46; pz += 0.26) {
      H.addFastBox(g, 2.05 * k, 0.08, 0.075, -0.05, 1.94 * k, pz * k, MAT.teak, false, false);
    }
    H.addColumn(g, 0.94 * k, 0.22, -0.3 * k, 1.74 * k, 0.055, MAT.darkSteel, MAT.darkSteel);
    H.addColumn(g, 0.94 * k, 0.22, 0.44 * k, 1.74 * k, 0.055, MAT.darkSteel, MAT.darkSteel);

    // Recessed mullion glazing offset cleanly off brick faces
    H.addRecessedWindow(g, 3.65 * k, 1.46 * k, 0.28 * k, 0.48, mZ + mD * 0.5, 'z', 4, 1, false, 1);
    H.addRecessedWindow(g, 2.0 * k, 1.24 * k, wX + wW * 0.5, 0.46, wZ, 'x', 2, 1, true, 1);
    H.addWallSconce(g, 2.22 * k, 1.12, mZ + mD * 0.5, 'z', 1);

    H.addHedgeRow(g, 1.55 * k, -0.52 * k, 2.45 * k, -0.52 * k, 0.22, 3, 0.26 * k, MAT.oak);
    H.addShrub(g, -2.2 * k, 0.22, 2.3 * k, 0.34 * k, MAT.pineMid, false);
  }

  // --- Upgraded Curved Glass Pavilion ("pavilion") ---
  function buildPavilion(H, MAT, EM, addRoundedShell, g, pw, pd, s) {
    const k = Math.min(s, 1.15);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.roofGreen, false, true);
    H.addFastBox(g, pw * 0.56, 0.16, pd * 0.34, 0, 0.08, pd * 0.31, MAT.coping, false, true);
    H.addSteppingStones(g, 0, 0.14, pd * 0.44, 2, 0.32, 0.72 * k, 0.28 * k);

    const shell = (w, h, d, r, x, y, z, mat) => {
      if (typeof addRoundedShell === 'function') {
        addRoundedShell(g, w, h, d, r, x, y, z, mat);
      } else {
        H.addFastBox(g, w, h, d, x, y, z, mat, true, true);
      }
    };

    shell(2.45 * k, 2.15 * k, 4.1 * k, 0.62 * k, -1.26 * k, 0.14, -0.35 * k, MAT.whiteConcrete);
    shell(2.62 * k, 0.18, 4.28 * k, 0.66 * k, -1.26 * k, 0.14 + 2.15 * k, -0.35 * k, MAT.coping);
    shell(1.96 * k, 0.14, 3.55 * k, 0.5 * k, -1.26 * k, 0.32 + 2.15 * k, -0.35 * k, MAT.lawnBright);

    H.addSkylightCurb(g, 0.88 * k, 1.72 * k, -1.26 * k, 0.46 + 2.15 * k, -0.35 * k);
    H.addRoofVent(g, -1.85 * k, 0.46 + 2.15 * k, -1.45 * k);
    H.addRecessedWindow(g, 2.85 * k, 1.54 * k, -0.02 * k, 0.42, -0.35 * k, 'x', 4, 2, true, 1);

    shell(2.3 * k, 3.1 * k, 3.3 * k, 0.62 * k, 1.36 * k, 0.14, -0.68 * k, MAT.whiteConcrete);
    shell(2.46 * k, 0.18, 3.48 * k, 0.66 * k, 1.36 * k, 0.14 + 3.1 * k, -0.68 * k, MAT.coping);
    H.addRecessedWindow(g, 1.68 * k, 2.28 * k, 1.36 * k, 0.48, 0.98 * k, 'z', 3, 2, false, 1);

    // Vertical oak louvers clearly proud of shell glazing
    for (let lx = -0.78; lx <= 0.78; lx += 0.26) {
      H.addFastBox(g, 0.055, 2.32 * k, 0.14, 1.36 * k + lx * k, 0.48, 1.2 * k, MAT.cedar, false, false);
    }

    // Entry porch canopy, columns & warm sconce
    H.addFastBox(g, 1.68 * k, 0.1, 0.88 * k, 0, 1.85 * k, 1.38 * k, EM.flashing, true, false);
    H.addColumn(g, -0.72 * k, 0.24, 1.7 * k, 1.62 * k, 0.05, MAT.champagne, MAT.darkSteel);
    H.addColumn(g, 0.72 * k, 0.24, 1.7 * k, 1.62 * k, 0.05, MAT.champagne, MAT.darkSteel);
    H.addWallSconce(g, -0.85 * k, 1.05, 1.02 * k, 'z', 1);

    H.addHedgeRow(g, -2.5 * k, 1.85 * k, -1.65 * k, 1.85 * k, 0.14, 3, 0.26 * k, MAT.pineMid);
    H.addHedgeRow(g, 1.65 * k, 1.85 * k, 2.5 * k, 1.85 * k, 0.14, 3, 0.28 * k, MAT.oak);
  }

  // --- Upgraded Atrium Commons Tower ("tower") ---
  function buildTower(H, MAT, EM, g, pw, pd, s) {
    H.addWaterTable(g, pw * 0.96, pd * 0.92, 0, 0, 0, 0.28);
    H.addFastBox(g, pw * 0.96, 1.35, pd * 0.92, 0, 0, 0, MAT.stone, true, true);
    H.addParapetCap(g, pw * 0.96, pd * 0.92, 0, 1.35, 0, 0.12);
    H.addFastBox(g, pw * 0.88, 0.14, pd * 0.84, 0, 1.35, 0, MAT.roofGreen, false, true);

    H.addRecessedWindow(g, pw * 0.62, 1.02, 0, 0.22, pd * 0.46, 'z', 5, 1, true, 1);
    H.addFastBox(g, pw * 0.48, 0.1, 0.95, 0, 1.08, pd * 0.58, EM.flashing, true, false);
    H.addColumn(g, -pw * 0.21, 0.04, pd * 0.58 + 0.34, 1.05, 0.065, MAT.champagne, MAT.darkSteel);
    H.addColumn(g, pw * 0.21, 0.04, pd * 0.58 + 0.34, 1.05, 0.065, MAT.champagne, MAT.darkSteel);

    const tw = pw * 0.64;
    const td = pd * 0.64;
    H.addFastBox(g, tw, 6.6, td, 0, 1.35, -0.2, MAT.glass, true, true);

    // Offset spandrel slabs & balcony rails (zero coplanar overlap)
    for (let fy = 2.15; fy <= 7.8; fy += 1.1) {
      H.addFastBox(g, tw + 0.48, 0.18, td + 0.48, 0, fy, -0.2, MAT.coping, false, true);
      H.addFastBox(g, tw + 0.42, 0.28, 0.04, 0, fy + 0.18, -0.2 + td * 0.5 + 0.22, MAT.glassRail, false, false);
      H.addFastBox(g, 0.04, 0.28, td + 0.42, tw * 0.5 + 0.22, fy + 0.18, -0.2, MAT.glassRail, false, false);
    }
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
      H.addFastBox(g, 0.34, 6.75, 0.34, sx * tw * 0.5, 1.35, -0.2 + sz * td * 0.5, MAT.stone, true, true);
    });
    // Vertical champagne fins clearly +0.12 beyond glass
    for (let fx = -1.2; fx <= 1.2; fx += 0.8) {
      H.addFastBox(g, 0.075, 6.55, 0.1, fx * Math.min(s, 1.25), 1.4, -0.2 + td * 0.5 + 0.12, MAT.champagne, false, false);
    }

    // Setback penthouse + parapet cap + rooftop shrubs + mechanical crown
    const pW = tw * 0.7;
    const pD = td * 0.7;
    H.addFastBox(g, pW, 1.3, pD, 0, 7.95, -0.2, MAT.whiteConcrete, true, true);
    H.addParapetCap(g, pW, pD, 0, 9.25, -0.2, 0.12);
    H.addRecessedWindow(g, tw * 0.56, 0.9, 0, 8.12, -0.2 + pD * 0.5, 'z', 3, 1, true, 1);
    H.addFastBox(g, tw * 0.62, 0.12, td * 0.62, 0, 9.3, -0.2, MAT.roofGreen, false, true);
    H.addFastBox(g, tw * 0.34, 0.65, td * 0.34, -0.2, 9.42, -0.35, MAT.darkSteel, true, true);
    H.addRoofVent(g, 0.45, 9.42, -0.35);
    H.addCyl(g, 0.035, 1.4, 0.6, 9.42, -0.35, MAT.darkSteel, false, false);

    H.addShrub(g, -tw * 0.58, 1.49, td * 0.42, 0.34, MAT.oak, false);
    H.addShrub(g, tw * 0.58, 1.49, td * 0.42, 0.32, MAT.pineMid, false);
  }

  // --- Upgraded Terraced Stone Villa ("modern") ---
  function buildModernVilla(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.15);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);
    H.addFastBox(g, 1.55 * k, 0.04, 1.15 * k, 1.95 * k, 0.12, -pd * 0.38, EM.driveway, false, true);
    H.addSteppingStones(g, -0.2, 0.16, 0.95 * k, 3, 0.44 * k, 0.64 * k, 0.28 * k);

    H.addFastBox(g, pw * 0.9, 0.2, pd * 0.27, 0, 0.08, pd * 0.33, MAT.coping, false, true);
    H.addFastBox(g, pw * 0.84, 0.21, pd * 0.22, 0, 0.08, pd * 0.34, MAT.poolWater, false, true);
    H.addLoungerLite(g, 1.48 * k, 0.16, 1.55 * k, 0);
    H.addLoungerLite(g, 0.92 * k, 0.16, 1.55 * k, 0);
    H.addUmbrellaLite(g, 1.2 * k, 0.16, 1.15 * k, 0.68 * k, MAT.fabric);

    // Lower terraced stone volume + water table + parapet cap + green roof
    const bW = 5.0 * k;
    const bD = 3.65 * k;
    const bZ = -1.58 * k;
    H.addWaterTable(g, bW, bD, 0, 0.08, bZ, 0.24);
    H.addFastBox(g, bW, 2.25 * k, bD, 0, 0.14, bZ, MAT.stone, true, true);
    H.addParapetCap(g, bW, bD, 0, 0.14 + 2.25 * k, bZ, 0.14);
    H.addFastBox(g, 4.65 * k, 0.12, 3.25 * k, 0, 0.3 + 2.25 * k, bZ, MAT.roofGreen, false, true);

    // Upper offset white concrete pavilion + parapet cap + skylight curb + vent + chimney
    const uX = -0.68 * k;
    const uW = 3.25 * k;
    const uD = 2.8 * k;
    const uZ = -1.85 * k;
    H.addFastBox(g, uW, 1.72 * k, uD, uX, 0.3 + 2.25 * k, uZ, MAT.whiteConcrete, true, true);
    H.addParapetCap(g, uW, uD, uX, 0.3 + 3.97 * k, uZ, 0.15);
    H.addFastBox(g, 2.95 * k, 0.12, 2.5 * k, uX, 0.48 + 3.97 * k, uZ, MAT.lawnBright, false, true);
    H.addSkylightCurb(g, 0.9 * k, 0.72 * k, uX - 0.3 * k, 0.58 + 3.97 * k, uZ - 0.2 * k);
    H.addRoofVent(g, -1.75 * k, 0.58 + 3.97 * k, -2.5 * k);
    H.addChimney(g, 0.52 * k, 0.48 + 3.97 * k, -2.25 * k, 0.34 * k, 0.58 * k, 0.34 * k, MAT.stone);

    // Forward guest suite wing + water table + porch column
    const gX = -1.25 * k;
    const gW = 2.35 * k;
    const gD = 2.1 * k;
    const gZ = 1.02 * k;
    H.addWaterTable(g, gW, gD, gX, 0.08, gZ, 0.22);
    H.addFastBox(g, gW, 1.52 * k, gD, gX, 0.14, gZ, MAT.stone, true, true);
    H.addParapetCap(g, gW, gD, gX, 0.14 + 1.52 * k, gZ, 0.12);
    H.addColumn(g, 0.1 * k, 0.16, 1.75 * k, 2.22 * k, 0.06, MAT.darkSteel, MAT.darkSteel);

    H.addCableRailing(g, 0, 0.3 + 2.25 * k, 0.12 * k, 4.75 * k, 0.4, 'z');

    // Vertical cedar privacy screen
    for (let sz = 0.0; sz <= 1.9; sz += 0.26) {
      H.addFastBox(g, 0.075, 1.82 * k, 0.13, 0.9 * k, 0.16, sz * k, MAT.cedar, false, false);
    }

    // Recessed windows cleanly offset outward from exact parent wall faces
    H.addRecessedWindow(g, 3.0 * k, 1.4 * k, 0.38 * k, 0.46, bZ + bD * 0.5, 'z', 4, 1, false, 1);
    H.addRecessedWindow(g, 2.25 * k, 1.12 * k, uX, 0.58 + 2.25 * k, uZ + uD * 0.5, 'z', 3, 1, true, 1);
    H.addWallSconce(g, -0.02 * k, 1.12, gZ + gD * 0.5, 'z', 1);

    H.addHedgeRow(g, 1.75 * k, 0.45 * k, 2.55 * k, 0.45 * k, 0.16, 3, 0.28 * k, MAT.oak);
    H.addShrub(g, -2.25 * k, 0.16, 2.55 * k, 0.34 * k, MAT.pineMid, false);
  }

  // --- University Campus ("university") ---
  function buildUniversity(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.32);
    H.addFastBox(g, pw, 0.16, pd, 0, 0, 0, MAT.stone, false, true);
    H.addFastBox(g, pw * 0.72, 0.08, pd * 0.46, 0, 0.12, pd * 0.16, EM.plinthStone, false, true);

    // Grand central courtyard planters
    [-pw * 0.28, pw * 0.28].forEach((px) => {
      H.addFastBox(g, 1.4 * k, 0.26, 0.85 * k, px, 0.16, pd * 0.28, MAT.coping, false, true);
      H.addFastBox(g, 1.2 * k, 0.12, 0.65 * k, px, 0.42, pd * 0.28, MAT.lawnBright, false, true);
      H.addShrub(g, px, 0.54, pd * 0.28, 0.28 * k, MAT.oak, false);
    });

    // Twin brick & limestone academic wings
    const wingW = pw * 0.3;
    const wingD = pd * 0.48;
    const wingH = 2.65 * k;
    const wingZ = -pd * 0.16;
    [-1, 1].forEach((sx) => {
      const wx = sx * pw * 0.29;
      H.addWaterTable(g, wingW, wingD, wx, 0.14, wingZ, 0.32);
      H.addFastBox(g, wingW, wingH, wingD, wx, 0.34, wingZ, MAT.brick, true, true);
      H.addParapetCap(g, wingW, wingD, wx, 0.34 + wingH, wingZ, 0.14);
      H.addGable(g, wingW + 0.3, 0.95 * k, wingD + 0.3, wx, 0.48 + wingH, wingZ, EM.roofSlate, 0, true, true);
      H.addRecessedWindow(g, wingW * 0.72, 1.35 * k, wx, 0.88, wingZ + wingD * 0.5, 'z', 3, 2, sx > 0, 1);
      H.addRecessedWindow(g, wingD * 0.62, 1.2 * k, wx + sx * wingW * 0.5, 0.9, wingZ, 'x', 2, 2, false, sx);
    });

    // Central limestone colonnade & grand entry steps
    const midW = pw * 0.34;
    const midD = pd * 0.36;
    H.addFastBox(g, midW, 2.2 * k, midD, 0, 0.34, wingZ, MAT.whiteConcrete, true, true);
    H.addFastBox(g, midW + 0.2, 0.26, midD + 0.26, 0, 0.34 + 2.2 * k, wingZ + 0.08, MAT.coping, true, true);
    for (let i = -2; i <= 2; i++) {
      H.addColumn(g, i * (midW * 0.19), 0.34, wingZ + midD * 0.5 + 0.18, 2.18 * k, 0.08, MAT.coping, MAT.coping);
    }
    H.addSteps(g, 0, 0.14, wingZ + midD * 0.5 + 0.66, midW * 0.9, 3, 0.1, 0.22, 1, MAT.coping);

    // Tall brick & limestone clock/bell tower rising behind colonnade
    const tw = 1.48 * k;
    const tz = wingZ - 0.18 * k;
    const tH = 6.2 * k;
    H.addFastBox(g, tw, tH, tw, 0, 0.34, tz, MAT.brick, true, true);
    H.addParapetCap(g, tw, tw, 0, 0.34 + tH, tz, 0.18);
    // Clock dial faces offset cleanly outward
    [1, -1].forEach((dir) => {
      H.addFastBox(g, tw * 0.42, tw * 0.42, 0.04, 0, 0.34 + tH - 1.15 * k, tz + dir * (tw * 0.5 + 0.05), MAT.coping, false, false);
      H.addFastBox(g, tw * 0.3, tw * 0.3, 0.03, 0, 0.34 + tH - 1.09 * k, tz + dir * (tw * 0.5 + 0.085), EM.sconceGlow, false, false);
    });
    // Belfry lantern & copper-toned pyramidal spire
    const bY = 0.52 + tH;
    H.addFastBox(g, tw * 0.72, 0.92 * k, tw * 0.72, 0, bY, tz, MAT.coping, false, true);
    H.addCone(g, tw * 0.54, 1.85 * k, 0, bY + 0.92 * k, tz, EM.roofSlate, false, false);
  }

  // --- Civic Library ("library") ---
  function buildLibrary(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.3);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);
    // Travertine elevated plinth & broad entry steps
    const plW = pw * 0.88;
    const plD = pd * 0.78;
    H.addFastBox(g, plW, 0.44, plD, 0, 0.14, -pd * 0.04, MAT.coping, true, true);
    H.addSteps(g, 0, 0.14, plD * 0.5 + 0.36 - pd * 0.04, plW * 0.58, 3, 0.12, 0.22, 1, MAT.coping);

    // Double-height glazed reading hall core
    const hallW = plW * 0.82;
    const hallD = plD * 0.7;
    const hallH = 3.25 * k;
    const hallZ = -pd * 0.08;
    H.addFastBox(g, hallW, hallH, hallD, 0, 0.58, hallZ, MAT.whiteConcrete, true, true);
    H.addRecessedWindow(g, hallW * 0.82, hallH * 0.76, 0, 0.78, hallZ + hallD * 0.5, 'z', 5, 2, true, 1);
    H.addRecessedWindow(g, hallD * 0.68, hallH * 0.72, hallW * 0.5, 0.78, hallZ, 'x', 3, 2, false, 1);
    H.addRecessedWindow(g, hallD * 0.68, hallH * 0.72, -hallW * 0.5, 0.78, hallZ, 'x', 3, 2, false, -1);

    // Monumental front colonnade & overhanging cornice roof
    const colZ = hallZ + hallD * 0.5 + 0.46;
    for (let i = -3; i <= 3; i++) {
      H.addColumn(g, i * (plW * 0.115), 0.58, colZ, hallH - 0.04, 0.09, MAT.coping, MAT.coping);
    }
    H.addParapetCap(g, plW * 0.96, plD * 0.9, 0, 0.58 + hallH, hallZ + 0.16, 0.24);

    // Skylight clerestory lantern on roof
    H.addFastBox(g, hallW * 0.6, 0.56 * k, hallD * 0.38, 0, 0.84 + hallH, hallZ, MAT.glass, false, false);
    H.addParapetCap(g, hallW * 0.62, hallD * 0.4, 0, 0.84 + hallH + 0.56 * k, hallZ, 0.1);
    H.addRoofVent(g, -hallW * 0.34, 0.86 + hallH, hallZ - hallD * 0.24);

    // Entry plaza stone benches
    [-plW * 0.34, plW * 0.34].forEach((bx) => {
      H.addFastBox(g, 1.05 * k, 0.28, 0.36, bx, 0.14, pd * 0.4, MAT.teak, false, true);
      H.addFastBox(g, 0.12, 0.26, 0.32, bx - 0.36 * k, 0.14, pd * 0.4, MAT.darkSteel, false, false);
      H.addFastBox(g, 0.12, 0.26, 0.32, bx + 0.36 * k, 0.14, pd * 0.4, MAT.darkSteel, false, false);
    });
    H.addHedgeRow(g, -pw * 0.44, pd * 0.38, -pw * 0.28, pd * 0.38, 0.14, 2, 0.26 * k, MAT.pineMid);
    H.addHedgeRow(g, pw * 0.28, pd * 0.38, pw * 0.44, pd * 0.38, 0.14, 2, 0.26 * k, MAT.pineMid);
  }

  // --- Modern Art & Architecture Museum ("museum") ---
  function buildMuseum(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.3);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);
    H.addSteppingStones(g, 0, 0.14, pd * 0.24, 3, 0.48, 1.15 * k, 0.34);

    // Glass atrium core
    const aW = pw * 0.36;
    const aD = pd * 0.44;
    const aH = 3.8 * k;
    H.addFastBox(g, aW, aH, aD, 0, 0.14, -pd * 0.12, MAT.glass, true, true);
    H.addParapetCap(g, aW + 0.2, aD + 0.2, 0, 0.14 + aH, -pd * 0.12, 0.16);
    H.addRecessedWindow(g, aW * 0.78, aH * 0.82, 0, 0.28, -pd * 0.12 + aD * 0.5, 'z', 3, 2, true, 1);

    // Cantilevered lower gallery wing (west)
    const wW = pw * 0.42;
    const wD = pd * 0.5;
    H.addWaterTable(g, wW * 0.82, wD * 0.86, -pw * 0.24, 0.14, -pd * 0.16, 0.3);
    H.addFastBox(g, wW, 2.2 * k, wD, -pw * 0.26, 0.44, -pd * 0.1, MAT.whiteConcrete, true, true);
    H.addParapetCap(g, wW, wD, -pw * 0.26, 0.44 + 2.2 * k, -pd * 0.1, 0.14);

    // Upper cantilevered gallery wing (east) with sawtooth north-light skylight roof
    const eW = pw * 0.44;
    const eD = pd * 0.52;
    H.addFastBox(g, eW * 0.74, 1.55 * k, eD * 0.74, pw * 0.24, 0.14, -pd * 0.16, EM.plinthStone, true, true);
    H.addFastBox(g, eW, 2.1 * k, eD, pw * 0.22, 0.14 + 1.55 * k, -pd * 0.06, MAT.whiteConcrete, true, true);
    H.addParapetCap(g, eW, eD, pw * 0.22, 0.14 + 3.65 * k, -pd * 0.06, 0.12);
    // 3 sawtooth skylight sheds (reusing G.shedGeo)
    for (let i = -1; i <= 1; i++) {
      H.addShed(g, eW * 0.28, 0.78 * k, eD * 0.86, pw * 0.22 + i * eW * 0.3, 0.28 + 3.65 * k, -pd * 0.06, EM.roofSlate, Math.PI * 0.5, false, true);
    }

    // Outdoor sculpture plinth & modernist bronze form
    const sx = -pw * 0.26;
    const sz = pd * 0.3;
    H.addFastBox(g, 1.25 * k, 0.32, 1.25 * k, sx, 0.14, sz, MAT.coping, false, true);
    H.addFastBox(g, 0.36 * k, 1.08 * k, 0.16 * k, sx - 0.12 * k, 0.46, sz, MAT.champagne, false, false).rotation.z = -0.18;
    H.addFastBox(g, 0.22 * k, 0.82 * k, 0.22 * k, sx + 0.18 * k, 0.46, sz, MAT.darkSteel, false, false).rotation.z = 0.24;

    H.addHedgeRow(g, pw * 0.12, pd * 0.34, pw * 0.42, pd * 0.34, 0.14, 4, 0.25 * k, MAT.pineMid);
  }

  // --- Beverly Hills Estate ("beverly") ---
  function buildBeverlyEstate(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.25);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.lawnBright, false, true);

    // Low travertine perimeter privacy wall along rear & side edges
    H.addFastBox(g, pw * 0.96, 0.58, 0.22, 0, 0.14, -pd * 0.47, MAT.stone, false, true);
    H.addFastBox(g, 0.22, 0.58, pd * 0.72, -pw * 0.47, 0.14, -pd * 0.12, MAT.stone, false, true);
    H.addFastBox(g, 0.22, 0.58, pd * 0.72, pw * 0.47, 0.14, -pd * 0.12, MAT.stone, false, true);

    // Gated motor court driveway apron, stone entry piers & warm bollards
    H.addFastBox(g, pw * 0.44, 0.05, pd * 0.34, -pw * 0.22, 0.12, pd * 0.31, EM.driveway, false, true);
    [-pw * 0.42, -pw * 0.04].forEach((px) => {
      H.addFastBox(g, 0.38, 1.08, 0.38, px, 0.14, pd * 0.46, MAT.coping, false, true);
      H.addFastBox(g, 0.46, 0.09, 0.46, px, 1.22, pd * 0.46, EM.flashing, false, false);
      H.addWallSconce(g, px, 0.74, pd * 0.46 + 0.18, 'z', 1);
    });
    H.addFastBox(g, pw * 0.34, 0.64, 0.05, -pw * 0.23, 0.22, pd * 0.46, MAT.darkSteel, false, false);
    H.addSteppingStones(g, 0.02 * k, 0.15, pd * 0.38, 3, 0.44 * k, 0.52 * k, 0.3 * k);

    // Lap pool with travertine coping, loungers, side table & umbrella
    const poolX = pw * 0.2;
    const poolZ = pd * 0.26;
    H.addFastBox(g, pw * 0.44, 0.12, pd * 0.34, poolX, 0.1, poolZ, MAT.stone, false, true);
    H.addFastBox(g, pw * 0.4, 0.18, pd * 0.26, poolX, 0.12, poolZ, MAT.coping, false, true);
    H.addFastBox(g, pw * 0.35, 0.19, pd * 0.2, poolX, 0.12, poolZ, MAT.poolWater, false, true);
    H.addLoungerLite(g, poolX - 0.62 * k, 0.2, poolZ - pd * 0.17, 0);
    H.addLoungerLite(g, poolX + 0.22 * k, 0.2, poolZ - pd * 0.17, 0);
    H.addUmbrellaLite(g, poolX - 0.2 * k, 0.2, poolZ - pd * 0.19, 0.68 * k, MAT.fabric);

    // Lower stucco & cedar living pavilion + recessed entry canopy + garage wing
    const mW = pw * 0.84;
    const mD = pd * 0.42;
    const mZ = -pd * 0.18;
    H.addWaterTable(g, mW, mD, 0, 0.12, mZ, 0.26);
    H.addFastBox(g, mW, 2.28 * k, mD, 0, 0.22, mZ, EM.stuccoWarm, true, true);
    H.addParapetCap(g, mW, mD, 0, 0.22 + 2.28 * k, mZ, 0.16);
    H.addRecessedWindow(g, mW * 0.56, 1.62 * k, 0.42 * k, 0.44, mZ + mD * 0.5, 'z', 4, 1, true, 1);
    H.addRecessedWindow(g, mD * 0.58, 1.32 * k, mW * 0.5, 0.52, mZ, 'x', 2, 1, false, 1);

    // Architectural wood-slat double garage door on west bay
    H.addFastBox(g, mW * 0.24, 1.48 * k, 0.05, -mW * 0.34, 0.22, mZ + mD * 0.5 + 0.04, MAT.darkSteel, false, false);
    H.addFastBox(g, mW * 0.22, 1.4 * k, 0.05, -mW * 0.34, 0.22, mZ + mD * 0.5 + 0.09, MAT.teak, false, true);
    for (let gr = 1; gr <= 3; gr++) {
      H.addFastBox(g, mW * 0.21, 0.025, 0.025, -mW * 0.34, 0.22 + gr * 0.34 * k, mZ + mD * 0.5 + 0.12, MAT.darkSteel, false, false);
    }

    // Entry canopy supported by slim champagne columns
    H.addFastBox(g, 1.55 * k, 0.1, 0.9 * k, 0.15 * k, 1.88 * k, mZ + mD * 0.5 + 0.42, EM.flashing, true, false);
    H.addColumn(g, -0.48 * k, 0.22, mZ + mD * 0.5 + 0.78, 1.66 * k, 0.055, MAT.champagne, MAT.darkSteel);
    H.addColumn(g, 0.78 * k, 0.22, mZ + mD * 0.5 + 0.78, 1.66 * k, 0.055, MAT.champagne, MAT.darkSteel);

    // Upper cantilevered cedar & stucco wing + skylight + rooftop pergola
    const uW = mW * 0.62;
    const uD = mD * 0.94;
    const uX = -pw * 0.12;
    const uTop = 0.38 + 4.12 * k;
    H.addFastBox(g, uW, 1.84 * k, uD, uX, 0.38 + 2.28 * k, mZ - 0.18, MAT.cedar, true, true);
    H.addParapetCap(g, uW, uD, uX, uTop, mZ - 0.18, 0.14);
    H.addRecessedWindow(g, uW * 0.76, 1.18 * k, uX, 0.68 + 2.28 * k, mZ - 0.18 + uD * 0.5, 'z', 4, 1, false, 1);
    H.addCableRailing(g, mW * 0.22, 0.38 + 2.28 * k, mZ + mD * 0.44, mW * 0.46, 0.38, 'z');
    // Skylight clerestory box on upper roof
    H.addFastBox(g, uW * 0.36, 0.22, uD * 0.34, uX + 0.2, uTop + 0.08, mZ - 0.25, MAT.darkSteel, false, true);
    H.addFastBox(g, uW * 0.32, 0.06, uD * 0.3, uX + 0.2, uTop + 0.28, mZ - 0.25, MAT.glass, false, false);
    // Timber pergola slats over upper east terrace
    const pgX = mW * 0.26;
    const pgBase = 0.38 + 2.28 * k;
    H.addFastBox(g, 0.08, 1.15 * k, 0.08, pgX - 0.95 * k, pgBase, mZ + 0.55 * k, MAT.darkSteel, false, false);
    H.addFastBox(g, 0.08, 1.15 * k, 0.08, pgX + 0.95 * k, pgBase, mZ + 0.55 * k, MAT.darkSteel, false, false);
    for (let sx = -0.9; sx <= 0.92; sx += 0.36) {
      H.addFastBox(g, 0.08, 0.08, 1.55 * k, pgX + sx * k, pgBase + 1.15 * k, mZ - 0.1 * k, MAT.teak, false, false);
    }

    // Multi-tier Italian cypress accents & trimmed hedges
    [-pw * 0.42, -pw * 0.36, pw * 0.42, pw * 0.36].forEach((cx, idx) => {
      const hScale = idx % 2 === 0 ? 1.0 : 0.82;
      H.addCyl(g, 0.075, 0.55, cx, 0.14, -pd * 0.33, MAT.trunk, false, false);
      H.addCone(g, 0.28 * k * hScale, 2.0 * k * hScale, cx, 0.48, -pd * 0.33, MAT.pineDark, false, true);
      H.addCone(g, 0.22 * k * hScale, 1.9 * k * hScale, cx, 1.45 * k * hScale, -pd * 0.33, MAT.pineMid, false, true);
    });
    H.addHedgeRow(g, pw * 0.06, pd * 0.44, pw * 0.44, pd * 0.44, 0.14, 4, 0.26 * k, MAT.pineMid);
  }

  // --- Malibu Coastal Stilted House ("malibu") ---
  function buildMalibuHouse(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.2);
    H.addFastBox(g, pw, 0.12, pd, 0, 0, 0, EM.sand, false, true);
    H.addShrub(g, -pw * 0.32, 0.1, pd * 0.32, 0.28 * k, EM.duneGrass, false);
    H.addShrub(g, pw * 0.3, 0.1, -pd * 0.32, 0.26 * k, EM.duneGrass, false);

    // Tall weathered timber pilings with stone footing collars & cross-bracing
    const deckY = 1.62 * k;
    const deckW = pw * 0.88;
    const deckD = pd * 0.82;
    [-deckW * 0.4, -deckW * 0.13, deckW * 0.13, deckW * 0.4].forEach((px) => {
      [-deckD * 0.38, 0, deckD * 0.38].forEach((pz) => {
        H.addFastBox(g, 0.28 * k, 0.14, 0.28 * k, px, 0.06, pz, EM.plinthStone, false, true);
        H.addCyl(g, 0.11 * k, deckY, px, 0.14, pz, EM.driftwood, true, true);
      });
    });
    // Horizontal tie-beams bracing front and side pilings
    H.addFastBox(g, deckW * 0.82, 0.08, 0.08, 0, deckY * 0.48, deckD * 0.38, EM.driftwood, false, false);
    H.addFastBox(g, deckW * 0.82, 0.08, 0.08, 0, deckY * 0.48, -deckD * 0.38, EM.driftwood, false, false);
    H.addFastBox(g, 0.08, 0.08, deckD * 0.78, -deckW * 0.4, deckY * 0.56, 0, EM.driftwood, false, false);
    H.addFastBox(g, 0.08, 0.08, deckD * 0.78, deckW * 0.4, deckY * 0.56, 0, EM.driftwood, false, false);

    // Teak deck with edge flashing & glass/cable rail
    H.addFastBox(g, deckW, 0.16, deckD, 0, deckY, 0, MAT.teak, true, true);
    H.addFastBox(g, deckW + 0.08, 0.04, deckD + 0.08, 0, deckY + 0.13, 0, EM.flashing, false, false);
    H.addCableRailing(g, 0, deckY + 0.16, deckD * 0.5 - 0.05, deckW - 0.06, 0.5, 'z');
    H.addCableRailing(g, -deckW * 0.5 + 0.05, deckY + 0.16, 0, deckD - 0.06, 0.5, 'x');
    H.addCableRailing(g, deckW * 0.5 - 0.05, deckY + 0.16, 0, deckD - 0.06, 0.5, 'x');

    // Wooden stairs to sand with flanking stringers
    const stairX = -deckW * 0.26;
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      H.addFastBox(g, 0.9 * k, 0.06, 0.22 * k, stairX, 0.16 + t * (deckY - 0.16), deckD * 0.5 + 0.84 * k * (1 - t), MAT.cedar, false, true);
    }
    [-0.46 * k, 0.46 * k].forEach((ox) => {
      const rail = H.addFastBox(g, 0.06, 0.06, Math.hypot(deckY, 0.92 * k), stairX + ox, deckY * 0.5 + 0.42, deckD * 0.5 + 0.42 * k, MAT.darkSteel, false, false);
      rail.rotation.x = Math.atan2(deckY - 0.16, 0.84 * k);
    });

    // Main coastal house mass with glass ocean sliders & warm cedar soffits
    const bW = deckW * 0.82;
    const bD = deckD * 0.54;
    const bZ = -deckD * 0.14;
    const bH = 2.1 * k;
    H.addFastBox(g, bW, bH, bD, 0, deckY + 0.16, bZ, EM.stuccoWarm, true, true);
    H.addSidingBands(g, bW - 0.08, 0, deckY + 0.45, 4, 0.4 * k, bZ - bD * 0.5, -1);
    H.addRecessedWindow(g, bW * 0.86, bH * 0.78, 0, deckY + 0.3, bZ + bD * 0.5, 'z', 4, 1, true, 1);
    H.addRecessedWindow(g, bD * 0.62, bH * 0.62, bW * 0.5, deckY + 0.48, bZ, 'x', 2, 1, false, 1);
    H.addRecessedWindow(g, bD * 0.62, bH * 0.62, -bW * 0.5, deckY + 0.48, bZ, 'x', 2, 1, true, -1);

    // Side privacy timber louver screen
    for (let i = 0; i < 4; i++) {
      H.addFastBox(g, 0.05, bH * 0.86, 0.1, bW * 0.5 + 0.16, deckY + 0.24, bZ + bD * 0.15 + i * 0.24 * k, MAT.cedar, false, false);
    }

    // Flat overhanging cedar-soffit roof + rooftop clerestory & low solar panels
    const roofY = deckY + 0.16 + bH;
    H.addFastBox(g, deckW * 0.94, 0.18, deckD * 0.82, 0, roofY, bZ + 0.36 * k, MAT.cedar, true, true);
    H.addParapetCap(g, deckW * 0.94, deckD * 0.82, 0, roofY + 0.18, bZ + 0.36 * k, 0.08);
    H.addFastBox(g, bW * 0.8, 0.035, 0.18, 0, roofY - 0.02, bZ + bD * 0.5 + 0.28, EM.sconceGlow, false, false);
    // Clerestory daylight band
    H.addFastBox(g, bW * 0.56, 0.48 * k, bD * 0.48, -0.25 * k, roofY + 0.2, bZ - 0.12 * k, MAT.whiteConcrete, true, true);
    H.addRecessedWindow(g, bW * 0.48, 0.26 * k, -0.25 * k, roofY + 0.3, bZ - 0.12 * k + bD * 0.24, 'z', 3, 1, false, 1);
    // Angled solar panel rack on east half of roof
    for (let sp = 0; sp < 2; sp++) {
      const p = H.addFastBox(g, 0.85 * k, 0.04, 0.52 * k, bW * 0.25 + sp * 0.96 * k, roofY + 0.3, bZ - 0.2 * k, MAT.darkSteel, false, false);
      p.rotation.x = 0.22;
      const cell = H.addFastBox(g, 0.78 * k, 0.02, 0.46 * k, bW * 0.25 + sp * 0.96 * k, roofY + 0.33, bZ - 0.2 * k, MAT.glass, false, false);
      cell.rotation.x = 0.22;
    }

    // Outdoor shower post on sand beside stairs
    H.addCyl(g, 0.04, 1.35 * k, stairX - 0.72 * k, 0.1, deckD * 0.44, MAT.darkSteel, false, false);
    H.addFastBox(g, 0.14, 0.04, 0.22, stairX - 0.65 * k, 1.42 * k, deckD * 0.44, MAT.champagne, false, false);

    // Deck loungers & sun umbrella
    H.addLoungerLite(g, 1.15 * k, deckY + 0.16, deckD * 0.28, -0.15);
    H.addLoungerLite(g, 0.52 * k, deckY + 0.16, deckD * 0.28, -0.1);
    H.addUmbrellaLite(g, 0.85 * k, deckY + 0.16, deckD * 0.2, 0.72 * k, MAT.fabric);
  }

  // --- Suburban Family Home ("suburban") ---
  function buildSuburbanHome(H, MAT, EM, g, pw, pd, s, plot) {
    const k = Math.min(s, 1.18);
    // Deterministic wall & roof variation per plot id so neighbors feel distinct
    const pid = (plot && plot.id) ? String(plot.id) : 'S';
    let hash = 0;
    for (let i = 0; i < pid.length; i++) hash = (hash * 31 + pid.charCodeAt(i)) | 0;
    const variant = Math.abs(hash) % 3;
    const wallMat = variant === 0 ? EM.stuccoWarm : variant === 1 ? MAT.whiteConcrete : MAT.stone;
    const roofMat = variant === 2 ? MAT.darkSteel : EM.roofSlate;

    H.addFastBox(g, pw, 0.12, pd, 0, 0, 0, MAT.lawnBright, false, true);

    // Stone driveway, mailbox post & front walk
    const garX = 1.62 * k;
    H.addFastBox(g, 1.85 * k, 0.05, pd * 0.4, garX, 0.1, pd * 0.3, EM.driveway, false, true);
    H.addSteppingStones(g, -0.78 * k, 0.11, 1.15 * k, 4, 0.42 * k, 0.64 * k, 0.28 * k);
    H.addCyl(g, 0.035, 0.68 * k, garX - 1.1 * k, 0.1, pd * 0.42, MAT.darkSteel, false, false);
    H.addFastBox(g, 0.18, 0.14, 0.28, garX - 1.1 * k, 0.74 * k, pd * 0.42, MAT.cedar, false, false);

    // Main two-story clapboard/stucco house
    const mW = 3.1 * k;
    const mD = 2.6 * k;
    const mX = -0.82 * k;
    const mZ = -0.55 * k;
    const frontFace = mZ + mD * 0.5;
    H.addWaterTable(g, mW, mD, mX, 0.1, mZ, 0.26);
    H.addFastBox(g, mW, 2.02, mD, mX, 0.36, mZ, wallMat, true, true);
    H.addSidingBands(g, mW - 0.1, mX, 0.55, 5, 0.34, frontFace, 1);

    // Gabled slate roof + shed dormer window + capped brick chimney
    H.addGable(g, mW + 0.5 * k, 1.52 * k, mD + 0.56 * k, mX, 2.38, mZ, roofMat, 0, true, true);
    H.addFastBox(g, 1.05 * k, 0.62 * k, 0.85 * k, mX + 0.35 * k, 2.52, mZ + 0.68 * k, wallMat, true, true);
    H.addShed(g, 1.18 * k, 0.22 * k, 0.96 * k, mX + 0.35 * k, 3.12, mZ + 0.68 * k, roofMat, 0, true, true);
    H.addRecessedWindow(g, 0.68 * k, 0.4 * k, mX + 0.35 * k, 2.62, mZ + 1.1 * k, 'z', 2, 1, true, 1);
    H.addChimney(g, mX - 0.9 * k, 2.48, mZ - 0.4 * k, 0.44 * k, 1.72 * k, 0.44 * k, MAT.brick);
    H.addFastBox(g, 0.56 * k, 0.08, 0.56 * k, mX - 0.9 * k, 4.18, mZ - 0.4 * k, MAT.coping, false, false);

    // Front porch with columns, steps, recessed front door & sconce
    const pD = 0.96 * k;
    const pZ = frontFace + pD * 0.5;
    H.addFastBox(g, mW, 0.26, pD, mX, 0.1, pZ, MAT.teak, true, true);
    H.addShed(g, mW + 0.28 * k, 0.4 * k, pD + 0.22 * k, mX, 1.56 * k, pZ + 0.04, roofMat, 0, true, true);
    [-1.2, -0.4, 0.4, 1.2].forEach((ox) => {
      H.addColumn(g, mX + ox * k, 0.36, pZ + pD * 0.36, 1.22 * k, 0.06, MAT.coping, MAT.coping);
    });
    H.addSteps(g, mX, 0.1, pZ + pD * 0.5 + 0.14, 1.12 * k, 2, 0.13, 0.18, 1, MAT.stone);
    // Front door with warm sconce
    H.addFastBox(g, 0.52 * k, 1.1 * k, 0.06, mX, 0.36, frontFace + 0.03, MAT.cedar, false, true);
    H.addWallSconce(g, mX + 0.36 * k, 0.96, frontFace + 0.06, 'z', 1);

    H.addRecessedWindow(g, 0.72 * k, 0.85 * k, mX - 0.92 * k, 0.7, frontFace, 'z', 2, 2, true, 1);
    H.addRecessedWindow(g, 0.72 * k, 0.85 * k, mX + 0.92 * k, 0.7, frontFace, 'z', 2, 2, false, 1);
    H.addRecessedWindow(g, 0.76 * k, 0.62 * k, mX - 0.92 * k, 1.62, frontFace, 'z', 2, 1, false, 1);
    H.addRecessedWindow(g, 0.76 * k, 0.62 * k, mX + 0.92 * k, 1.62, frontFace, 'z', 2, 1, true, 1);

    // Attached garage with recessed grooved door
    const gW = 1.94 * k;
    const gD = 2.18 * k;
    const gZ = -0.25 * k;
    const gFront = gZ + gD * 0.5;
    H.addWaterTable(g, gW, gD, garX, 0.1, gZ, 0.24);
    H.addFastBox(g, gW, 1.44 * k, gD, garX, 0.34, gZ, wallMat, true, true);
    H.addGable(g, gW + 0.34 * k, 0.76 * k, gD + 0.34 * k, garX, 0.34 + 1.44 * k, gZ, roofMat, 0, true, true);
    H.addFastBox(g, 1.48 * k, 1.14 * k, 0.05, garX, 0.34, gFront + 0.03, MAT.darkSteel, false, false);
    H.addFastBox(g, 1.38 * k, 1.08 * k, 0.05, garX, 0.34, gFront + 0.08, EM.garageMuted, false, true);
    for (let r = 1; r <= 3; r++) {
      H.addFastBox(g, 1.34 * k, 0.025, 0.025, garX, 0.34 + r * 0.26 * k, gFront + 0.115, MAT.stone, false, false);
    }

    // Backyard stone patio, cedar privacy fence, umbrella & hedges
    H.addFastBox(g, 2.5 * k, 0.06, 1.3 * k, -0.5 * k, 0.12, -pd * 0.37, MAT.coping, false, true);
    H.addPatioSetLite(g, -0.5 * k, 0.18, -pd * 0.37);
    H.addFastBox(g, pw * 0.88, 0.48, 0.07, 0, 0.12, -pd * 0.48, MAT.cedar, false, true);
    H.addHedgeRow(g, -2.3 * k, 1.25 * k, -1.2 * k, 1.25 * k, 0.12, 4, 0.25 * k, MAT.pineMid);
    H.addHedgeRow(g, -2.3 * k, -2.1 * k, -0.9 * k, -2.1 * k, 0.12, 3, 0.24 * k, MAT.oak);
  }

  // --- Coastal Tiki Bar ("tikibar") ---
  function buildTikiBar(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.2);
    H.addFastBox(g, pw, 0.12, pd, 0, 0, 0, EM.sand, false, true);

    // Elevated boardwalk deck & entry steps
    const dW = pw * 0.88;
    const dD = pd * 0.82;
    const dY = 0.42;
    H.addFastBox(g, dW, dY, dD, 0, 0.1, 0, MAT.teak, true, true);
    H.addSteps(g, 0, 0.1, dD * 0.5 + 0.28, 1.6 * k, 2, 0.18, 0.24, 1, MAT.cedar);

    // Bamboo/timber corner & bar posts
    const pH = 2.05 * k;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
      H.addCyl(g, 0.1, pH, sx * dW * 0.36, 0.1 + dY, sz * dD * 0.3, EM.bamboo, true, true);
    });

    // Layered thatched hip roof (stacked tapered cones)
    const rY = 0.1 + dY + pH;
    H.addCone(g, Math.max(dW, dD) * 0.62, 1.15 * k, 0, rY - 0.18, 0, EM.thatch, true, true);
    H.addCone(g, Math.max(dW, dD) * 0.46, 0.85 * k, 0, rY + 0.42 * k, 0, EM.thatch, false, true);
    // Warm amber lantern strip under eaves
    for (let i = -2; i <= 2; i++) {
      H.addFastBox(g, 0.14, 0.14, 0.14, i * dW * 0.16, rY - 0.22, dD * 0.34, EM.sconceGlow, false, false);
    }

    // Wrap/curved bar counter (3 angled segments) & stools
    const bY = 0.1 + dY;
    H.addFastBox(g, dW * 0.48, 0.88, 0.54, 0, bY, 0.18, MAT.cedar, true, true);
    H.addFastBox(g, dW * 0.54, 0.08, 0.66, 0, bY + 0.88, 0.18, EM.bamboo, false, true);
    H.addFastBox(g, 0.54, 0.88, dD * 0.3, -dW * 0.24, bY, -0.35, MAT.cedar, false, true);
    H.addFastBox(g, 0.54, 0.88, dD * 0.3, dW * 0.24, bY, -0.35, MAT.cedar, false, true);
    // Bar stools along front counter
    for (let i = -2; i <= 2; i++) {
      const sx = i * (dW * 0.1);
      H.addCyl(g, 0.04, 0.58, sx, bY, 0.72, MAT.darkSteel, false, false);
      H.addCyl(g, 0.17, 0.07, sx, bY + 0.58, 0.72, MAT.fabric, false, true);
    }

    // Surfboard rack on side of deck (muted painted boards)
    const rx = dW * 0.39;
    H.addFastBox(g, 0.16, 0.12, 1.35 * k, rx, bY, 0, EM.driftwood, false, true);
    [[-0.36, EM.surfTeal], [0, MAT.fabric], [0.36, MAT.champagne]].forEach(([oz, mat]) => {
      const board = H.addFastBox(g, 0.06, 1.35 * k, 0.28, rx, bY + 0.1, oz * k, mat, false, false);
      board.rotation.z = 0.12;
    });
  }

  // --- Golf Course Clubhouse ("clubhouse") ---
  function buildClubhouse(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.25);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.lawnBright, false, true);

    // Broad stone terrace with patio set
    const tW = pw * 0.92;
    const tD = pd * 0.84;
    H.addFastBox(g, tW, 0.28, tD, 0, 0.1, 0, MAT.stone, true, true);
    H.addPatioSetLite(g, pw * 0.28, 0.38, pd * 0.24);
    H.addLoungerLite(g, -pw * 0.3, 0.38, pd * 0.24, 0.15);

    // Low-slung stone & cedar pavilion core + glass lounge
    const bW = tW * 0.76;
    const bD = tD * 0.54;
    const bZ = -tD * 0.12;
    const bH = 2.45 * k;
    H.addWaterTable(g, bW, bD, 0, 0.34, bZ, 0.3);
    H.addFastBox(g, bW, bH, bD, 0, 0.38, bZ, MAT.cedar, true, true);
    H.addRecessedWindow(g, bW * 0.84, bH * 0.74, 0, 0.62, bZ + bD * 0.5, 'z', 5, 1, true, 1);
    H.addRecessedWindow(g, bD * 0.64, bH * 0.68, bW * 0.5, 0.62, bZ, 'x', 2, 1, false, 1);
    H.addRecessedWindow(g, bD * 0.64, bH * 0.68, -bW * 0.5, 0.62, bZ, 'x', 2, 1, false, -1);

    // Wraparound veranda roof & timber columns
    H.addFastBox(g, tW * 0.94, 0.2, tD * 0.8, 0, 0.38 + bH, bZ + 0.34, EM.roofSlate, true, true);
    H.addGable(g, tW * 0.92, 0.88 * k, tD * 0.78, 0, 0.58 + bH, bZ + 0.34, EM.roofSlate, 0, true, true);
    [-3, -1, 1, 3].forEach((i) => {
      H.addColumn(g, i * (tW * 0.13), 0.38, bZ + tD * 0.34, bH, 0.075, MAT.coping, MAT.darkSteel);
    });
    H.addChimney(g, -bW * 0.34, 0.7 + bH, bZ - 0.3, 0.48 * k, 1.45 * k, 0.48 * k, MAT.stone);

    // Crisp flagpole & muted golf club pennant
    const fx = -tW * 0.42;
    const fz = tD * 0.38;
    H.addCyl(g, 0.04, 4.9 * k, fx, 0.38, fz, MAT.coping, false, false);
    H.addFastBox(g, 0.82, 0.42, 0.03, fx + 0.42, 0.38 + 4.4 * k, fz, MAT.pineMid, false, false);
  }

  // Cached maritime shipping container materials shared across port plots
  let _portMats = null;
  function getPortMats(THREE) {
    if (_portMats) return _portMats;
    _portMats = {
      apron: new THREE.MeshStandardMaterial({ color: 0x8f9294, roughness: 0.92 }),
      hazardYellow: new THREE.MeshStandardMaterial({ color: 0xc29838, roughness: 0.56, metalness: 0.25 }),
      craneBlue: new THREE.MeshStandardMaterial({ color: 0x365b78, roughness: 0.48, metalness: 0.45 }),
      containers: [
        new THREE.MeshStandardMaterial({ color: 0x8c4234, roughness: 0.68, metalness: 0.22 }), // oxide rust
        new THREE.MeshStandardMaterial({ color: 0x2a4962, roughness: 0.68, metalness: 0.24 }), // maritime navy
        new THREE.MeshStandardMaterial({ color: 0x2f605a, roughness: 0.68, metalness: 0.22 }), // sea teal
        new THREE.MeshStandardMaterial({ color: 0xa67e36, roughness: 0.66, metalness: 0.22 }), // ochre gold
        new THREE.MeshStandardMaterial({ color: 0x4b535b, roughness: 0.66, metalness: 0.28 }), // slate grey
      ],
      corrugatedWall: new THREE.MeshStandardMaterial({ color: 0x5c646b, roughness: 0.72, metalness: 0.35 }),
      rollDoor: new THREE.MeshStandardMaterial({ color: 0xb7bcc0, roughness: 0.58, metalness: 0.42 }),
    };
    return _portMats;
  }

  // --- Reference-Inspired Cantilevered Modern Residence/Studio ("cantilever") ---
  function buildCantileverVilla(THREE, H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.25);
    // Warm olive lawn + crisp raised travertine plinth with sunken lap pool
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.lawnBright, false, true);
    H.addFastBox(g, pw * 0.92, 0.26, pd * 0.88, 0, 0.12, 0, MAT.stone, true, true);

    // Front corner reflecting lap pool (deep alpine blue matching reference image)
    const poolW = pw * 0.46;
    const poolD = pd * 0.24;
    H.addFastBox(g, poolW + 0.24, 0.08, poolD + 0.24, -pw * 0.18, 0.35, pd * 0.29, MAT.coping, false, true);
    H.addFastBox(g, poolW, 0.1, poolD, -pw * 0.18, 0.35, pd * 0.29, MAT.poolWater, false, true);
    H.addLoungerLite(g, pw * 0.24, 0.38, pd * 0.28, -0.2);
    H.addLoungerLite(g, pw * 0.33, 0.38, pd * 0.28, -0.2);

    // Ground floor dark graphite core + wraparound floor-to-ceiling glazing
    const gW = pw * 0.68;
    const gD = pd * 0.5;
    const gZ = -pd * 0.1;
    const h0 = 1.48 * k;
    H.addFastBox(g, gW, h0, gD, 0.04 * pw, 0.38, gZ, MAT.darkSteel, true, true);
    H.addFastBox(g, gW * 0.88, h0 * 0.84, 0.08, 0.04 * pw, 0.46, gZ + gD * 0.5 + 0.02, MAT.glass, false, false);
    H.addFastBox(g, 0.08, h0 * 0.84, gD * 0.82, 0.04 * pw + gW * 0.5 + 0.02, 0.46, gZ, MAT.glass, false, false);
    H.addFastBox(g, 0.08, h0 * 0.84, gD * 0.82, 0.04 * pw - gW * 0.5 - 0.02, 0.46, gZ, MAT.glass, false, false);

    // Slab 1: Wide dramatic floating white concrete deck overhang
    const y1 = 0.38 + h0;
    H.addFastBox(g, pw * 0.88, 0.26, pd * 0.66, 0, y1, gZ + 0.04 * pd, MAT.whiteConcrete, true, true);
    // Glass balustrade around slab 1 perimeter
    H.addFastBox(g, pw * 0.86, 0.34, 0.04, 0, y1 + 0.26, gZ + pd * 0.36, MAT.glassRail, false, false);
    H.addFastBox(g, 0.04, 0.34, pd * 0.64, -pw * 0.43, y1 + 0.26, gZ + 0.04 * pd, MAT.glassRail, false, false);

    // Level 2: Recessed charcoal core + offset east glazed volume
    const h1 = 1.56 * k;
    H.addFastBox(g, pw * 0.72, h1, pd * 0.52, -pw * 0.06, y1 + 0.26, gZ - 0.03 * pd, MAT.darkSteel, true, true);
    H.addRecessedWindow(g, pw * 0.66, h1 * 0.8, -pw * 0.06, y1 + 0.38, gZ + pd * 0.23, 'z', 4, 1, false, 1);
    H.addRecessedWindow(g, pd * 0.44, h1 * 0.78, -pw * 0.42, y1 + 0.38, gZ - 0.03 * pd, 'x', 3, 1, false, -1);

    // Slab 2: Crisp cantilevered white ribbon wrapping opposite direction
    const y2 = y1 + 0.26 + h1;
    H.addFastBox(g, pw * 0.82, 0.28, pd * 0.58, -pw * 0.04, y2, gZ + 0.02 * pd, MAT.whiteConcrete, true, true);
    H.addFastBox(g, 0.24, h1 + 0.28, pd * 0.58, pw * 0.36, y1 + 0.26, gZ + 0.02 * pd, MAT.whiteConcrete, true, true);

    // Level 3: Stepped glass penthouse + upper terrace greenery
    const h2 = 1.32 * k;
    H.addFastBox(g, pw * 0.56, h2, pd * 0.44, -pw * 0.1, y2 + 0.28, gZ - 0.04 * pd, MAT.darkSteel, true, true);
    H.addRecessedWindow(g, pw * 0.48, h2 * 0.76, -pw * 0.1, y2 + 0.38, gZ + pd * 0.18, 'z', 3, 1, false, 1);
    H.addFastBox(g, pw * 0.54, 0.32, 0.04, -pw * 0.1, y2 + 0.28, gZ + pd * 0.29, MAT.glassRail, false, false);
    H.addShrub(g, -pw * 0.33, y2 + 0.28, gZ + pd * 0.2, 0.28 * k, MAT.pineMid, false);
    H.addShrub(g, pw * 0.24, y2 + 0.28, gZ + pd * 0.18, 0.24 * k, MAT.oak, false);

    // Floating penthouse roof slab
    H.addFastBox(g, pw * 0.68, 0.24, pd * 0.52, -pw * 0.08, y2 + 0.28 + h2, gZ - 0.03 * pd, MAT.whiteConcrete, true, true);
  }

  // --- Warm Terracotta Brick Mixed-Use Loft ("brickloft") ---
  function buildBrickLoft(H, MAT, EM, g, pw, pd, s) {
    const k = Math.min(s, 1.25);
    H.addFastBox(g, pw, 0.14, pd, 0, 0, 0, MAT.stone, false, true);

    const bW = pw * 0.84;
    const bD = pd * 0.78;
    // Ground-floor dark steel storefront arcade + warm interior glow
    const gfH = 1.95 * k;
    H.addFastBox(g, bW, gfH, bD, 0, 0.14, 0, MAT.darkSteel, true, true);
    H.addRecessedWindow(g, bW * 0.82, gfH * 0.76, 0, 0.28, bD * 0.5, 'z', 4, 1, true, 1);
    H.addFastBox(g, bW * 1.04, 0.2, bD * 1.04, 0, 0.14 + gfH, 0, MAT.coping, true, true);

    // Three warm terracotta brick upper floors with concrete belt courses
    const upH = 4.9 * k;
    const yUp = 0.34 + gfH;
    H.addFastBox(g, bW * 0.96, upH, bD * 0.96, 0, yUp, 0, MAT.brick, true, true);
    H.addRecessedWindow(g, bW * 0.78, upH * 0.78, 0, yUp + 0.42, bD * 0.48, 'z', 4, 3, false, 1);
    H.addRecessedWindow(g, bW * 0.78, upH * 0.78, 0, yUp + 0.42, -bD * 0.48, 'z', 4, 3, false, -1);
    H.addRecessedWindow(g, bD * 0.72, upH * 0.78, bW * 0.48, yUp + 0.42, 0, 'x', 3, 3, false, 1);
    H.addRecessedWindow(g, bD * 0.72, upH * 0.78, -bW * 0.48, yUp + 0.42, 0, 'x', 3, 3, false, -1);

    // Parapet cornice, rooftop cedar deck pergola & mechanical housing
    const rY = yUp + upH;
    H.addFastBox(g, bW, 0.26, bD, 0, rY, 0, MAT.coping, true, true);
    H.addFastBox(g, bW * 0.42, 1.15 * k, bD * 0.38, -bW * 0.2, rY + 0.26, -bD * 0.18, MAT.darkSteel, true, true);
    H.addFastBox(g, bW * 0.36, 0.12, bD * 0.36, bW * 0.22, rY + 1.25 * k, bD * 0.12, MAT.cedar, true, false);
    H.addColumn(g, bW * 0.08, rY + 0.26, bD * 0.26, 0.99 * k, 0.06, MAT.darkSteel, MAT.darkSteel);
    H.addColumn(g, bW * 0.36, rY + 0.26, bD * 0.26, 0.99 * k, 0.06, MAT.darkSteel, MAT.darkSteel);
    H.addShrub(g, bW * 0.22, rY + 0.26, -bD * 0.22, 0.28 * k, MAT.pineMid, false);
  }

  // --- Commercial Cargo Container Terminal ("containerport") ---
  function buildContainerPort(THREE, H, MAT, EM, g, pw, pd, s, plot) {
    const PM = getPortMats(THREE);
    const seed = (plot && plot.id ? plot.id.charCodeAt(0) * 17 + plot.id.charCodeAt(plot.id.length - 1) * 31 : 7);
    H.addFastBox(g, pw, 0.22, pd, 0, 0, 0, PM.apron, false, true);

    // Subtle yellow safety stripe along waterfront quay edge (+X side)
    H.addFastBox(g, 0.16, 0.05, pd * 0.94, pw * 0.46, 0.22, 0, PM.hazardYellow, false, false);

    // Stacked shipping containers arranged in maritime lanes
    const rows = [-pd * 0.3, -pd * 0.06, pd * 0.18];
    const cLen = Math.min(2.85, pw * 0.34);
    const cW = 1.02;
    const cH = 0.94;
    rows.forEach((rz, ri) => {
      const tiers = 2 + ((seed + ri) % 2);
      for (let t = 0; t < tiers; t++) {
        const mat = PM.containers[(seed + ri * 2 + t * 3) % PM.containers.length];
        H.addFastBox(g, cLen, cH, cW, -pw * 0.22, 0.22 + t * (cH + 0.03), rz, mat, true, true);
      }
      if ((seed + ri) % 3 !== 0) {
        const mat2 = PM.containers[(seed + ri + 1) % PM.containers.length];
        H.addFastBox(g, cLen, cH, cW, pw * 0.12, 0.22, rz, mat2, true, true);
        if ((seed + ri) % 2 === 0) {
          const mat3 = PM.containers[(seed + ri + 4) % PM.containers.length];
          H.addFastBox(g, cLen, cH, cW, pw * 0.12, 0.22 + cH + 0.03, rz, mat3, true, true);
        }
      }
    });

    // Steel ship-to-shore gantry crane along quay edge
    const cX = pw * 0.32;
    const legH = 5.6 * Math.min(s, 1.15);
    const legSpanZ = pd * 0.28;
    [-legSpanZ, legSpanZ].forEach((lz) => {
      H.addFastBox(g, 0.28, legH, 0.28, cX - 0.85, 0.22, lz, PM.craneBlue, true, true);
      H.addFastBox(g, 0.28, legH, 0.28, cX + 0.85, 0.22, lz, PM.craneBlue, true, true);
      H.addFastBox(g, 2.0, 0.24, 0.24, cX, legH * 0.55, lz, PM.craneBlue, false, false);
    });
    // Overhead crane boom projecting out over the harbor water (+X)
    H.addFastBox(g, 7.6, 0.38, 0.34, cX + 2.2, legH + 0.22, -legSpanZ, PM.craneBlue, true, false);
    H.addFastBox(g, 7.6, 0.38, 0.34, cX + 2.2, legH + 0.22, legSpanZ, PM.craneBlue, true, false);
    H.addFastBox(g, 0.9, 0.72, legSpanZ * 2.1, cX, legH + 0.6, 0, MAT.darkSteel, true, false);
    // Top A-frame apex + yellow hoist cab
    H.addFastBox(g, 0.32, 2.2, 0.32, cX, legH + 0.6, -legSpanZ, PM.craneBlue, true, false);
    H.addFastBox(g, 0.32, 2.2, 0.32, cX, legH + 0.6, legSpanZ, PM.craneBlue, true, false);
    H.addFastBox(g, 0.85, 0.65, 0.95, cX + 3.4, legH - 0.45, 0, PM.hazardYellow, false, false);
  }

  // --- Port Freight Warehouse & Loading Docks ("portwarehouse") ---
  function buildPortWarehouse(THREE, H, MAT, EM, g, pw, pd, s) {
    const PM = getPortMats(THREE);
    const k = Math.min(s, 1.18);
    H.addFastBox(g, pw, 0.2, pd, 0, 0, 0, PM.apron, false, true);

    const wW = pw * 0.76;
    const wD = pd * 0.78;
    const wH = 3.45 * k;
    H.addFastBox(g, wW, wH, wD, -pw * 0.04, 0.2, -pd * 0.02, PM.corrugatedWall, true, true);
    // Clerestory roof fascia & ridge vents
    H.addFastBox(g, wW * 1.03, 0.24, wD * 1.03, -pw * 0.04, 0.2 + wH, -pd * 0.02, MAT.whiteConcrete, true, true);
    H.addFastBox(g, wW * 0.52, 0.52, 0.9, -pw * 0.04, 0.44 + wH, -pd * 0.14, MAT.darkSteel, false, false);
    H.addFastBox(g, wW * 0.52, 0.52, 0.9, -pw * 0.04, 0.44 + wH, pd * 0.14, MAT.darkSteel, false, false);

    // Rolled steel freight bay loading doors facing road (-X)
    [-pd * 0.24, 0, pd * 0.24].forEach((dz) => {
      H.addFastBox(g, 0.08, 1.65 * k, 1.28, -pw * 0.04 - wW * 0.5 - 0.02, 0.2, dz, PM.rollDoor, false, false);
      H.addFastBox(g, 0.55, 0.1, 1.48, -pw * 0.04 - wW * 0.5 - 0.24, 0.2 + 1.82 * k, dz, PM.hazardYellow, false, false);
    });

    // Small glazed harbor logistics office wing
    H.addFastBox(g, pw * 0.26, 2.2 * k, pd * 0.34, pw * 0.31, 0.2, pd * 0.22, MAT.whiteConcrete, true, true);
    H.addFastBox(g, pw * 0.22, 0.9 * k, 0.08, pw * 0.31, 1.15 * k, pd * 0.39, MAT.glass, false, false);

    // Yard containers waiting by the dock
    H.addFastBox(g, 2.35, 0.9, 1.0, pw * 0.26, 0.2, -pd * 0.26, PM.containers[0], true, true);
    H.addFastBox(g, 2.35, 0.9, 1.0, pw * 0.26, 1.12, -pd * 0.26, PM.containers[2], true, true);
  }

  window.CityBuildings = {
    buildPlot,
    getPlotHeight,
  };
})();
