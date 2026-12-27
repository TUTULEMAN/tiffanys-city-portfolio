/* Tiffany's City: Instanced street furniture, streetlights, coastal props, and landscaped buffer parks */
(function (global) {
  'use strict';

  function buildCityProps(THREE, ctx, data) {
    const { MAT, addBox, addSmallShrub, gridToWorld, TILE, worldGroup } = ctx;
    const cols = (data.grid && data.grid.cols) || 48;
    const rows = (data.grid && data.grid.rows) || 36;
    const roadRows = (data.grid && data.grid.roadRows) || [];
    const roadCols = (data.grid && data.grid.roadCols) || [];
    const roadMaxCol = Math.max(...roadCols);
    const parks = (data.grid && data.grid.parks) || [];

    const propGroup = new THREE.Group();
    worldGroup.add(propGroup);

    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.45, metalness: 0.55 });
    const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xebe0c7, emissive: 0xd9be8a, emissiveIntensity: 0.35, roughness: 0.3 });
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x735940, roughness: 0.88 });
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.96 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xd1ccc2, roughness: 0.88 });
    const sculptureMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.42, metalness: 0.5 });

    // --- 1. Landscaped Central Buffer Parks ---
    const parkTrunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.1, 6);
    const parkCanopyGeoA = new THREE.DodecahedronGeometry(1.15, 0);
    const parkCanopyGeoB = new THREE.DodecahedronGeometry(0.95, 0);
    parks.forEach((pk) => {
      const g = new THREE.Group();
      const center = gridToWorld(pk.gx + pk.w * 0.5, pk.gy + pk.h * 0.5);
      g.position.set(center.x, 0, center.z);
      const pw = pk.w * TILE;
      const pd = pk.h * TILE;

      // Soft turf lawn raised cleanly above ground
      addBox(g, pw - 0.16, 0.1, pd - 0.16, 0, 0, 0, MAT.lawnBright, false, true);

      // Perimeter limestone curb border
      addBox(g, pw - 0.1, 0.14, 0.22, 0, 0, -pd * 0.5 + 0.14, MAT.coping, false);
      addBox(g, pw - 0.1, 0.14, 0.22, 0, 0, pd * 0.5 - 0.14, MAT.coping, false);
      addBox(g, 0.22, 0.14, pd - 0.1, -pw * 0.5 + 0.14, 0, 0, MAT.coping, false);
      addBox(g, 0.22, 0.14, pd - 0.1, pw * 0.5 - 0.14, 0, 0, MAT.coping, false);

      // Crossed gravel walking paths
      addBox(g, pw - 0.5, 0.04, 1.35, 0, 0.1, 0, gravelMat, false, true);
      addBox(g, 1.35, 0.04, pd - 0.5, 0, 0.1, 0, gravelMat, false, true);

      if (pk.kind === 'pond') {
        // Central limestone plaza & reflecting pond
        addBox(g, 7.6, 0.06, 6.2, 0, 0.1, 0, plazaMat, false, true);
        addBox(g, 5.4, 0.14, 3.8, 0, 0.12, 0, MAT.coping, false, true);
        addBox(g, 4.9, 0.16, 3.3, 0, 0.12, 0, MAT.poolWater, false, true);
        // Subtle architectural fountain plinth
        addBox(g, 0.65, 0.65, 0.65, 0, 0.22, 0, MAT.whiteConcrete, true, true);
        const jet = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.72, 6),
          new THREE.MeshStandardMaterial({ color: 0xd8e0e6, roughness: 0.4, transparent: true, opacity: 0.65 })
        );
        jet.position.set(0, 1.15, 0);
        g.add(jet);

        // Timber benches facing the reflecting pond
        [[-3.2, 0, Math.PI * 0.5], [3.2, 0, -Math.PI * 0.5], [0, 2.6, Math.PI], [0, -2.6, 0]].forEach(([bx, bz, rot]) => {
          const b = new THREE.Group();
          b.position.set(bx, 0.16, bz);
          b.rotation.y = rot;
          addBox(b, 1.5, 0.08, 0.42, 0, 0.34, 0, benchWoodMat, false);
          addBox(b, 1.5, 0.32, 0.07, 0, 0.4, -0.18, benchWoodMat, false);
          addBox(b, 0.08, 0.34, 0.38, -0.62, 0, 0, lampPoleMat, false);
          addBox(b, 0.08, 0.34, 0.38, 0.62, 0, 0, lampPoleMat, false);
          g.add(b);
        });
      } else {
        // South sculpture & timber pergola garden
        addBox(g, 6.4, 0.06, 5.4, 0, 0.1, 0, plazaMat, false, true);
        // Pergola columns and beams
        const pgW = 4.6, pgD = 3.2;
        [[-pgW * 0.5, -pgD * 0.5], [pgW * 0.5, -pgD * 0.5], [-pgW * 0.5, pgD * 0.5], [pgW * 0.5, pgD * 0.5]].forEach(([px, pz]) => {
          addBox(g, 0.18, 2.8, 0.18, px, 0.16, pz, MAT.darkSteel, true, true);
        });
        for (let sx = -pgW * 0.5; sx <= pgW * 0.5 + 0.01; sx += 0.575) {
          addBox(g, 0.09, 0.14, pgD + 0.5, sx, 2.96, 0, benchWoodMat, false);
        }
        // Minimalist geometric park sculpture
        addBox(g, 1.1, 0.45, 1.1, 0, 0.16, 0, MAT.coping, true, true);
        const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), sculptureMat);
        knot.position.set(0, 1.32, 0);
        knot.rotation.set(0.35, 0.5, 0.25);
        knot.castShadow = true;
        g.add(knot);
      }

      // Corner park shade trees and hedges (shared geometries, zero shadow cost)
      const corners = [
        [-pw * 0.34, -pd * 0.33], [pw * 0.34, -pd * 0.33],
        [-pw * 0.34, pd * 0.33], [pw * 0.34, pd * 0.33],
        [-pw * 0.2, -pd * 0.36], [pw * 0.2, pd * 0.36],
      ];
      corners.forEach(([tx, tz], i) => {
        const trunk = new THREE.Mesh(parkTrunkGeo, MAT.trunk);
        trunk.position.set(tx, 0.65, tz);
        g.add(trunk);
        const canopy = new THREE.Mesh(i % 2 === 0 ? parkCanopyGeoA : parkCanopyGeoB, i % 2 === 0 ? MAT.oak : MAT.pineMid);
        canopy.position.set(tx, 1.85, tz);
        canopy.castShadow = false;
        g.add(canopy);
        addSmallShrub(g, tx + (i % 2 === 0 ? 1.1 : -1.1), 0.1, tz, 0.38, MAT.pineDark);
      });

      propGroup.add(g);
    });

    // --- 2. Instanced Streetlights along Avenues & Intersections (3 draw calls total!) ---
    const lampPositions = [];
    for (const ry of roadRows) {
      for (let cx = 2; cx <= roadMaxCol; cx += 4) {
        const p = gridToWorld(cx + 0.5, ry + 0.08);
        lampPositions.push({ x: p.x, z: p.z, ry: 0 });
        if (cx % 8 === 2) {
          const p2 = gridToWorld(cx + 0.5, ry + 0.92);
          lampPositions.push({ x: p2.x, z: p2.z, ry: Math.PI });
        }
      }
    }
    // Add boardwalk coastal lamps
    const sandStartX = (roadMaxCol + 0.8 - cols * 0.5) * TILE;
    for (let z = -rows * TILE * 0.42; z <= rows * TILE * 0.42; z += 9.5) {
      lampPositions.push({ x: sandStartX + 0.1, z, ry: -Math.PI * 0.5 });
    }

    const dummy = new THREE.Object3D();
    const poleIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.065, 2.25, 6), lampPoleMat, lampPositions.length);
    const armIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.06, 0.52), lampPoleMat, lampPositions.length);
    const bulbIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), lampBulbMat, lampPositions.length);

    lampPositions.forEach((lp, i) => {
      dummy.position.set(lp.x, 1.12, lp.z);
      dummy.rotation.set(0, lp.ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleIM.setMatrixAt(i, dummy.matrix);

      const ox = Math.sin(lp.ry) * 0.22;
      const oz = Math.cos(lp.ry) * 0.22;
      dummy.position.set(lp.x + ox, 2.24, lp.z + oz);
      dummy.updateMatrix();
      armIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x + ox * 1.6, 2.19, lp.z + oz * 1.6);
      dummy.updateMatrix();
      bulbIM.setMatrixAt(i, dummy.matrix);
    });
    [poleIM, armIM, bulbIM].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      propGroup.add(im);
    });

    // --- 3. Instanced Sidewalk Benches & Concrete Planters ---
    const benchPositions = [];
    const planterPositions = [];
    for (const ry of roadRows) {
      for (const cx of roadCols) {
        if (cx >= roadMaxCol) continue;
        const corner = gridToWorld(cx + 1.45, ry - 0.14);
        benchPositions.push({ x: corner.x, z: corner.z, ry: 0 });
        const planter = gridToWorld(cx - 0.22, ry + 1.18);
        planterPositions.push({ x: planter.x, z: planter.z });
      }
    }

    const bSeatIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.08, 0.36), benchWoodMat, benchPositions.length);
    const bLegIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.28, 0.32), lampPoleMat, benchPositions.length);
    benchPositions.forEach((bp, i) => {
      dummy.rotation.set(0, bp.ry, 0);
      dummy.position.set(bp.x, 0.3, bp.z);
      dummy.updateMatrix();
      bSeatIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(bp.x, 0.14, bp.z);
      dummy.updateMatrix();
      bLegIM.setMatrixAt(i, dummy.matrix);
    });
    [bSeatIM, bLegIM].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      propGroup.add(im);
    });

    const pBoxIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), MAT.coping, planterPositions.length);
    const pBushIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.36, 0), MAT.pineMid, planterPositions.length);
    planterPositions.forEach((pp, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(pp.x, 0.21, pp.z);
      dummy.updateMatrix();
      pBoxIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(pp.x, 0.6, pp.z);
      dummy.updateMatrix();
      pBushIM.setMatrixAt(i, dummy.matrix);
    });
    [pBoxIM, pBushIM].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      propGroup.add(im);
    });

    // --- 4. Coastal Beach Umbrellas along the sand ---
    const uConeMatA = new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.94 });
    const uConeMatB = new THREE.MeshStandardMaterial({ color: 0x5c6e78, roughness: 0.94 });
    const uGeo = new THREE.ConeGeometry(1.15, 0.45, 8);
    for (let i = 0; i < 10; i++) {
      const uz = -rows * TILE * 0.36 + i * (rows * TILE * 0.08);
      const ux = sandStartX + 7.5 + (i % 2) * 3.8;
      addBox(propGroup, 0.06, 1.55, 0.06, ux, 0, uz, lampPoleMat, false);
      const cone = new THREE.Mesh(uGeo, i % 2 === 0 ? uConeMatA : uConeMatB);
      cone.position.set(ux, 1.65, uz);
      propGroup.add(cone);
    }

    // --- 5. Minimalist Glass & Timber Transit Shelters along Main Avenues ---
    const shelterGlass = new THREE.MeshStandardMaterial({ color: 0x7c909c, roughness: 0.25, metalness: 0.2, transparent: true, opacity: 0.42 });
    [
      { gx: 12.2, gy: 9.02, ry: 0 },
      { gx: 19.2, gy: 9.02, ry: 0 },
      { gx: 31.4, gy: 15.02, ry: 0 },
      { gx: 24.4, gy: 21.02, ry: 0 },
    ].forEach((st) => {
      const sg = new THREE.Group();
      const sp = gridToWorld(st.gx, st.gy);
      sg.position.set(sp.x, 0.06, sp.z);
      sg.rotation.y = st.ry;
      addBox(sg, 2.2, 0.09, 0.95, 0, 1.55, 0, lampPoleMat, false);
      addBox(sg, 2.08, 0.05, 0.85, 0, 1.5, 0, benchWoodMat, false);
      addBox(sg, 2.1, 1.5, 0.04, 0, 0, -0.42, shelterGlass, false);
      addBox(sg, 0.08, 1.55, 0.08, -1.0, 0, -0.4, lampPoleMat, false);
      addBox(sg, 0.08, 1.55, 0.08, 1.0, 0, -0.4, lampPoleMat, false);
      addBox(sg, 1.35, 0.07, 0.34, 0, 0.36, -0.2, benchWoodMat, false);
      propGroup.add(sg);
    });

    // --- 6. Quiet Offshore Sailboats along the Coastline ---
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.72 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xebe8e1, roughness: 0.88, side: THREE.DoubleSide });
    const sailGeo = new THREE.ConeGeometry(0.95, 3.2, 3);
    [
      { dx: 34, z: -26, ry: 0.45, s: 1.0 },
      { dx: 48, z: 12, ry: -0.35, s: 1.18 },
      { dx: 40, z: 34, ry: 0.2, s: 0.85 },
    ].forEach((b) => {
      const bg = new THREE.Group();
      bg.position.set(sandStartX + b.dx, 0.08, b.z);
      bg.rotation.y = b.ry;
      bg.scale.setScalar(b.s);
      addBox(bg, 1.0, 0.42, 3.1, 0, 0, 0, hullMat, false);
      addBox(bg, 0.06, 3.3, 0.06, 0, 0.36, 0.15, lampPoleMat, false);
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.scale.set(0.18, 1, 0.9);
      sail.position.set(0, 2.05, -0.25);
      bg.add(sail);
      propGroup.add(bg);
    });
  }

  global.CityProps = { buildCityProps };
})(window);
