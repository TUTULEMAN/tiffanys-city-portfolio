/* Living & Coast region builder for Tiffany's City (scenic road, golf course, parks, volleyball, palms, traffic) */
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

  const LIVING_PLOTS = [
    // 6 roadside houses flanking the scenic coastal connecting road (z = 62, 78, 93)
    {
      id: 'L1', region: 'living', district: 'residential', style: 'suburban',
      title: 'Cypress Bend Cottage', buildingType: 'Coastal Suburban Home', status: 'built',
      worldPos: { x: 20, z: 62 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Pitched-roof family home set back from the northern curve of the coastal road behind young cypress hedges.'
    },
    {
      id: 'L2', region: 'living', district: 'residential', style: 'house',
      title: 'Driftwood Lane House', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: 45, z: 62 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Warm limewashed home catching morning ocean breeze along the east side of the connecting drive.'
    },
    {
      id: 'L3', region: 'living', district: 'residential', style: 'courtyard',
      title: 'Olive Grove Courtyard', buildingType: 'Courtyard Residence', status: 'built',
      worldPos: { x: 16, z: 78 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Sheltered brick residence organized around a quiet garden court off the scenic bend.'
    },
    {
      id: 'L4', region: 'living', district: 'residential', style: 'suburban',
      title: 'Palms Edge Bungalow', buildingType: 'Coastal Suburban Home', status: 'built',
      worldPos: { x: 42, z: 78 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Relaxed two-story home with deep eaves, a covered porch, and sea-facing upper windows.'
    },
    {
      id: 'L5', region: 'living', district: 'residential', style: 'modern',
      title: 'Limestone Terrace Home', buildingType: 'Modern Villa', status: 'built',
      worldPos: { x: 10, z: 93 }, worldSize: { w: 8.4, d: 8.4 }, rotY: Math.PI / 2,
      description: 'Stepped travertine home framing long sunset views above the coastal gateway.'
    },
    {
      id: 'L6', region: 'living', district: 'residential', style: 'cabin',
      title: 'Cedar Bluff Study', buildingType: 'Timber Residence', status: 'built',
      worldPos: { x: 37, z: 93 }, worldSize: { w: 8.4, d: 8.4 }, rotY: -Math.PI / 2,
      description: 'Weathered cedar retreat poised near the fork toward the Malibu beachfront avenue.'
    },

    // 3 Beverly Hills estates
    {
      id: 'BH1', region: 'living', district: 'beverly', style: 'beverly',
      title: 'Belmont Ridge Estate', buildingType: 'Hillside Estate', status: 'built',
      worldPos: { x: -36, z: 120 }, worldSize: { w: 12.6, d: 12.6 }, rotY: -Math.PI / 2,
      description: 'Stucco and cedar estate featuring a gated motor court, lap pool, and cantilevered upper living wing.'
    },
    {
      id: 'BH2', region: 'living', district: 'beverly', style: 'beverly',
      title: 'Canyon Crest Villa', buildingType: 'Hillside Estate', status: 'built',
      worldPos: { x: -36, z: 142 }, worldSize: { w: 12.6, d: 12.6 }, rotY: -Math.PI / 2,
      description: 'Broad architectural compound wrapped in glass sliders, limestone terraces, and tall palms.'
    },
    {
      id: 'BH3', region: 'living', district: 'beverly', style: 'beverly',
      title: 'Sunset Laurel Manor', buildingType: 'Hillside Estate', status: 'built',
      worldPos: { x: -36, z: 166 }, worldSize: { w: 12.6, d: 12.6 }, rotY: -Math.PI / 2,
      description: 'Private south-loop estate opening onto a sheltered reflecting pool and shaded cedar loggia.'
    },

    // 2 Suburban homes flanking the West Park
    {
      id: 'SR1', region: 'living', district: 'residential', style: 'suburban',
      title: 'Sycamore Park House', buildingType: 'Suburban Home', status: 'built',
      worldPos: { x: -20, z: 120 }, worldSize: { w: 9.6, d: 9.6 }, rotY: Math.PI,
      description: 'Classic neighborhood home overlooking the north lawn and gazebo pond of the West Park.'
    },
    {
      id: 'SR2', region: 'living', district: 'residential', style: 'suburban',
      title: 'Fairway Meadow Home', buildingType: 'Suburban Home', status: 'built',
      worldPos: { x: -20, z: 166 }, worldSize: { w: 9.6, d: 9.6 }, rotY: 0,
      description: 'Light-filled family home steps from the south loop and coastal golf fairways.'
    },

    // 1 Golf Clubhouse
    {
      id: 'GC1', region: 'living', district: 'golf', style: 'clubhouse',
      title: 'Coastal Links Clubhouse', buildingType: 'Golf Pavilion', status: 'built',
      worldPos: { x: 2, z: 112 }, worldSize: { w: 12.0, d: 7.4 }, rotY: 0,
      description: 'Low-slung stone and cedar golf pavilion with a wraparound veranda overlooking the first tee and pond.'
    },

    // 4 Malibu beach houses + 2 Tiki Bars along the oceanfront
    {
      id: 'MB1', region: 'living', district: 'beach', style: 'malibu',
      title: 'North Cove Beach House', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 118 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Stilted oceanfront home with sliding glass walls, teak deck, and direct stair access to the sand.'
    },
    {
      id: 'TK1', region: 'living', district: 'beach', style: 'tikibar',
      title: 'Driftwood Tiki Bar', buildingType: 'Coastal Tiki Bar', status: 'built',
      worldPos: { x: 59.5, z: 127 }, worldSize: { w: 6.2, d: 6.2 }, rotY: Math.PI / 2,
      description: 'Elevated boardwalk bar with layered thatched roof, bamboo posts, surfboard rack, and sunset lanterns.'
    },
    {
      id: 'MB2', region: 'living', district: 'beach', style: 'malibu',
      title: 'Tide Line Residence', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 136 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Weathered timber coastal house hovering lightly above the dune line with wide sea views.'
    },
    {
      id: 'MB3', region: 'living', district: 'beach', style: 'malibu',
      title: 'Salt Air Pavilion', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 158 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Breezy minimalist beach house featuring warm cedar soffits and glass deck railings.'
    },
    {
      id: 'TK2', region: 'living', district: 'beach', style: 'tikibar',
      title: 'Palm Shade Tiki Bar', buildingType: 'Coastal Tiki Bar', status: 'built',
      worldPos: { x: 59.5, z: 166 }, worldSize: { w: 6.2, d: 6.2 }, rotY: Math.PI / 2,
      description: 'Open-air seaside hangout beside the south volleyball courts with curved counter seating.'
    },
    {
      id: 'MB4', region: 'living', district: 'beach', style: 'malibu',
      title: 'South Point Beach House', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 174 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'End-of-avenue oceanfront retreat looking across the surf and southern horizon.'
    },
    {
      id: 'L7', region: 'living', district: 'residential', style: 'house',
      title: 'Seabreeze Corner Home', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: 4.5, z: 78 }, worldSize: { w: 8.2, d: 8.2 }, rotY: Math.PI / 2,
      description: 'Roadside coastal gable house tucked west of Olive Grove Courtyard.'
    },
    {
      id: 'L8', region: 'living', district: 'residential', style: 'suburban',
      title: 'Lantern Grove House', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: 48, z: 93 }, worldSize: { w: 8.2, d: 8.2 }, rotY: -Math.PI / 2,
      description: 'Family residence overlooking the eastern dune shoulder of the parkway.'
    },
    {
      id: 'BH4', region: 'living', district: 'beverly', style: 'beverly',
      title: 'Laurel Canyon Estate', buildingType: 'Hillside Estate', status: 'built',
      worldPos: { x: -36, z: 192.5 }, worldSize: { w: 12.6, d: 12.6 }, rotY: Math.PI,
      description: 'South-west gated villa with travertine courtyard, pergola, and lap pool.'
    },
    {
      id: 'SR3', region: 'living', district: 'residential', style: 'suburban',
      title: 'Acacia Court Home', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: -20, z: 191.5 }, worldSize: { w: 9.4, d: 9.4 }, rotY: Math.PI,
      description: 'Quiet cul-de-sac suburban home with dormer roof and cedar fence.'
    },
    {
      id: 'SR4', region: 'living', district: 'residential', style: 'courtyard',
      title: 'Sunnyside Terrace House', buildingType: 'Courtyard Residence', status: 'built',
      worldPos: { x: -2, z: 191.5 }, worldSize: { w: 9.4, d: 9.4 }, rotY: Math.PI,
      description: 'Courtyard residence facing the southern rim of the coastal golf course.'
    },
    {
      id: 'SR5', region: 'living', district: 'residential', style: 'suburban',
      title: 'Coastal Pine Cottage', buildingType: 'Single-Family Home', status: 'built',
      worldPos: { x: 18, z: 191.5 }, worldSize: { w: 9.4, d: 9.4 }, rotY: Math.PI,
      description: 'Two-story family residence overlooking the south golf green.'
    },
    {
      id: 'GV1', region: 'living', district: 'golf', style: 'modern',
      title: 'Fairway Glass Villa', buildingType: 'Golf Overlook Residence', status: 'built',
      worldPos: { x: -10, z: 112 }, worldSize: { w: 9.6, d: 7.4 }, rotY: 0,
      description: 'Terraced stone and glass villa perched beside the first fairway.'
    },
    {
      id: 'GV2', region: 'living', district: 'golf', style: 'courtyard',
      title: 'Putting Green Pavilion', buildingType: 'Golf Overlook Residence', status: 'built',
      worldPos: { x: 18, z: 112 }, worldSize: { w: 9.6, d: 7.4 }, rotY: 0,
      description: 'Warm brick courtyard residence tucked along the north links walk.'
    },
    {
      id: 'MB5', region: 'living', district: 'beach', style: 'malibu',
      title: 'Horizon Deck House', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 147 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Oceanfront stilted Malibu home with rooftop solar rack and louvers.'
    },
    {
      id: 'MB6', region: 'living', district: 'beach', style: 'malibu',
      title: 'Pelican Cove Villa', buildingType: 'Malibu Beach House', status: 'built',
      worldPos: { x: 59.5, z: 183 }, worldSize: { w: 7.2, d: 7.4 }, rotY: Math.PI / 2,
      description: 'Southernmost beachfront villa framing sweeping Pacific horizon light.'
    }
  ];

  let _roadCurve = null;
  let _loopCurve = null;
  let _roadCars = [];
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

    // Straight Living & Coast avenues: north gateway (z=106), south loop (z=182), west Beverly (x=-46), east Malibu (x=51)
    const straightSegments = [
      { x: 2.5, z: 106, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // x: -46..51
      { x: 2.5, z: 182, w: 97 + ROAD_WIDTH, d: ROAD_WIDTH, dir: 'x' },     // x: -46..51
      { x: -46, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' },     // z: 106..182
      { x: 51, z: 144, w: ROAD_WIDTH, d: 76 + ROAD_WIDTH, dir: 'z' }       // z: 106..182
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

    // Instanced dashes on straight loop roads
    const straightDashes = [];
    for (let x = -42; x <= 48; x += 3.6) {
      straightDashes.push({ x, z: 106, ry: Math.PI / 2 });
      straightDashes.push({ x, z: 182, ry: Math.PI / 2 });
    }
    for (let z = 110; z <= 178; z += 3.6) {
      straightDashes.push({ x: -46, z, ry: 0 });
      straightDashes.push({ x: 51, z, ry: 0 });
    }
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
    // 1. West Park at (-20, 143): gazebo, pond, benches, trees
    const westPark = new THREE.Group();
    westPark.position.set(-20, 0, 143);
    const wLawn = new THREE.Mesh(new THREE.PlaneGeometry(15, 22), mats.fairway);
    wLawn.rotation.x = -Math.PI * 0.5;
    wLawn.position.set(0, 0.036, 0);
    wLawn.receiveShadow = true;
    westPark.add(wLawn);

    // Small park pond + coping
    const wRim = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.05, 20), MAT.stone);
    wRim.rotation.x = -Math.PI * 0.5;
    wRim.position.set(0, 0.055, 3.8);
    westPark.add(wRim);
    const wPond = new THREE.Mesh(new THREE.CircleGeometry(2.65, 20), MAT.water);
    wPond.rotation.x = -Math.PI * 0.5;
    wPond.position.set(0, 0.05, 3.8);
    westPark.add(wPond);

    // Hexagonal gazebo
    const gBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.35, 0.24, 6), MAT.stone);
    gBase.position.set(0, 0.12, -3.5);
    gBase.receiveShadow = true;
    westPark.add(gBase);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addBoxMesh(westPark, 0.14, 2.1, 0.14, Math.cos(a) * 1.85, 0.24, -3.5 + Math.sin(a) * 1.85, MAT.cedar, true);
    }
    const gRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.35, 6), mats.roofSlate);
    gRoof.position.set(0, 2.95, -3.5);
    gRoof.castShadow = true;
    westPark.add(gRoof);

    // Park benches
    [-4.6, 4.6].forEach((bx) => {
      addBoxMesh(westPark, 0.52, 0.34, 1.55, bx, 0.04, 0.2, MAT.teak, false);
      addBoxMesh(westPark, 0.08, 0.42, 1.55, bx > 0 ? bx + 0.22 : bx - 0.22, 0.32, 0.2, MAT.cedar, false);
    });
    group.add(westPark);

    // 2. East Park at (42, 143): shaded pergola, benches, flower beds
    const eastPark = new THREE.Group();
    eastPark.position.set(42, 0, 143);
    const eLawn = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), mats.fairway);
    eLawn.rotation.x = -Math.PI * 0.5;
    eLawn.position.set(0, 0.036, 0);
    eLawn.receiveShadow = true;
    eastPark.add(eLawn);

    // Pergola pad and timber frame
    addBoxMesh(eastPark, 5.2, 0.12, 6.4, 0, 0.02, 0, MAT.stone, false);
    [[-2.2, -2.8], [2.2, -2.8], [-2.2, 2.8], [2.2, 2.8]].forEach(([px, pz]) => {
      addBoxMesh(eastPark, 0.18, 2.45, 0.18, px, 0.14, pz, MAT.cedar, true);
    });
    for (let i = -2; i <= 2; i++) {
      addBoxMesh(eastPark, 5.0, 0.14, 0.14, 0, 2.58, i * 1.25, MAT.teak, false);
    }
    // Benches inside pergola
    addBoxMesh(eastPark, 0.55, 0.36, 2.0, -1.2, 0.14, 0, MAT.teak, false);
    addBoxMesh(eastPark, 0.55, 0.36, 2.0, 1.2, 0.14, 0, MAT.teak, false);

    // Muted coastal flower beds
    [-6.2, 6.2].forEach((fz) => {
      addBoxMesh(eastPark, 4.4, 0.22, 1.6, 0, 0.04, fz, MAT.stone, false);
      addBoxMesh(eastPark, 3.9, 0.18, 1.1, 0, 0.24, fz, mats.flowerBed, false);
    });
    group.add(eastPark);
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

    // Beverly Hills palms
    [112, 128, 134, 150, 156, 174].forEach((z, i) => {
      positions.push({ x: -42.5, z, s: 0.98 + (i % 2) * 0.16, ry: i * 0.9 });
      positions.push({ x: -28.5, z, s: 0.92 + (i % 3) * 0.1, ry: i * 1.7 });
    });

    // Malibu beachfront avenue & Tiki Bar palms
    [112, 122, 131, 141, 152, 162, 170, 178].forEach((z, i) => {
      positions.push({ x: 54.4, z, s: 0.96 + (i % 3) * 0.12, ry: i * 1.4 });
      if (i % 2 === 1) {
        positions.push({ x: 64.2, z: z + 1.2, s: 1.0 + (i % 2) * 0.14, ry: i * 2.1 });
      }
    });

    // West & East Park accent palms
    [[-26, 135], [-14, 135], [-26, 151], [-14, 151], [38, 136], [46, 136], [38, 150], [46, 150]].forEach(([x, z], i) => {
      positions.push({ x, z, s: 0.92 + (i % 2) * 0.14, ry: i * 0.85 });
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

  function buildTrafficCars(THREE, group, MAT) {
    const bodyGeo = new THREE.BoxGeometry(1.05, 0.42, 2.05);
    const cabinGeo = new THREE.BoxGeometry(0.88, 0.34, 1.05);
    const wheelGeo = new THREE.BoxGeometry(0.18, 0.24, 0.36);

    const palette = [0x3d4852, 0x6b6f6a, 0x9e9b93, 0x2c363f, 0x7c5c4e, 0x4b5c51];
    const loopPts = [
      new THREE.Vector3(16, 0, 106),
      new THREE.Vector3(-46, 0, 106),
      new THREE.Vector3(-46, 0, 182),
      new THREE.Vector3(51, 0, 182),
      new THREE.Vector3(51, 0, 106)
    ];
    _loopCurve = new THREE.CatmullRomCurve3(loopPts, true, 'catripetal', 0.08);

    const connector = getRoadCurve(THREE);
    _roadCars = [];

    for (let i = 0; i < 8; i++) {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.52, metalness: 0.25 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.34;
      body.castShadow = true;
      car.add(body);

      const cabin = new THREE.Mesh(cabinGeo, MAT.glass);
      cabin.position.set(0, 0.66, -0.1);
      car.add(cabin);

      [[-0.5, 0.14, 0.6], [0.5, 0.14, 0.6], [-0.5, 0.14, -0.6], [0.5, 0.14, -0.6]].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, MAT.darkSteel);
        w.position.set(wx, wy, wz);
        car.add(w);
      });

      const isLoop = i >= 3;
      const laneOffset = i % 2 === 0 ? 1.05 : -1.05;
      _roadCars.push({
        mesh: car,
        curve: isLoop ? _loopCurve : connector,
        isLoop,
        t: isLoop ? (i - 3) / 5 : i / 3,
        dir: i % 2 === 0 ? 1 : -1,
        speed: isLoop ? 0.022 + (i % 3) * 0.004 : 0.068 + (i % 2) * 0.015,
        laneOffset
      });
      group.add(car);
    }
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
    buildGolfCourse(THREE, group, MAT, mats);
    buildParks(THREE, group, MAT, mats);
    buildVolleyballCourts(THREE, group, MAT, mats);
    buildPalmTrees(THREE, group, MAT, mats);
    buildTrafficCars(THREE, group, MAT);

    worldGroup.add(group);
    return group;
  }

  function update(dt, t) {
    const safeDt = Math.min(dt || 0, 0.08);
    const up = { x: 0, y: 1, z: 0 };

    for (let i = 0; i < _roadCars.length; i++) {
      const c = _roadCars[i];
      if (c.isLoop) {
        c.t = (c.t + c.dir * c.speed * safeDt + 1) % 1;
      } else {
        c.t += c.dir * c.speed * safeDt;
        if (c.t > 0.98) { c.t = 0.98; c.dir = -1; }
        if (c.t < 0.02) { c.t = 0.02; c.dir = 1; }
      }
      const pt = c.curve.getPointAt(c.t);
      const tan = c.curve.getTangentAt(c.t);
      const tx = tan.x * c.dir;
      const tz = tan.z * c.dir;
      const len = Math.hypot(tx, tz) || 1;
      const nx = tx / len;
      const nz = tz / len;
      // Right-hand perpendicular vector from up x tan
      const sx = up.y * nz;
      const sz = -up.y * nx;
      c.mesh.position.set(pt.x + sx * c.laneOffset, 0.06, pt.z + sz * c.laneOffset);
      c.mesh.rotation.y = Math.atan2(nx, nz);
    }

    // Subtle ocean-breeze wave on golf flagsticks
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
