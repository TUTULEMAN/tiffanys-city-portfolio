/* Living & Coast region builder for Tiffany's City (scenic road, golf course, parks, volleyball, palms) */
(function () {
  'use strict';

  const SAND_START_X = 53.76;
  const FOAM_X = 74.16;
  const ROAD_WIDTH = 4.6;
  const SIDEWALK_WIDTH = 6.2;

  const REGION_VIEWS = {
    downtown: { pos: [74, 58, 98], target: [0, 1.5, 0] },
    living: { pos: [82, 54, 212], target: [10, 1.2, 144] }
  };

  // Beverly Hills 3x3 residential grid: roads at x=[-46,-14,18,51], z=[106,131,156,182]
  // Central block (row 1, col 1) is the Beverly Hills Neighborhood Park; the other 8 blocks hold 4 houses each (32 homes).
  const BH_STYLES = ['cantilever', 'beverly', 'modern', 'suburban', 'house', 'courtyard', 'cabin'];
  const BH_NAMES = [
    'Belmont Ridge', 'Canyon Crest', 'Sunset Laurel', 'Sycamore Court',
    'Beverly Terrace', 'Mulholland View', 'Coldwater Way', 'Benedict Gate',
    'Hillcrest Manor', 'Loma Linda', 'Trousdale Point', 'Doheny Place',
    'Palisades House', 'Briarwood Villa', 'Wilshire Terrace', 'Cedars Edge',
    'Summit Row', 'Laurel Heights', 'Juniper Court', 'Olive Walk',
    'Acacia Grove', 'Cypress Hill', 'Marigold Way', 'Oakmont Home',
    'Pacific Bluff', 'Alder House', 'Birchwood Lot', 'Coastal Crest',
    'Elmridge Villa', 'Fernwood Home', 'Glenwood Place', 'Hawthorn Court'
  ];

  function buildBeverlyGridPlots() {
    const colRanges = [[-43.0, -17.0], [-11.0, 15.0], [21.0, 48.0]];
    const rowRanges = [[109.0, 128.0], [134.0, 153.0], [159.0, 179.0]];
    const seededIds = {
      '0-2-1': { id: 'R1', title: 'Sycamore Park House (Nora Vale)', style: 'suburban' },
      '0-2-3': { id: 'A2', title: 'Olive Courtyard Residence (Tomas Reed)', style: 'courtyard' },
      '1-2-1': { id: 'C2', title: 'Cantilever Ridge Villa (Ines Marlowe)', style: 'cantilever' },
      '1-2-3': { id: 'S1', title: 'Pacific Breeze House (Caleb Shore)', style: 'modern' },
    };
    const list = [];
    let idx = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        // Reserve center block (1, 1) for the Beverly Hills Neighborhood Park
        if (r === 1 && c === 1) continue;
        const [x0, x1] = colRanges[c];
        const [z0, z1] = rowRanges[r];
        const cw = (x1 - x0) * 0.5;
        const cd = (z1 - z0) * 0.5;
        const lotW = cw - 1.1;
        const lotD = cd - 0.9;
        // 4 street-facing quadrants per block (front doors +Z rotated outward toward bounding grid roads!)
        const quads = [
          { x: x0 + cw * 0.5, z: z0 + cd * 0.5, rotY: Math.PI },       // NW faces North street
          { x: x0 + cw * 1.5, z: z0 + cd * 0.5, rotY: Math.PI },       // NE faces North street
          { x: x0 + cw * 0.5, z: z0 + cd * 1.5, rotY: 0 },             // SW faces South street
          { x: x0 + cw * 1.5, z: z0 + cd * 1.5, rotY: 0 },             // SE faces South street
        ];
        quads.forEach((q, qi) => {
          const seedKey = `${r}-${c}-${qi}`;
          const seeded = seededIds[seedKey];
          const style = seeded ? seeded.style : BH_STYLES[(r * 5 + c * 3 + qi * 2 + idx) % BH_STYLES.length];
          const id = seeded ? seeded.id : `BH${idx + 1}`;
          const title = seeded ? seeded.title : `${BH_NAMES[idx % BH_NAMES.length]} ${idx + 1}`;
          list.push({
            id,
            region: 'living',
            district: style === 'beverly' || style === 'cantilever' ? 'beverly' : 'residential',
            style,
            title,
            buildingType: style === 'cantilever' ? 'Cantilevered Villa' : style === 'beverly' ? 'Beverly Hills Estate' : 'Residential Home',
            status: 'built',
            worldPos: { x: Number(q.x.toFixed(2)), z: Number(q.z.toFixed(2)) },
            worldSize: { w: Number(lotW.toFixed(2)), d: Number(lotD.toFixed(2)) },
            rotY: q.rotY,
            description: 'Street-facing residence inside the Beverly Hills grid neighborhood, away from Downtown commercial port activity.'
          });
          idx++;
        });
      }
    }
    return list;
  }

  const LIVING_PLOTS = [
    // 6 roadside homes flanking the scenic coastal connecting road (z = 62, 78, 93)
    {
      id: 'L1', region: 'living', district: 'residential', style: 'suburban',
      title: 'Cypress Bend Cottage', buildingType: 'Coastal Suburban Home', status: 'built',
      worldPos: { x: 20, z: 62 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Pitched-roof family home set back from the northern curve of the coastal road.'
    },
    {
      id: 'L2', region: 'living', district: 'residential', style: 'house',
      title: 'Driftwood Lane House', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: 45, z: 62 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Warm limewashed home catching morning ocean breeze along the connecting drive.'
    },
    {
      id: 'L3', region: 'living', district: 'residential', style: 'courtyard',
      title: 'Olive Grove Courtyard', buildingType: 'Courtyard Residence', status: 'built',
      worldPos: { x: 16, z: 78 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Sheltered brick residence organized around a quiet garden court off the scenic bend.'
    },
    {
      id: 'L4', region: 'living', district: 'residential', style: 'cantilever',
      title: 'Palms Edge Villa', buildingType: 'Cantilevered Villa', status: 'built',
      worldPos: { x: 42, z: 78 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Cantilevered white-concrete coastal villa facing the eastern connecting highway.'
    },
    {
      id: 'L5', region: 'living', district: 'residential', style: 'modern',
      title: 'Limestone Terrace Home', buildingType: 'Modern Villa', status: 'built',
      worldPos: { x: 10, z: 93 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Stepped travertine home framing long sunset views above the Beverly Hills gateway.'
    },
    {
      id: 'L6', region: 'living', district: 'residential', style: 'cabin',
      title: 'Cedar Bluff Study', buildingType: 'Timber Residence', status: 'built',
      worldPos: { x: 37, z: 93 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Weathered cedar retreat poised near the fork toward the Malibu beachfront avenue.'
    },

    // 32 Beverly Hills dense grid homes (4 street-facing homes x 8 blocks, including R1, A2, C2, S1)
    ...buildBeverlyGridPlots(),

    // Malibu oceanfront beach houses + Tiki Bars strictly along the southern sandy coast
    {
      id: 'MB1', region: 'living', district: 'beach', style: 'malibu',
      title: 'North Cove Beach House', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 118 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Stilted oceanfront home with sliding glass walls and direct stair access to the sand.'
    },
    {
      id: 'TK1', region: 'living', district: 'beach', style: 'tikibar',
      title: 'Driftwood Tiki Bar', buildingType: 'Coastal Tiki Bar', status: 'built',
      worldPos: { x: 59.5, z: 127 }, worldSize: { w: 6.2, d: 6.2 }, rotY: Math.PI / 2,
      description: 'Elevated boardwalk bar with layered thatched roof, bamboo posts, and surfboard rack.'
    },
    {
      id: 'MB2', region: 'living', district: 'beach', style: 'malibu',
      title: 'Tide Line Residence', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 136 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Weathered timber coastal house hovering above the dune line with wide sea views.'
    },
    {
      id: 'MB5', region: 'living', district: 'beach', style: 'cantilever',
      title: 'Horizon Deck House', buildingType: 'Cantilevered Beach Villa', status: 'built',
      worldPos: { x: 59.5, z: 147 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Oceanfront cantilevered glass villa facing the Pacific horizon.'
    },
    {
      id: 'MB3', region: 'living', district: 'beach', style: 'malibu',
      title: 'Salt Air Pavilion', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 158 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Breezy minimalist beach house featuring warm cedar soffits and glass railings.'
    },
    {
      id: 'TK2', region: 'living', district: 'beach', style: 'tikibar',
      title: 'Palm Shade Tiki Bar', buildingType: 'Coastal Tiki Bar', status: 'built',
      worldPos: { x: 59.5, z: 166 }, worldSize: { w: 6.2, d: 6.2 }, rotY: Math.PI / 2,
      description: 'Open-air seaside hangout beside the south volleyball courts.'
    },
    {
      id: 'MB4', region: 'living', district: 'beach', style: 'malibu',
      title: 'South Point Beach House', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 174 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'End-of-avenue oceanfront retreat looking across the surf.'
    },
    {
      id: 'MB6', region: 'living', district: 'beach', style: 'malibu',
      title: 'Pelican Cove Villa', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 183 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Southernmost beachfront villa framing sweeping Pacific light.'
    }
  ];

  let _roadCurve = null;
  let _flagMeshes = [];

  function getRoadCurve(THREE) {
    if (_roadCurve && _roadCurve.getPoint) return _roadCurve;
    _roadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(33.6, 0, 46.4),
      new THREE.Vector3(33.6, 0, 62.0),
      new THREE.Vector3(30.0, 0, 78.0),
      new THREE.Vector3(24.0, 0, 94.0),
      new THREE.Vector3(16.0, 0, 106.0)
    ], false, 'centripetal', 0.45);
    return _roadCurve;
  }

  function getLivingPlots() {
    return LIVING_PLOTS.map((p) => ({
      ...p,
      worldPos: { x: p.worldPos.x, z: p.worldPos.z },
      worldSize: { w: p.worldSize.w, d: p.worldSize.d }
    }));
  }

  function buildRibbonGeometry(THREE, curve, width, y, segments) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    const half = width * 0.5;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      side.crossVectors(up, tan).normalize();

      const lx = pt.x - side.x * half;
      const lz = pt.z - side.z * half;
      const rx = pt.x + side.x * half;
      const rz = pt.z + side.z * half;

      positions.push(lx, y, lz, rx, y, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, t * 10, 1, t * 10);

      if (i < segments) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  function addBoxMesh(parent, w, h, d, x, y, z, mat, castShadow) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h * 0.5, z);
    m.castShadow = Boolean(castShadow);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function buildRoadNetwork(THREE, group, MAT, mats) {
    const curve = getRoadCurve(THREE);

    // Sidewalk bed and asphalt surface along scenic coastal connector
    const walkGeo = buildRibbonGeometry(THREE, curve, SIDEWALK_WIDTH, 0.042, 40);
    const walkMesh = new THREE.Mesh(walkGeo, mats.curb);
    walkMesh.receiveShadow = true;
    group.add(walkMesh);

    const roadGeo = buildRibbonGeometry(THREE, curve, ROAD_WIDTH, 0.06, 40);
    const roadMesh = new THREE.Mesh(roadGeo, mats.asphalt);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Center dashed lane markings along curve
    const dashGeo = new THREE.BoxGeometry(0.16, 0.018, 1.35);
    const dashCount = 24;
    const dashIM = new THREE.InstancedMesh(dashGeo, mats.dash, dashCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dashCount; i++) {
      const t = (i + 0.5) / dashCount;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      dummy.position.set(pt.x, 0.072, pt.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashIM.setMatrixAt(i, dummy.matrix);
    }
    dashIM.instanceMatrix.needsUpdate = true;
    group.add(dashIM);

    // Subtle timber guardrails along the east coastal edge of the curve
    const railPostGeo = new THREE.BoxGeometry(0.12, 0.58, 0.12);
    const railCount = 12;
    const railIM = new THREE.InstancedMesh(railPostGeo, MAT.teak, railCount);
    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    for (let i = 0; i < railCount; i++) {
      const t = 0.08 + (i / (railCount - 1)) * 0.84;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      side.crossVectors(up, tan).normalize();
      dummy.position.set(pt.x + side.x * (ROAD_WIDTH * 0.5 + 0.42), 0.31, pt.z + side.z * (ROAD_WIDTH * 0.5 + 0.42));
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.updateMatrix();
      railIM.setMatrixAt(i, dummy.matrix);
    }
    railIM.instanceMatrix.needsUpdate = true;
    group.add(railIM);

    // Straight Beverly Hills & Coast grid avenues: 3x3 residential grid matching Downtown style
    const straightSegments = [
      { x: 2.5, z: 106, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // North gateway
      { x: 2.5, z: 131, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // Grid street A
      { x: 2.5, z: 156, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // Grid street B
      { x: 2.5, z: 182, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // South loop
      { x: -46, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' },     // West avenue
      { x: -14, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' },     // Grid avenue 1
      { x: 18, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' },      // Grid avenue 2
      { x: 51, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' }       // East coastal avenue
    ];

    straightSegments.forEach((seg) => {
      const curW = seg.dir === 'x' ? seg.w : seg.w + 1.6;
      const curD = seg.dir === 'z' ? seg.d : seg.d + 1.6;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(curW, 0.04, curD), mats.curb);
      curb.position.set(seg.x, 0.02, seg.z);
      curb.receiveShadow = true;
      group.add(curb);

      const asphalt = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 0.055, seg.d), mats.asphalt);
      asphalt.position.set(seg.x, 0.032, seg.z);
      asphalt.receiveShadow = true;
      group.add(asphalt);
    });

    // Instanced dashes on all grid avenues (skip intersections cleanly)
    const straightDashes = [];
    const hRows = [106, 131, 156, 182];
    const vCols = [-46, -14, 18, 51];
    hRows.forEach((z) => {
      for (let x = -42; x <= 48; x += 3.6) {
        if (vCols.some((cx) => Math.abs(x - cx) < 2.8)) continue;
        straightDashes.push({ x, z, ry: Math.PI / 2 });
      }
    });
    vCols.forEach((x) => {
      for (let z = 110; z <= 178; z += 3.6) {
        if (hRows.some((rz) => Math.abs(z - rz) < 2.8)) continue;
        straightDashes.push({ x, z, ry: 0 });
      }
    });
    const sdIM = new THREE.InstancedMesh(dashGeo, mats.dash, straightDashes.length);
    straightDashes.forEach((d, idx) => {
      dummy.position.set(d.x, 0.068, d.z);
      dummy.rotation.set(0, d.ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sdIM.setMatrixAt(idx, dummy.matrix);
    });
    sdIM.instanceMatrix.needsUpdate = true;
    group.add(sdIM);

    // Streetlights along coastal road & main avenue
    const polePositions = [];
    for (let i = 0; i < 6; i++) {
      const t = 0.1 + (i / 5) * 0.8;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      side.crossVectors(up, tan).normalize();
      polePositions.push({ x: pt.x - side.x * 3.25, z: pt.z - side.z * 3.25 });
    }
    [-36, -18, 0, 18, 36].forEach((x) => {
      polePositions.push({ x, z: 102.6 });
      polePositions.push({ x, z: 185.4 });
    });
    [120, 144, 168].forEach((z) => {
      polePositions.push({ x: 47.6, z });
      polePositions.push({ x: -49.4, z });
    });

    const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.3, 6);
    const bulbGeo = new THREE.BoxGeometry(0.32, 0.12, 0.22);
    const poleIM = new THREE.InstancedMesh(poleGeo, MAT.darkSteel, polePositions.length);
    const bulbIM = new THREE.InstancedMesh(bulbGeo, mats.lantern, polePositions.length);
    polePositions.forEach((p, idx) => {
      dummy.position.set(p.x, 1.65, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poleIM.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 3.32, p.z);
      dummy.updateMatrix();
      bulbIM.setMatrixAt(idx, dummy.matrix);
    });
    poleIM.instanceMatrix.needsUpdate = true;
    bulbIM.instanceMatrix.needsUpdate = true;
    group.add(poleIM);
    group.add(bulbIM);
  }

  function buildGolfCourse(THREE, group, MAT, mats) {
    // Base rough perimeter: x in [-8, 36] (w=44, cx=14), z in [118, 170] (d=52, cz=144)
    const rough = new THREE.Mesh(new THREE.PlaneGeometry(44, 52), mats.rough);
    rough.rotation.x = -Math.PI * 0.5;
    rough.position.set(14, 0.032, 144);
    rough.receiveShadow = true;
    group.add(rough);

    // 6 holes: fairway strips, putting greens, sand bunkers, flagsticks
    const holes = [
      { fx: 2, fz: 126, fw: 6.2, fd: 12, fr: 0.1, gx: 4, gz: 133, gr: 2.8, bx: 7.4, bz: 132.5 },
      { fx: 13, fz: 127, fw: 6.4, fd: 14, fr: -0.22, gx: 15, gz: 135.5, gr: 2.9, bx: 11.5, bz: 135 },
      { fx: 26, fz: 128, fw: 6.8, fd: 13, fr: 0.14, gx: 28, gz: 136, gr: 3.1, bx: 31.2, bz: 134.5 },
      { fx: 3, fz: 156, fw: 6.2, fd: 14, fr: -0.15, gx: 1, gz: 164, gr: 2.9, bx: 4.5, bz: 163 },
      { fx: 16, fz: 158, fw: 6.6, fd: 13, fr: 0.18, gx: 18, gz: 165, gr: 3.0, bx: 14.3, bz: 165.5 },
      { fx: 28, fz: 156, fw: 6.4, fd: 14, fr: -0.12, gx: 26, gz: 164.5, gr: 2.8, bx: 29.8, bz: 163.5 }
    ];

    const greenGeo = new THREE.CircleGeometry(1, 18);
    const bunkerGeo = new THREE.CircleGeometry(1, 14);
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.0, 5);
    const flagGeo = new THREE.BoxGeometry(0.62, 0.38, 0.04);

    holes.forEach((h, idx) => {
      const fairway = new THREE.Mesh(new THREE.PlaneGeometry(h.fw, h.fd), mats.fairway);
      fairway.rotation.x = -Math.PI * 0.5;
      fairway.rotation.z = h.fr;
      fairway.position.set(h.fx, 0.045, h.fz);
      fairway.receiveShadow = true;
      group.add(fairway);

      const green = new THREE.Mesh(greenGeo, mats.green);
      green.rotation.x = -Math.PI * 0.5;
      green.scale.set(h.gr, h.gr * 0.84, 1);
      green.position.set(h.gx, 0.056, h.gz);
      green.receiveShadow = true;
      group.add(green);

      const bunker = new THREE.Mesh(bunkerGeo, MAT.sand);
      bunker.rotation.x = -Math.PI * 0.5;
      bunker.scale.set(1.55, 1.05, 1);
      bunker.position.set(h.bx, 0.052, h.bz);
      bunker.receiveShadow = true;
      group.add(bunker);

      const pole = new THREE.Mesh(poleGeo, MAT.coping);
      pole.position.set(h.gx, 1.02, h.gz);
      group.add(pole);

      const flag = new THREE.Mesh(flagGeo, idx % 2 === 0 ? mats.flagRed : mats.flagCream);
      flag.position.set(h.gx + 0.32, 1.82, h.gz);
      flag.userData = { baseX: h.gx + 0.32, phase: idx * 1.1 };
      group.add(flag);
      _flagMeshes.push(flag);
    });

    // Golf pond in the center of the course + wooden footbridge
    const pondRim = new THREE.Mesh(new THREE.CircleGeometry(6.8, 22), MAT.sand);
    pondRim.rotation.x = -Math.PI * 0.5;
    pondRim.scale.set(1.38, 0.84, 1);
    pondRim.position.set(14, 0.042, 144.5);
    pondRim.receiveShadow = true;
    group.add(pondRim);

    const pond = new THREE.Mesh(new THREE.CircleGeometry(6.1, 22), MAT.water);
    pond.rotation.x = -Math.PI * 0.5;
    pond.scale.set(1.34, 0.8, 1);
    pond.position.set(14, 0.058, 144.5);
    pond.receiveShadow = true;
    group.add(pond);

    // Curved timber footbridge crossing the pond horizontally
    const bridge = new THREE.Group();
    bridge.position.set(14, 0.14, 144.5);
    for (let i = -3; i <= 3; i++) {
      const archY = Math.cos((i / 4) * Math.PI * 0.5) * 0.42;
      addBoxMesh(bridge, 1.18, 0.1, 1.75, i * 1.25, archY, 0, MAT.teak, true);
      addBoxMesh(bridge, 0.1, 0.62, 0.1, i * 1.25, archY + 0.1, -0.78, MAT.cedar, false);
      addBoxMesh(bridge, 0.1, 0.62, 0.1, i * 1.25, archY + 0.1, 0.78, MAT.cedar, false);
    }
    addBoxMesh(bridge, 8.8, 0.07, 0.1, 0, 0.86, -0.78, MAT.cedar, false);
    addBoxMesh(bridge, 8.8, 0.07, 0.1, 0, 0.86, 0.78, MAT.cedar, false);
    group.add(bridge);

    // Subtle cart path loop winding between the holes
    const cartCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4, 0, 120),
      new THREE.Vector3(24, 0, 120),
      new THREE.Vector3(33, 0, 138),
      new THREE.Vector3(32, 0, 162),
      new THREE.Vector3(12, 0, 168),
      new THREE.Vector3(-5, 0, 162),
      new THREE.Vector3(-6, 0, 138)
    ], true, 'centripetal', 0.5);
    const cartPath = new THREE.Mesh(buildRibbonGeometry(THREE, cartCurve, 1.05, 0.05, 48), mats.cartPath);
    cartPath.receiveShadow = true;
    group.add(cartPath);
  }

  function buildParks(THREE, group, MAT, mats) {
    // Central Beverly Hills Neighborhood Park occupying Block (1, 1): x in [-11, 15], z in [134, 153]
    const park = new THREE.Group();
    park.position.set(2, 0, 143.5);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(25.6, 18.6), mats.fairway);
    lawn.rotation.x = -Math.PI * 0.5;
    lawn.position.set(0, 0.036, 0);
    lawn.receiveShadow = true;
    park.add(lawn);

    // Cross pedestrian paths connecting all four bounding streets
    addBoxMesh(park, 25.6, 0.04, 1.9, 0, 0.035, 0, MAT.stone, false);
    addBoxMesh(park, 1.9, 0.04, 18.6, 0, 0.035, 0, MAT.stone, false);

    // Reflecting pond + stone coping rim centered at the plaza
    const pRim = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.35, 22), MAT.stone);
    pRim.rotation.x = -Math.PI * 0.5;
    pRim.position.set(0, 0.08, 0);
    park.add(pRim);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.85, 22), MAT.water);
    pond.rotation.x = -Math.PI * 0.5;
    pond.position.set(0, 0.075, 0);
    park.add(pond);

    // Hexagonal gazebo on west lawn
    const gBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.25, 0.22, 6), MAT.stone);
    gBase.position.set(-7.2, 0.11, -3.6);
    gBase.receiveShadow = true;
    park.add(gBase);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addBoxMesh(park, 0.13, 2.0, 0.13, -7.2 + Math.cos(a) * 1.75, 0.22, -3.6 + Math.sin(a) * 1.75, MAT.cedar, true);
    }
    const gRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.25, 6), mats.roofSlate);
    gRoof.position.set(-7.2, 2.8, -3.6);
    gRoof.castShadow = true;
    park.add(gRoof);

    // Shaded pergola lounge on east lawn
    addBoxMesh(park, 4.8, 0.1, 5.4, 7.2, 0.04, 3.8, MAT.stone, false);
    [[5.2, 1.6], [9.2, 1.6], [5.2, 6.0], [9.2, 6.0]].forEach(([px, pz]) => {
      addBoxMesh(park, 0.16, 2.25, 0.16, px, 0.14, pz, MAT.cedar, true);
    });
    for (let i = -2; i <= 2; i++) {
      addBoxMesh(park, 4.6, 0.12, 0.12, 7.2, 2.38, 3.8 + i * 1.05, MAT.teak, false);
    }

    // Benches around the plaza & lawns
    [[-4.2, 0.2], [4.2, 0.2]].forEach(([bx, bz]) => {
      addBoxMesh(park, 0.52, 0.34, 1.55, bx, 0.04, bz, MAT.teak, false);
    });
    // Low flower beds flanking south & north walks
    [[-7.2, 4.6], [7.2, -4.6]].forEach(([fx, fz]) => {
      addBoxMesh(park, 4.6, 0.2, 1.5, fx, 0.04, fz, MAT.stone, false);
      addBoxMesh(park, 4.1, 0.16, 1.05, fx, 0.22, fz, mats.flowerBed, false);
    });
    group.add(park);
  }

  function buildVolleyballCourts(THREE, group, MAT, mats) {
    const zPositions = [127, 147, 167];
    const netMat = mats.net;
    const ballGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const canopyGeo = new THREE.ConeGeometry(1.15, 0.42, 7);

    zPositions.forEach((cz, idx) => {
      const court = new THREE.Group();
      court.position.set(68.5, 0, cz);

      // Court boundary lines (5.8 x 11.4 oriented parallel to ocean)
      const cw = 5.6;
      const cd = 11.2;
      addBoxMesh(court, cw, 0.025, 0.09, 0, 0.032, -cd * 0.5, MAT.coping, false);
      addBoxMesh(court, cw, 0.025, 0.09, 0, 0.032, cd * 0.5, MAT.coping, false);
      addBoxMesh(court, 0.09, 0.025, cd, -cw * 0.5, 0.032, 0, MAT.coping, false);
      addBoxMesh(court, 0.09, 0.025, cd, cw * 0.5, 0.032, 0, MAT.coping, false);
      addBoxMesh(court, cw, 0.025, 0.07, 0, 0.032, 0, MAT.coping, false);

      // Wooden net posts + cross-hatched net
      addBoxMesh(court, 0.14, 2.35, 0.14, -cw * 0.5 - 0.3, 0.02, 0, MAT.cedar, true);
      addBoxMesh(court, 0.14, 2.35, 0.14, cw * 0.5 + 0.3, 0.02, 0, MAT.cedar, true);
      const net = new THREE.Mesh(new THREE.PlaneGeometry(cw + 0.48, 0.85), netMat);
      net.position.set(0, 1.82, 0);
      court.add(net);
      // Top tape line
      addBoxMesh(court, cw + 0.54, 0.07, 0.05, 0, 2.21, 0, MAT.coping, false);

      // Volleyball on court
      const ball = new THREE.Mesh(ballGeo, MAT.fabric);
      ball.position.set(idx === 1 ? 0.9 : -0.8, 0.18, idx === 2 ? -1.8 : 2.1);
      court.add(ball);

      // Spectator bench & beach umbrella on west edge facing ocean
      addBoxMesh(court, 0.52, 0.36, 2.4, -cw * 0.5 - 1.25, 0.03, 0, MAT.teak, false);
      addBoxMesh(court, 0.07, 1.9, 0.07, -cw * 0.5 - 1.25, 0.03, 2.2, MAT.cedar, false);
      const umb = new THREE.Mesh(canopyGeo, idx % 2 === 0 ? MAT.fabric : mats.umbrellaMuted);
      umb.position.set(-cw * 0.5 - 1.25, 2.02, 2.2);
      court.add(umb);

      group.add(court);
    });
  }

  function buildPalmTrees(THREE, group, MAT, mats) {
    const positions = [];
    const curve = getRoadCurve(THREE);
    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();

    // Along scenic coastal connecting road
    for (let i = 0; i < 10; i++) {
      const t = 0.06 + (i / 9) * 0.88;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      side.crossVectors(up, tan).normalize();
      positions.push({ x: pt.x + side.x * 4.4, z: pt.z + side.z * 4.4, s: 0.88 + (i % 3) * 0.11, ry: i * 1.1 });
      if (i % 2 === 0) {
        positions.push({ x: pt.x - side.x * 4.6, z: pt.z - side.z * 4.6, s: 0.82 + ((i + 1) % 3) * 0.12, ry: i * 2.3 });
      }
    }

    // Malibu beachfront avenue & Tiki Bar palms
    [112, 122, 131, 141, 152, 162, 170, 178].forEach((z, i) => {
      positions.push({ x: 54.4, z, s: 0.96 + (i % 3) * 0.12, ry: i * 1.4 });
      if (i % 2 === 1) {
        positions.push({ x: 64.2, z: z + 1.2, s: 1.0 + (i % 2) * 0.14, ry: i * 2.1 });
      }
    });

    // Central Beverly Hills Park corner accent palms (inside Block 1,1: x in [-11,15], z in [134,153])
    [[-8.5, 136.5], [12.5, 136.5], [-8.5, 150.5], [12.5, 150.5]].forEach(([x, z], i) => {
      positions.push({ x, z, s: 0.94 + (i % 2) * 0.14, ry: i * 0.85 });
    });

    // 3 InstancedMesh draw calls: curved trunks, lower fronds, upper fronds
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.28, 1.8, 0.08),
      new THREE.Vector3(0.55, 3.6, -0.06),
      new THREE.Vector3(0.72, 4.9, 0.0)
    ]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.14, 5, false);
    const frondGeo = new THREE.ConeGeometry(0.32, 2.25, 4);
    frondGeo.scale(1, 1, 0.25);
    frondGeo.translate(0, 1.08, 0);

    const trunkIM = new THREE.InstancedMesh(trunkGeo, MAT.trunk, positions.length);
    const frondsPerPalm = 6;
    const frondIM = new THREE.InstancedMesh(frondGeo, mats.palmFrond, positions.length * frondsPerPalm);
    trunkIM.castShadow = true;
    frondIM.castShadow = false;

    const dummy = new THREE.Object3D();
    let fIdx = 0;
    positions.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.ry, 0);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);

      // Tip of curved trunk in local coords: (0.72, 4.9, 0) rotated by ry & scaled by s
      const tipX = p.x + Math.cos(p.ry) * 0.72 * p.s;
      const tipZ = p.z - Math.sin(p.ry) * 0.72 * p.s;
      const tipY = 4.82 * p.s;

      for (let f = 0; f < frondsPerPalm; f++) {
        const angle = p.ry + (f / frondsPerPalm) * Math.PI * 2;
        const droop = f % 2 === 0 ? 1.18 : 0.92;
        dummy.position.set(tipX, tipY, tipZ);
        dummy.rotation.set(droop, angle, 0, 'YXZ');
        dummy.scale.set(p.s * 0.95, p.s * 0.95, p.s * 0.95);
        dummy.updateMatrix();
        frondIM.setMatrixAt(fIdx++, dummy.matrix);
      }
    });
    trunkIM.instanceMatrix.needsUpdate = true;
    frondIM.instanceMatrix.needsUpdate = true;
    group.add(trunkIM);
    group.add(frondIM);
  }

  function makeNetMaterial(THREE) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 64);
    g.strokeStyle = 'rgba(220, 216, 206, 0.78)';
    g.lineWidth = 2;
    for (let x = 0; x <= 128; x += 16) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke();
    }
    for (let y = 0; y <= 64; y += 16) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.9
    });
  }

  function build(THREE, ctx) {
    const { MAT, worldGroup } = ctx;
    const group = new THREE.Group();
    group.name = 'living-region';
    _flagMeshes = [];

    const mats = {
      asphalt: new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.92 }),
      curb: new THREE.MeshStandardMaterial({ color: 0x949088, roughness: 0.9 }),
      dash: new THREE.MeshStandardMaterial({ color: 0x9ea09b, roughness: 0.85 }),
      cartPath: new THREE.MeshStandardMaterial({ color: 0xb0a99b, roughness: 0.93 }),
      rough: new THREE.MeshStandardMaterial({ color: 0x3b4d38, roughness: 0.96 }),
      fairway: new THREE.MeshStandardMaterial({ color: 0x4b6344, roughness: 0.95 }),
      green: new THREE.MeshStandardMaterial({ color: 0x5c7d4d, roughness: 0.92 }),
      palmFrond: new THREE.MeshStandardMaterial({ color: 0x3d5538, roughness: 0.88, side: THREE.DoubleSide }),
      roofSlate: new THREE.MeshStandardMaterial({ color: 0x2b3136, roughness: 0.74 }),
      flowerBed: new THREE.MeshStandardMaterial({ color: 0x6c7c57, roughness: 0.94 }),
      flagRed: new THREE.MeshStandardMaterial({ color: 0x8f463b, roughness: 0.85 }),
      flagCream: new THREE.MeshStandardMaterial({ color: 0xdfd8c9, roughness: 0.85 }),
      umbrellaMuted: new THREE.MeshStandardMaterial({ color: 0x5a707a, roughness: 0.9 }),
      lantern: new THREE.MeshStandardMaterial({ color: 0xd9c293, emissive: 0xd4a96a, emissiveIntensity: 0.22, roughness: 0.45 }),
      net: makeNetMaterial(THREE)
    };

    // Coastline (sand, ocean, foam, boardwalk) and ground plane span both regions seamlessly from app.js
    buildRoadNetwork(THREE, group, MAT, mats);
    buildParks(THREE, group, MAT, mats);
    buildVolleyballCourts(THREE, group, MAT, mats);
    buildPalmTrees(THREE, group, MAT, mats);
    worldGroup.add(group);
    return group;
  }

  function update(dt, t) {
    // Subtle ocean-breeze wave on golf flagsticks (no fake decorative road traffic)
    for (let i = 0; i < _flagMeshes.length; i++) {
      const f = _flagMeshes[i];
      f.rotation.y = Math.sin((t || 0) * 2.1 + f.userData.phase) * 0.14;
    }
  }

  window.LivingRegion = {
    build,
    update,
    getRoadCurve,
    getLivingPlots,
    REGION_VIEWS
  };
})();
