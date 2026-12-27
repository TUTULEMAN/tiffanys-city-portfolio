/* Tiffany's City: 3D Property Guide character & interactive Interior Room Tour (1st & 3rd person) */
(function (global) {
  'use strict';

  function makeFloorTexture(kind) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    if (kind === 'stone') {
      g.fillStyle = '#c8c2b6';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(70,64,54,0.22)';
      g.lineWidth = 2;
      for (let i = 0; i <= 256; i += 64) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
      }
    } else {
      g.fillStyle = '#8d7254';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        g.fillStyle = y % 64 === 0 ? 'rgba(255,244,225,0.08)' : 'rgba(40,28,16,0.1)';
        g.fillRect(0, y, 256, 30);
        g.fillStyle = '#604a34';
        g.fillRect(0, y + 30, 256, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast = false) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h * 0.5, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // Stylized architectural scale-figure Property Guide who steps out of the door
  function createGuideFigure(THREE) {
    const g = new THREE.Group();
    const coat = new THREE.MeshStandardMaterial({ color: 0x2b3630, roughness: 0.8 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9b89c, roughness: 0.85 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x232629, roughness: 0.9 });
    const roll = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.88 });

    // Legs
    addBox(g, 0.16, 0.62, 0.16, -0.1, 0, 0, pants, true);
    addBox(g, 0.16, 0.62, 0.16, 0.1, 0, 0, pants, true);
    // Torso / architect coat
    addBox(g, 0.44, 0.68, 0.26, 0, 0.62, 0, coat, true);
    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skin);
    head.position.set(0, 1.5, 0);
    head.castShadow = true;
    g.add(head);
    // Carrying a rolled architectural drawing tube
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 8), roll);
    tube.position.set(0.3, 0.92, 0.12);
    tube.rotation.z = 0.28;
    tube.rotation.x = 0.2;
    g.add(tube);

    return g;
  }

  // Build a calm, richly furnished 3D Interior Room at origin (isolated scene)
  function buildInteriorScene(THREE, plot) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x283036);

    const hemi = new THREE.HemisphereLight(0xd9e1e6, 0x3b352d, 0.72);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xefe6d6, 1.05);
    key.position.set(8, 12, 9);
    scene.add(key);
    const pendantGlow = new THREE.PointLight(0xffe1b0, 0.75, 18);
    pendantGlow.position.set(0, 3.6, -0.6);
    scene.add(pendantGlow);

    const isModernStone = plot.style === 'modern' || plot.style === 'pavilion' || plot.style === 'tower' || plot.style === 'skyscraper';
    const isCommercial = plot.style === 'tower' || plot.style === 'skyscraper' || plot.style === 'pavilion';

    const floorMat = new THREE.MeshStandardMaterial({ map: makeFloorTexture(isModernStone ? 'stone' : 'wood'), roughness: 0.82 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.92 });
    const accentWallMat = new THREE.MeshStandardMaterial({ color: plot.style === 'courtyard' ? 0x7f463b : plot.style === 'beach' ? 0xb5afa3 : 0x5c6466, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x785b3f, roughness: 0.82 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.55 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.95 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.98 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7892a1, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.35 });
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x364d36, roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x9c8d73, roughness: 0.4, metalness: 0.6 });

    const W = 12, D = 10, H = 4.2;

    // Floor & low baseboard
    addBox(scene, W, 0.2, D, 0, -0.2, 0, floorMat);
    // Back wall + left wall (keep front & right open for clean dollhouse 3rd-person view)
    addBox(scene, W, H, 0.22, 0, 0, -D * 0.5, accentWallMat);
    addBox(scene, 0.22, H, D, -W * 0.5, 0, 0, wallMat);
    // Large floor-to-ceiling window opening along right wall
    addBox(scene, 0.14, 0.45, D, W * 0.5, 0, 0, wallMat);
    addBox(scene, 0.14, 0.55, D, W * 0.5, H - 0.55, 0, wallMat);
    addBox(scene, 0.06, H - 1.0, D - 0.4, W * 0.5, 0.45, 0, glassMat);
    for (let z = -3.6; z <= 3.6; z += 2.4) {
      addBox(scene, 0.12, H - 1.0, 0.08, W * 0.5, 0.45, z, darkMat);
    }

    // Framed minimalist architectural artwork on back wall
    addBox(scene, 2.4, 1.5, 0.06, -1.8, 1.85, -D * 0.5 + 0.16, darkMat);
    addBox(scene, 2.2, 1.3, 0.07, -1.8, 1.95, -D * 0.5 + 0.17, new THREE.MeshStandardMaterial({ color: 0xd8d1c2, roughness: 0.9 }));

    // Woven area rug
    addBox(scene, 5.2, 0.04, 3.8, -1.6, 0.01, 0.9, rugMat);

    // Living area sofa, armchair, coffee table
    addBox(scene, 3.4, 0.42, 1.05, -1.8, 0.04, -0.5, fabricMat);
    addBox(scene, 3.4, 0.46, 0.24, -1.8, 0.46, -0.9, fabricMat);
    addBox(scene, 0.22, 0.36, 1.05, -3.4, 0.34, -0.5, fabricMat);
    addBox(scene, 0.22, 0.36, 1.05, -0.2, 0.34, -0.5, fabricMat);
    // Coffee table
    addBox(scene, 1.65, 0.08, 0.9, -1.8, 0.34, 1.25, woodMat);
    addBox(scene, 0.1, 0.34, 0.1, -2.4, 0, 1.25, darkMat);
    addBox(scene, 0.1, 0.34, 0.1, -1.2, 0, 1.25, darkMat);

    // Sculptural indoor potted plant
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.9 }));
    pot.position.set(4.5, 0.27, -3.6);
    scene.add(pot);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), plantMat);
    leaf.position.set(4.5, 1.05, -3.6);
    scene.add(leaf);

    if (isCommercial) {
      // Studio drafting table / conference table & bookshelves
      addBox(scene, 3.8, 0.12, 1.6, 2.6, 0.72, -1.2, woodMat);
      [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]].forEach(([dx, dz]) => {
        addBox(scene, 0.09, 0.72, 0.09, 2.6 + dx, 0, -1.2 + dz, darkMat);
      });
      // Architectural bookcase along left wall
      addBox(scene, 0.45, 2.8, 3.8, -W * 0.5 + 0.38, 0, -1.2, woodMat);
      for (let sy = 0.6; sy <= 2.4; sy += 0.6) {
        addBox(scene, 0.48, 0.06, 3.82, -W * 0.5 + 0.38, sy, -1.2, darkMat);
      }
    } else {
      // Kitchen island with countertop & 3 stools
      addBox(scene, 3.2, 0.92, 1.15, 2.8, 0, -2.1, darkMat);
      addBox(scene, 3.36, 0.09, 1.3, 2.8, 0.92, -2.1, new THREE.MeshStandardMaterial({ color: 0xe3dfd6, roughness: 0.55 }));
      [1.8, 2.8, 3.8].forEach((sx) => {
        addBox(scene, 0.38, 0.07, 0.38, sx, 0.62, -1.25, woodMat);
        addBox(scene, 0.06, 0.62, 0.06, sx, 0, -1.25, darkMat);
      });
      // Hanging brass pendant lamps above island
      [2.1, 3.5].forEach((px) => {
        addBox(scene, 0.03, 1.4, 0.03, px, 2.8, -2.1, darkMat);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 12), brassMat);
        shade.position.set(px, 2.7, -2.1);
        scene.add(shade);
      });
      // Dining table & chairs
      addBox(scene, 2.4, 0.09, 1.25, 2.6, 0.72, 1.8, woodMat);
      addBox(scene, 0.1, 0.72, 0.1, 1.65, 0, 1.8, darkMat);
      addBox(scene, 0.1, 0.72, 0.1, 3.55, 0, 1.8, darkMat);
      [1.9, 3.3].forEach((cx) => {
        addBox(scene, 0.44, 0.06, 0.44, cx, 0.44, 0.95, fabricMat);
        addBox(scene, 0.44, 0.06, 0.44, cx, 0.44, 2.65, fabricMat);
      });
    }

    // Exterior horizon backdrop glow outside the right window
    const skyStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 16),
      new THREE.MeshBasicMaterial({ color: 0xaab6bf, side: THREE.DoubleSide })
    );
    skyStrip.rotation.y = Math.PI * 0.5;
    skyStrip.position.set(W * 0.5 + 8, 4.5, 0);
    scene.add(skyStrip);

    // Guide standing politely inside welcoming the visitor
    const guide = createGuideFigure(THREE);
    guide.position.set(-4.1, 0, 2.6);
    guide.rotation.y = Math.PI * 0.35;
    scene.add(guide);

    return { scene, guide };
  }

  global.CityInterior = {
    createGuideFigure,
    buildInteriorScene,
  };
})(window);
