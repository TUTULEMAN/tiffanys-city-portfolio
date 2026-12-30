(() => {
  'use strict';

  // --- DOM References ---
  const viewport = document.getElementById('viewport');
  const cityCanvas = document.getElementById('city-canvas');
  const skyCanvas = document.getElementById('sky-canvas');
  const cloudVeil = document.getElementById('cloud-veil');
  const brandBtn = document.getElementById('brand-btn');
  const enterCta = document.getElementById('enter-cta');
  const backToSkyBtn = document.getElementById('sky-return-btn');
  const timelineBtn = document.getElementById('timeline-btn');
  const closeTimelineBtn = document.getElementById('close-timeline-btn');
  const timelineSheet = document.getElementById('timeline-sheet');
  const timelineListEl = document.getElementById('timeline-list');
  const regionToggleBtn = document.getElementById('region-toggle-btn');
  const regionToggleLabel = document.getElementById('region-toggle-label');
  const rotateOverlay = document.getElementById('rotate-overlay');
  const rotateDismissBtn = document.getElementById('rotate-dismiss-btn');

  // Legacy interaction modes kept intact for future floor-by-floor interior tours
  const LEGACY_MODES = {
    spiralCamera: false,
    fieldNotebook: false,
    interiorGuide: false,
  };

  // Building Analytics Sidebar refs (active click experience)
  const analyticsSidebar = document.getElementById('analytics-sidebar');
  const analyticsCloseBtn = document.getElementById('analytics-close-btn');
  const analyticsRegion = document.getElementById('analytics-region');
  const analyticsStatus = document.getElementById('analytics-status');
  const analyticsTitle = document.getElementById('analytics-title');
  const analyticsType = document.getElementById('analytics-type');
  const analyticsOccCount = document.getElementById('analytics-occ-count');
  const analyticsOccFill = document.getElementById('analytics-occ-fill');
  const analyticsFocusNote = document.getElementById('analytics-focus-note');
  const analyticsMetrics = document.getElementById('analytics-metrics');
  const analyticsAgents = document.getElementById('analytics-agents');
  const analyticsChart = document.getElementById('analytics-chart');

  const searchInput = document.getElementById('property-search');
  const searchResults = document.getElementById('search-results');

  const detailSheet = document.getElementById('detail-sheet');
  const backToCityBtn = document.getElementById('back-to-city-btn');
  const detailStatus = document.getElementById('detail-status');
  const detailKicker = document.getElementById('detail-kicker');
  const detailTitle = document.getElementById('detail-title');
  const detailDesc = document.getElementById('detail-desc');
  const detailImageWrap = document.getElementById('detail-image-wrap');
  const detailImage = document.getElementById('detail-image');
  const detailType = document.getElementById('detail-type');
  const detailSize = document.getElementById('detail-size');
  const detailSoftwareRow = document.getElementById('detail-software-row');
  const detailSoftware = document.getElementById('detail-software');
  const detailDateRow = document.getElementById('detail-date-row');
  const detailDate = document.getElementById('detail-date');
  const detailInspirationSec = document.getElementById('detail-inspiration-sec');
  const detailInspiration = document.getElementById('detail-inspiration');
  const detailPolaroids = document.getElementById('detail-polaroids');
  const detailMaterialsSec = document.getElementById('detail-materials-sec');
  const detailMaterials = document.getElementById('detail-materials');
  const detailHistorySec = document.getElementById('detail-history-sec');
  const detailHistory = document.getElementById('detail-history');
  const detailGitHeading = document.getElementById('detail-git-heading');
  const detailFilePath = document.getElementById('detail-file-path');
  const detailSnippet = document.getElementById('detail-snippet');
  const coverPlotId = document.getElementById('cover-plot-id');
  const coverTitle = document.getElementById('cover-title');
  const openBlueprintBtn = document.getElementById('open-blueprint-btn');
  const closeBlueprintBtn = document.getElementById('close-blueprint-btn');
  const blueprintOverlay = document.getElementById('blueprint-overlay');
  const blueprintCanvasWrap = document.getElementById('blueprint-canvas-wrap');
  const bpKicker = document.getElementById('bp-kicker');
  const bpTabs = Array.from(document.querySelectorAll('.bp-tab'));
  const guidePrompt = document.getElementById('guide-prompt');
  const interiorFpBtn = document.getElementById('interior-fp-btn');
  const interiorTpBtn = document.getElementById('interior-tp-btn');
  const interiorHandbookBtn = document.getElementById('interior-handbook-btn');
  const interiorExitBtn = document.getElementById('interior-exit-btn');
  const marketBtn = document.getElementById('market-btn');
  const closeMarketBtn = document.getElementById('close-market-btn');
  const marketSheet = document.getElementById('market-sheet');
  const mktTotalVal = document.getElementById('mkt-total-val');
  const mktAvgPsf = document.getElementById('mkt-avg-psf');
  const mktDistrictBars = document.getElementById('mkt-district-bars');
  const mktDemandInput = document.getElementById('mkt-demand-input');
  const mktRateInput = document.getElementById('mkt-rate-input');
  const mktElasticityInput = document.getElementById('mkt-elasticity-input');
  const mktDemandLbl = document.getElementById('mkt-demand-lbl');
  const mktRateLbl = document.getElementById('mkt-rate-lbl');
  const mktElasticityLbl = document.getElementById('mkt-elasticity-lbl');
  const detailMarketGrid = document.getElementById('detail-market-grid');
  const detailMarketNote = document.getElementById('detail-market-note');
  const guideInteriorPrompt = document.getElementById('guide-interior-prompt');
  const mktClock = document.getElementById('mkt-clock');
  const mktConfidenceVal = document.getElementById('mkt-confidence-val');
  const mktPsychVal = document.getElementById('mkt-psych-val');
  const mktTrendSvg = document.getElementById('mkt-trend-svg');
  const mktHistorySvg = document.getElementById('mkt-history-svg');
  const mktPsychBars = document.getElementById('mkt-psych-bars');
  const mktYieldSvg = document.getElementById('mkt-yield-svg');
  const mktPeopleCount = document.getElementById('mkt-people-count');
  const mktAgentFeed = document.getElementById('mkt-agent-feed');
  const mktAgentRoster = document.getElementById('mkt-agent-roster');
  const mktShockOptimism = document.getElementById('mkt-shock-optimism');
  const mktShockPanic = document.getElementById('mkt-shock-panic');
  const mktShockFomo = document.getElementById('mkt-shock-fomo');
  const mktShockReset = document.getElementById('mkt-shock-reset');
  const phoneTabs = Array.from(document.querySelectorAll('.phone-tab'));
  const phonePanels = Array.from(document.querySelectorAll('.phone-panel'));

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Viewport Sizing ---
  let width = window.innerWidth;
  let height = window.innerHeight;
  const dprCap = (prefersReducedMotion || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) ? 1.0 : 1.25;
  let dpr = Math.min(window.devicePixelRatio || 1, dprCap);

  // --- Stylized 3D Cloud Intro (rendered directly in Three.js, no photorealistic image) ---
  skyCanvas.style.display = 'none';

  // --- Procedural PBR Textures ---
  function makeWoodTexture(base = '#a87a4a', plank = '#7c552e') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    const r = mulberry32(211);
    for (let y = 0; y < 256; y += 16) {
      const tint = (r() - 0.5) * 0.14;
      g.fillStyle = tint >= 0 ? `rgba(255,244,225,${0.05 + tint})` : `rgba(42,26,14,${0.05 - tint})`;
      g.fillRect(0, y, 256, 15);
      // Fine horizontal wood fibers
      for (let f = 0; f < 5; f++) {
        g.fillStyle = r() < 0.5 ? 'rgba(60,38,18,0.12)' : 'rgba(244,226,196,0.08)';
        g.fillRect(0, y + 1 + r() * 13, 256, 1);
      }
      g.fillStyle = plank; g.fillRect(0, y + 15, 256, 1);
      // Staggered plank butt joints
      const jx = ((y / 16) * 73 + 31) % 256;
      g.fillRect(jx, y, 1, 15);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeBrickTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c4b8aa'; g.fillRect(0, 0, 256, 256);
    const r = mulberry32(42);
    for (let row = 0; row < 16; row++) {
      const offset = row % 2 === 0 ? 0 : 16;
      for (let col = -1; col < 9; col++) {
        const shade = Math.floor((r() - 0.5) * 34);
        const warm = Math.floor((r() - 0.5) * 14);
        g.fillStyle = `rgb(${156 + shade + warm}, ${76 + Math.floor(shade * 0.48)}, ${58 + Math.floor(shade * 0.36)})`;
        const bx = col * 32 + offset + 1;
        const by = row * 16 + 1;
        g.fillRect(bx, by, 30, 14);
        // Subtle lower shadow lip for mortar depth
        g.fillStyle = 'rgba(42,24,18,0.18)';
        g.fillRect(bx, by + 12, 30, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function makeGrassTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#6f8e56'; g.fillRect(0, 0, 256, 256);
    const r = mulberry32(123);
    for (let i = 0; i < 4200; i++) {
      const v = r();
      g.fillStyle = v < 0.45 ? 'rgba(148,176,108,0.24)' : v < 0.85 ? 'rgba(58,78,42,0.22)' : 'rgba(168,154,104,0.14)';
      g.fillRect(r() * 256, r() * 256, 2 + r() * 1.5, 2 + r() * 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 18);
    return tex;
  }

  function makeStoneTexture(col = '#d2cab9') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = col; g.fillRect(0, 0, 256, 256);
    const r = mulberry32(77);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,252,245,0.18)' : 'rgba(84,78,70,0.09)';
      g.fillRect(r() * 256, r() * 256, 3 + r() * 10, 1 + r() * 3);
    }
    // Subtle architectural cast-concrete panel seams & tie dots
    g.strokeStyle = 'rgba(92,86,78,0.16)';
    for (let y = 0; y < 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.strokeStyle = 'rgba(92,86,78,0.1)';
    for (let x = 0; x < 256; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    g.fillStyle = 'rgba(72,68,62,0.18)';
    for (let y = 16; y < 256; y += 64) {
      for (let x = 16; x < 256; x += 64) { g.fillRect(x, y, 2, 2); }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // --- Three.js Scene Setup ---
  const renderer = new THREE.WebGLRenderer({ canvas: cityCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(dpr, 1.5));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4, 4);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbd5df);
  scene.fog = new THREE.FogExp2(0xcbd5df, 0.0018);

  // camera.near = 1.2 dramatically improves 24-bit depth buffer precision (eliminates Z-fighting)
  const camera = new THREE.PerspectiveCamera(42, width / height, 1.2, 620);
  const DEFAULT_CAM_POS = new THREE.Vector3(74, 58, 98);
  const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 1.5, 0);
  const SKY_CAM_POS = new THREE.Vector3(0, 62, 86);
  const SKY_CAM_TARGET = new THREE.Vector3(0, 48, -24);
  camera.position.copy(SKY_CAM_POS);
  camera.lookAt(SKY_CAM_TARGET);

  const controls = new THREE.OrbitControls(camera, cityCanvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.72;
  controls.panSpeed = 1.15;
  controls.zoomSpeed = 1.05;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minDistance = 6;
  controls.maxDistance = 240;
  controls.enabled = false;
  controls.target.copy(DEFAULT_CAM_TARGET);

  // Crisp sunlit architectural daylight (~2.5:1 key/fill ratio matching reference render)
  scene.add(new THREE.HemisphereLight(0xbfd4e6, 0x3b4433, 0.56));
  const sun = new THREE.DirectionalLight(0xfff2db, 1.44);
  sun.position.set(82, 72, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 12;
  sun.shadow.camera.far = 290;
  sun.shadow.camera.left = -96;
  sun.shadow.camera.right = 96;
  sun.shadow.camera.top = 78;
  sun.shadow.camera.bottom = -78;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9cb8d4, 0.28);
  rim.position.set(-64, 28, -42);
  scene.add(rim);
  // Subtle warm sand/plaza bounce light lifting shaded soffits and tree canopies
  const bounceFill = new THREE.DirectionalLight(0xf0dfc2, 0.22);
  bounceFill.position.set(18, 12, 95);
  scene.add(bounceFill);

  // Shared Grounded PBR Materials (high-contrast architectural daylight matching reference)
  const MAT = {
    grass: new THREE.MeshStandardMaterial({ map: makeGrassTexture(), color: 0x58663d, roughness: 0.96 }),
    cedar: new THREE.MeshStandardMaterial({ map: makeWoodTexture('#8a6845', '#64482e'), roughness: 0.86 }),
    teak: new THREE.MeshStandardMaterial({ map: makeWoodTexture('#785b3f', '#57412d'), roughness: 0.85 }),
    brick: new THREE.MeshStandardMaterial({ map: makeBrickTexture(), color: 0x9c5c48, roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: makeStoneTexture('#d4cfc5'), roughness: 0.84 }),
    whiteConcrete: new THREE.MeshStandardMaterial({ map: makeStoneTexture('#eaede9'), roughness: 0.8 }),
    coping: new THREE.MeshStandardMaterial({ color: 0xe6e5df, roughness: 0.8 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x282d32, roughness: 0.42, metalness: 0.58 }),
    champagne: new THREE.MeshStandardMaterial({ color: 0xa8987d, roughness: 0.36, metalness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x5c788b, roughness: 0.14, metalness: 0.52, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    glassRail: new THREE.MeshStandardMaterial({ color: 0x8fb0c4, roughness: 0.14, metalness: 0.26, transparent: true, opacity: 0.42 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xdfcba6, emissive: 0xdfb16e, emissiveIntensity: 0.18, roughness: 0.5 }),
    water: new THREE.MeshStandardMaterial({ color: 0x2f5f7d, roughness: 0.18, metalness: 0.32, transparent: true, opacity: 0.92 }),
    ocean: new THREE.MeshStandardMaterial({ color: 0x2b4a61, roughness: 0.2, metalness: 0.34 }),
    foam: new THREE.MeshStandardMaterial({ color: 0xdde5ea, roughness: 0.88, transparent: true, opacity: 0.58 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xc9bca4, roughness: 0.95 }),
    poolWater: new THREE.MeshStandardMaterial({ color: 0x2e5d7a, roughness: 0.15, metalness: 0.28 }),
    roofGreen: new THREE.MeshStandardMaterial({ color: 0x4b5e38, roughness: 0.95 }),
    lawnBright: new THREE.MeshStandardMaterial({ color: 0x637243, roughness: 0.95 }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x82715a, roughness: 0.96 }),
    pineDark: new THREE.MeshStandardMaterial({ color: 0x2a3f28, roughness: 0.9 }),
    pineMid: new THREE.MeshStandardMaterial({ color: 0x3b5333, roughness: 0.88 }),
    oak: new THREE.MeshStandardMaterial({ color: 0x4d603b, roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.95 }),
    crane: new THREE.MeshStandardMaterial({ color: 0xb07c38, roughness: 0.56, metalness: 0.4 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.92 }),
  };
  [MAT.grass, MAT.cedar, MAT.teak, MAT.brick, MAT.stone, MAT.whiteConcrete].forEach((m) => {
    if (m.map) m.map.anisotropy = maxAniso;
  });

  // --- Stylized 3D Cloud Deck (fades smoothly during dive/ascend instead of popping out) ---
  const cloudDeckGroup = new THREE.Group();
  scene.add(cloudDeckGroup);
  const cloudMatMain = new THREE.MeshStandardMaterial({
    color: 0xeaf0f4, roughness: 0.96, metalness: 0.0, transparent: true, opacity: 1.0, depthWrite: true
  });
  const cloudMatShade = new THREE.MeshStandardMaterial({
    color: 0xd0d9e2, roughness: 0.98, metalness: 0.0, transparent: true, opacity: 1.0, depthWrite: true
  });
  let lastCloudDeckOpacity = 1.0;
  function setCloudDeckOpacity(val) {
    const a = clamp(val, 0, 1);
    if (Math.abs(a - lastCloudDeckOpacity) < 0.005 && (a === 0 || a === 1) === (lastCloudDeckOpacity === 0 || lastCloudDeckOpacity === 1)) return;
    lastCloudDeckOpacity = a;
    cloudMatMain.opacity = a;
    cloudMatShade.opacity = a * 0.96;
    const solid = a >= 0.98;
    cloudMatMain.depthWrite = solid;
    cloudMatShade.depthWrite = solid;
    cloudDeckGroup.visible = a > 0.015;
  }
  {
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    const cr = mulberry32(404);
    for (let i = 0; i < 34; i++) {
      const cluster = new THREE.Group();
      const puffs = 4 + Math.floor(cr() * 4);
      for (let j = 0; j < puffs; j++) {
        const s = 3.2 + cr() * 4.2;
        const m = new THREE.Mesh(puffGeo, j % 3 === 0 ? cloudMatShade : cloudMatMain);
        m.scale.set(s * (1.1 + cr() * 0.4), s * (0.48 + cr() * 0.22), s * (0.9 + cr() * 0.35));
        m.position.set((j - puffs * 0.5) * 3.4 + (cr() - 0.5) * 2.2, (cr() - 0.5) * 1.4, (cr() - 0.5) * 3.6);
        m.castShadow = false;
        m.receiveShadow = false;
        cluster.add(m);
      }
      const x = (cr() - 0.5) * 180;
      const y = 34 + cr() * 18;
      const z = (cr() - 0.5) * 160;
      cluster.position.set(x, y, z);
      cloudDeckGroup.add(cluster);
    }
  }

  // --- World Constants (48x36 Zoned Multi-District City with Central Park Buffer) ---
  const TILE = 3.2;
  let COLS = 48;
  let ROWS = 36;
  let ROAD_ROWS = new Set([4, 9, 15, 21, 27, 32]);
  let ROAD_COLS = new Set([4, 10, 15, 22, 28, 34, 40]);

  function gridToWorld(gx, gy) {
    return new THREE.Vector3((gx - COLS * 0.5) * TILE, 0, (gy - ROWS * 0.5) * TILE);
  }

  const _boxGeo = new THREE.BoxGeometry(1, 1, 1);
  function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const m = new THREE.Mesh(_boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y + h * 0.5, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  function addMullionWindow(parent, w, h, x, y, z, axis, cols, rows, warm = false, dir = 1) {
    const paneMat = warm ? MAT.warmGlow : MAT.glass;
    const isX = axis === 'z';
    const gz = isX ? z + dir * 0.05 : z;
    const gx = isX ? x : x + dir * 0.05;
    addBox(parent, isX ? w : 0.05, h, isX ? 0.05 : w, gx, y, gz, paneMat, false, false);
    const t = 0.055;
    const mz = isX ? z + dir * 0.088 : z;
    const mx = isX ? x : x + dir * 0.088;
    addBox(parent, isX ? w + t : 0.07, t, isX ? 0.07 : w + t, mx, y, mz, MAT.darkSteel, false);
    addBox(parent, isX ? w + t : 0.07, t, isX ? 0.07 : w + t, mx, y + h - t, mz, MAT.darkSteel, false);
    for (let i = 0; i <= cols; i++) {
      const off = -w * 0.5 + (w * i) / cols;
      addBox(parent, isX ? t : 0.07, h, isX ? 0.07 : t, isX ? mx + off : mx, y, isX ? mz : mz + off, MAT.darkSteel, false);
    }
    for (let j = 1; j < rows; j++) {
      addBox(parent, isX ? w : 0.07, t, isX ? 0.07 : w, mx, y + (h * j) / rows, mz, MAT.darkSteel, false);
    }
  }

  function addLounger(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    addBox(g, 0.34, 0.08, 0.72, 0, 0.08, 0, MAT.teak, false);
    addBox(g, 0.3, 0.05, 0.66, 0, 0.16, 0, MAT.fabric, false);
    const back = addBox(g, 0.3, 0.05, 0.24, 0, 0.22, -0.24, MAT.fabric, false);
    back.rotation.x = 0.45;
    parent.add(g);
  }

  const _umbrellaGeo = new THREE.ConeGeometry(0.75, 0.28, 6);
  function addPatioSet(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    addBox(g, 0.56, 0.06, 0.56, 0, 0.32, 0, MAT.teak, false);
    addBox(g, 0.08, 0.32, 0.08, 0, 0, 0, MAT.darkSteel, false);
    [[-0.42, 0], [0.42, 0], [0, -0.42], [0, 0.42]].forEach(([cx, cz]) => {
      addBox(g, 0.22, 0.05, 0.22, cx, 0.18, cz, MAT.darkSteel, false);
      addBox(g, 0.04, 0.18, 0.04, cx, 0, cz, MAT.darkSteel, false);
    });
    addBox(g, 0.04, 1.05, 0.04, 0, 0.34, 0, MAT.darkSteel, false);
    const canopy = new THREE.Mesh(_umbrellaGeo, MAT.fabric);
    canopy.position.set(0, 1.42, 0);
    g.add(canopy);
    parent.add(g);
  }

  const _roundedShellCache = new Map();
  function addRoundedShell(parent, w, h, d, radius, x, y, z, mat) {
    const hw = w * 0.5, hd = d * 0.5;
    const r = Math.min(radius, hw * 0.48, hd * 0.48);
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${r.toFixed(2)}`;
    let geo = _roundedShellCache.get(key);
    if (!geo) {
      const shape = new THREE.Shape();
      shape.moveTo(-hw + r, -hd);
      shape.lineTo(hw - r, -hd);
      shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
      shape.lineTo(hw, hd - r);
      shape.quadraticCurveTo(hw, hd, hw - r, hd);
      shape.lineTo(-hw + r, hd);
      shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
      shape.lineTo(-hw, -hd + r);
      shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
      geo.rotateX(-Math.PI * 0.5);
      _roundedShellCache.set(key, geo);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const _shrubGeo = new THREE.DodecahedronGeometry(1, 0);
  function addSmallShrub(parent, x, y, z, r = 0.32, mat = MAT.oak) {
    const m = new THREE.Mesh(_shrubGeo, mat);
    m.scale.set(r, r * 0.9, r);
    m.position.set(x, y + r * 0.62, z);
    parent.add(m);
  }

  // World groups so we can build cleanly once city-plots.json loads
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  let cityData = { cityName: "Tiffany's City", grid: { cols: 48, rows: 36, roadRows: [4, 9, 15, 21, 27, 32], roadCols: [4, 10, 15, 22, 28, 34, 40], parks: [] }, plots: [] };
  const plotGroups = new Map();
  const pickables = [];
  const craneBooms = [];
  const agentVehicles = new Map();
  const agentLastPos = new Map();
  const residentVehiclePalette = {
    nora: 0x4f6d7a,
    tomas: 0x8f5b46,
    ines: 0x627050,
    caleb: 0xa68d65
  };
  let livingPlots = [];
  let allPlots = [];
  let cityBuilt = false;
  let activeRegion = 'downtown';
  let roadDriveState = null;

  // Keep shadow frustum anchored to the active region for crisp shadows at zero extra GPU cost
  scene.add(sun.target);
  const SUN_OFFSET = new THREE.Vector3(82, 72, 48);
  function focusSunOnRegion(region) {
    const tz = region === 'living' ? 146 : 0;
    const tx = region === 'living' ? 10 : 0;
    sun.target.position.set(tx, 0, tz);
    sun.position.set(tx + SUN_OFFSET.x, SUN_OFFSET.y, tz + SUN_OFFSET.z);
    sun.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }

  function getPlotWorldCenter(plot) {
    if (plot && plot.worldPos) {
      return new THREE.Vector3(plot.worldPos.x, 0, plot.worldPos.z);
    }
    return gridToWorld(plot.gx + plot.w * 0.5, plot.gy + plot.h * 0.5);
  }

  function findAnyPlot(id) {
    return allPlots.find((p) => p.id === id) || cityData.plots.find((p) => p.id === id) || null;
  }

  // Region camera views
  const REGION_VIEWS = {
    downtown: { pos: new THREE.Vector3(74, 58, 98), target: new THREE.Vector3(0, 1.5, 0) },
    living: { pos: new THREE.Vector3(82, 54, 212), target: new THREE.Vector3(10, 1.2, 144) },
  };

  function buildWorld(data) {
    if (cityBuilt) return;
    cityBuilt = true;
    cityData = data;
    COLS = (data.grid && data.grid.cols) || 48;
    ROWS = (data.grid && data.grid.rows) || 36;
    ROAD_ROWS = new Set((data.grid && data.grid.roadRows) || [4, 9, 15, 21, 27, 32]);
    ROAD_COLS = new Set((data.grid && data.grid.roadCols) || [4, 10, 15, 22, 28, 34, 40]);
    const roadMaxCol = Math.max(...ROAD_COLS);

    // Ground plane extending seamlessly across Downtown + Coastal Living region to horizon
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(580, 680), MAT.grass);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.set(0, 0, 72);
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Beach sand strictly along Living & Coast (z >= 48) + concrete Commercial Harbor Quay in Downtown (z < 48)
    const sandStartX = (roadMaxCol + 0.8 - COLS * 0.5) * TILE;
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(28, 340), MAT.sand);
    sand.rotation.x = -Math.PI * 0.5;
    sand.position.set(sandStartX + 14, 0.025, 218);
    sand.receiveShadow = true;
    worldGroup.add(sand);

    // Downtown Commercial Cargo Port concrete quay wall & apron (replaces beach sand beside Downtown)
    const quayMat = new THREE.MeshStandardMaterial({ color: 0x8d9092, roughness: 0.9 });
    const quay = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.15, 112), quayMat);
    quay.position.set(sandStartX + 10.3, -0.35, -8);
    quay.receiveShadow = true;
    worldGroup.add(quay);
    // Steel edge fender & safety curb along harbor water edge
    addBox(worldGroup, 0.45, 0.28, 112, sandStartX + 20.4, 0.14, -8, MAT.darkSteel, false);
    addBox(worldGroup, 0.35, 0.16, 112, sandStartX + 19.6, 0.22, -8, MAT.crane, false);

    // Two docked container cargo ships berthed alongside Downtown Commercial Port
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.62, metalness: 0.35 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x6b3a30, roughness: 0.78 });
    const shipBoxMats = [
      new THREE.MeshStandardMaterial({ color: 0x8c4234, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0x2a4962, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0x2f605a, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0xa67e36, roughness: 0.66 }),
    ];
    [-22, 16].forEach((sz, si) => {
      const ship = new THREE.Group();
      ship.position.set(sandStartX + 25.4, 0.08, sz);
      // Hull + bow wedge + raised aft bridge tower
      addBox(ship, 6.2, 2.1, 24.5, 0, -0.1, 0, hullMat, true);
      addBox(ship, 5.8, 0.26, 23.2, 0, 2.0, 0, deckMat, false);
      const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 3.2, 4.6, 4), hullMat);
      bow.rotation.x = Math.PI * 0.5;
      bow.rotation.z = Math.PI * 0.25;
      bow.position.set(0, 1.0, 13.8);
      ship.add(bow);
      // White superstructure bridge & radar mast
      addBox(ship, 5.0, 4.4, 4.2, 0, 2.26, -8.8, MAT.whiteConcrete, true);
      addBox(ship, 5.2, 0.65, 0.9, 0, 5.2, -6.5, MAT.glass, false);
      addBox(ship, 0.35, 2.2, 0.35, 0, 6.66, -8.8, MAT.darkSteel, false);
      // Deck container stacks
      for (let row = 0; row < 4; row++) {
        for (let col = -1; col <= 1; col++) {
          const tiers = 2 + ((si + row + col + 3) % 2);
          for (let t = 0; t < tiers; t++) {
            const cMat = shipBoxMats[(si * 3 + row + col + t + 8) % shipBoxMats.length];
            addBox(ship, 1.5, 0.92, 3.2, col * 1.72, 2.26 + t * 0.95, -4.0 + row * 3.85, cMat, true);
          }
        }
      }
      worldGroup.add(ship);
    });

    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(280, 620), MAT.ocean);
    ocean.rotation.x = -Math.PI * 0.5;
    ocean.position.set(sandStartX + 160, 0.035, 90);
    ocean.receiveShadow = true;
    worldGroup.add(ocean);

    const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 330), MAT.foam);
    foam.rotation.x = -Math.PI * 0.5;
    foam.position.set(sandStartX + 20.4, 0.045, 215);
    worldGroup.add(foam);

    // Timber coastal boardwalk running strictly along Living & Coast beachfront
    addBox(worldGroup, 1.35, 0.16, 155, sandStartX + 0.55, 0.06, 130, MAT.teak, false);

    // Distant forested hills framing west, north, and south of the expanded two-region map (east stays open for ocean!)
    const hillRand = mulberry32(303);
    const hillGeo = new THREE.ConeGeometry(1, 1, 9);
    const hillMatA = new THREE.MeshStandardMaterial({ color: 0x5c7554, roughness: 0.96 });
    const hillMatB = new THREE.MeshStandardMaterial({ color: 0x526b4b, roughness: 0.96 });
    for (let i = 0; i < 22; i++) {
      const ang = Math.PI * 0.42 + (i / 21) * Math.PI * 1.18;
      const distX = 112 + hillRand() * 44;
      const distZ = 156 + hillRand() * 48;
      const hRad = 24 + hillRand() * 26;
      const hH = 12 + hillRand() * 20;
      const hill = new THREE.Mesh(hillGeo, i % 2 === 0 ? hillMatA : hillMatB);
      hill.scale.set(hRad, hH, hRad);
      hill.position.set(Math.cos(ang) * distX, hH * 0.4 - 1.5, 68 + Math.sin(ang) * distZ);
      worldGroup.add(hill);
    }

    // Single-draw-call baked Road Network Canvas Texture (stops strictly at roadMaxCol before the beach)
    const res = 40;
    const c = document.createElement('canvas');
    c.width = COLS * res;
    c.height = ROWS * res;
    const g = c.getContext('2d');
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x <= roadMaxCol; x++) {
        const rR = ROAD_ROWS.has(y) && x <= roadMaxCol;
        const rC = ROAD_COLS.has(x);
        if (!rR && !rC) continue;
        const px = x * res, py = y * res;
        g.fillStyle = '#8b8880';
        g.fillRect(px, py, res, res);
        g.fillStyle = '#26292c';
        const pad = Math.round(res * 0.14);
        if (rR) g.fillRect(px, py + pad, res, res - pad * 2);
        if (rC) g.fillRect(px + pad, py, res - pad * 2, res);
        if (rR && rC) {
          g.fillRect(px + pad, py + pad, res - pad * 2, res - pad * 2);
          g.fillStyle = 'rgba(182,184,178,0.68)';
          for (let s = 8; s <= 28; s += 5) {
            g.fillRect(px + s, py + 2, 2.5, 5);
            g.fillRect(px + s, py + res - 7, 2.5, 5);
            g.fillRect(px + 2, py + s, 5, 2.5);
            g.fillRect(px + res - 7, py + s, 5, 2.5);
          }
        } else if (rR) {
          g.fillStyle = '#9ea09b';
          g.fillRect(px + 6, py + res / 2 - 1, res - 12, 2);
        } else {
          g.fillStyle = '#9ea09b';
          g.fillRect(px + res / 2 - 1, py + 6, 2, res - 12);
        }
      }
    }
    const roadTex = new THREE.CanvasTexture(c);
    roadTex.anisotropy = 4;
    const roadPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(COLS * TILE, ROWS * TILE),
      new THREE.MeshStandardMaterial({ map: roadTex, alphaTest: 0.1, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    roadPlane.rotation.x = -Math.PI * 0.5;
    roadPlane.position.y = 0.05;
    roadPlane.receiveShadow = true;
    worldGroup.add(roadPlane);

    // Instanced Forest across all non-road, non-plot, non-park, non-beach tiles (5 draw calls total!)
    const parks = (data.grid && data.grid.parks) || [];
    function isPlotTile(gx, gy) {
      const inPlot = cityData.plots.some((p) => gx >= p.gx - 0.15 && gx < p.gx + p.w + 0.15 && gy >= p.gy - 0.15 && gy < p.gy + p.h + 0.15);
      if (inPlot) return true;
      return parks.some((pk) => gx >= pk.gx - 0.15 && gx < pk.gx + pk.w + 0.15 && gy >= pk.gy - 0.15 && gy < pk.gy + pk.h + 0.15);
    }
    const tr = mulberry32(991);
    const pineData = [];
    const oakData = [];
    for (let y = -3; y < ROWS + 3; y++) {
      for (let x = -3; x < roadMaxCol + 1; x++) {
        const inGrid = x >= 0 && x < COLS && y >= 0 && y < ROWS;
        if (inGrid && (ROAD_ROWS.has(y) || ROAD_COLS.has(x))) continue;
        if (inGrid && isPlotTile(x + 0.5, y + 0.5)) continue;
        if (x >= roadMaxCol) continue; // keep coastal sand clear
        if (y >= 33 && x >= 16 && x <= roadMaxCol) continue; // keep southern coastal connector & roadside houses clear
        const n = inGrid ? (tr() < 0.7 ? 2 : 1) : 1;
        for (let i = 0; i < n; i++) {
          const p = gridToWorld(x + 0.2 + tr() * 0.6, y + 0.2 + tr() * 0.6);
          const s = 0.72 + tr() * 0.54;
          if (tr() < 0.72) pineData.push({ x: p.x, z: p.z, s });
          else oakData.push({ x: p.x, z: p.z, s });
        }
      }
    }

    const dummy = new THREE.Object3D();
    const totalTrees = pineData.length + oakData.length;
    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 0.95, 5), MAT.trunk, totalTrees);
    const pineLowIM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.95, 1.5, 6), MAT.pineDark, pineData.length);
    const pineMidIM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.72, 1.35, 6), MAT.pineMid, pineData.length);
    const pineTopIM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.46, 1.15, 6), MAT.pineMid, pineData.length);
    const oakIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.85, 0), MAT.oak, oakData.length);

    pineData.forEach((t, i) => {
      dummy.position.set(t.x, 0.47 * t.s, t.z); dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 1.2 * t.s, t.z); dummy.updateMatrix(); pineLowIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 2.0 * t.s, t.z); dummy.updateMatrix(); pineMidIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 2.75 * t.s, t.z); dummy.updateMatrix(); pineTopIM.setMatrixAt(i, dummy.matrix);
    });
    oakData.forEach((t, i) => {
      dummy.position.set(t.x, 0.47 * t.s, t.z); dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
      trunkIM.setMatrixAt(pineData.length + i, dummy.matrix);
      dummy.position.set(t.x, 1.65 * t.s, t.z); dummy.updateMatrix(); oakIM.setMatrixAt(i, dummy.matrix);
    });
    [trunkIM, pineLowIM, pineMidIM, pineTopIM, oakIM].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      worldGroup.add(im);
    });

    // Build all plots using modular js/buildings.js
    const buildCtx = {
      MAT, addBox, addMullionWindow, addLounger, addPatioSet,
      addRoundedShell, addSmallShrub, gridToWorld, TILE, craneBooms, pickables, worldGroup,
    };
    for (const plot of cityData.plots) {
      const group = window.CityBuildings.buildPlot(THREE, buildCtx, plot);
      worldGroup.add(group);
      plotGroups.set(plot.id, group);
    }

    // Build landscaped central buffer parks, instanced streetlights, benches, planters & umbrellas
    if (window.CityProps) {
      window.CityProps.buildCityProps(THREE, buildCtx, data);
    }

    // Build connected Living & Coast region, connecting coastal road, golf course, parks, volleyball & palms
    livingPlots = [];
    if (window.LivingRegion) {
      window.LivingRegion.build(THREE, buildCtx, data);
      if (typeof window.LivingRegion.getLivingPlots === 'function') {
        livingPlots = window.LivingRegion.getLivingPlots() || [];
        for (const plot of livingPlots) {
          const group = window.CityBuildings.buildPlot(THREE, buildCtx, plot);
          worldGroup.add(group);
          plotGroups.set(plot.id, group);
        }
      }
    }
    allPlots = [...cityData.plots, ...livingPlots];

    // Vehicles are spawned 1:1 in syncAgentVehicles() only for actively commuting residents.

    if (window.CityMarket) {
      renderMarketLedger(window.CityMarket.recalc(data));
    }

    if (window.CityLife) {
      window.CityLife.attach({
        THREE, scene, camera, controls, gridToWorld, TILE, prefersReducedMotion,
        getPlots: () => allPlots,
        getRoads: () => ({ cols: Array.from(ROAD_COLS), rows: Array.from(ROAD_ROWS), nCols: COLS, nRows: ROWS }),
        setPhase,
        getPhase: () => phase,
      });
    }

    if (window.CityRealism) {
      const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') || Math.min(window.innerWidth, window.innerHeight) <= 520;
      window.CityRealism.apply(THREE, { renderer, scene, sun, MAT, maxAniso, sandStartX, isMobile });
    }

    renderer.shadowMap.needsUpdate = true;
    renderTimeline();
  }

  // Load city-plots.json right away
  fetch('data/city-plots.json')
    .then((r) => r.json())
    .then((json) => buildWorld(json))
    .catch((err) => console.error('Failed to load city-plots.json:', err));

  // --- Surrounding Building Fade / Ghost Helper (keeps focused house 100% unobstructed!) ---
  const savedMatState = new Map();

  function setSurroundingOpacity(focusedPlotId) {
    for (const [id, group] of plotGroups.entries()) {
      const isTarget = !focusedPlotId || id === focusedPlotId;
      group.traverse((obj) => {
        if (!obj.isMesh || !obj.material || obj.material.visible === false) return;
        if (!isTarget) {
          if (!savedMatState.has(obj)) {
            const origMat = obj.material;
            savedMatState.set(obj, origMat);
            const ghost = origMat.clone();
            ghost.transparent = true;
            ghost.opacity = 0.22;
            ghost.depthWrite = false;
            obj.material = ghost;
          }
        } else if (savedMatState.has(obj)) {
          obj.material.dispose();
          obj.material = savedMatState.get(obj);
          savedMatState.delete(obj);
        }
      });
    }
  }

  function clearGhostState() {
    for (const [obj, origMat] of savedMatState.entries()) {
      obj.material.dispose();
      obj.material = origMat;
    }
    savedMatState.clear();
  }

  // --- Compute Safe Collision-Free Spiral Clearance around Neighboring Buildings ---
  function getSafeSpiralParams(plot) {
    const center = gridToWorld(plot.gx + plot.w * 0.5, plot.gy + plot.h * 0.5);
    const selfHeight = window.CityBuildings ? window.CityBuildings.getPlotHeight(plot) : 4.5;
    const baseRadius = plot.style === 'skyscraper' ? 26 : plot.style === 'tower' ? 18 : plot.status === 'empty' ? 13 : 14.5;
    let maxNeighborH = 0;

    for (const other of cityData.plots) {
      if (other.id === plot.id || other.status === 'empty') continue;
      const oc = gridToWorld(other.gx + other.w * 0.5, other.gy + other.h * 0.5);
      const dist = Math.hypot(oc.x - center.x, oc.z - center.z);
      if (dist < baseRadius + 10) {
        const oh = window.CityBuildings ? window.CityBuildings.getPlotHeight(other) : 4.5;
        if (oh > maxNeighborH) maxNeighborH = oh;
      }
    }

    const endHeight = Math.max(selfHeight * 0.92 + 3.2, plot.style === 'skyscraper' ? 16 : 6.8);
    // Mid-spiral apex lifts cleanly over any taller neighboring building
    const spiralApexHeight = Math.max(camera.position.y, maxNeighborH + 7, endHeight + 6);
    return { center, selfHeight, endRadius: baseRadius, endHeight, spiralApexHeight };
  }

  // --- Phase & Camera State ---
  let phase = 'sky';
  let phaseTime = 0;
  let globalTime = 0;
  let mouseX = 0, mouseY = 0, smoothMX = 0, smoothMY = 0;
  let spiralState = null;
  let returnState = null;
  let activeViewOffset = 0;
  let targetViewOffset = 0;
  let activeDetailPlot = null;

  function setPhase(next) {
    phase = next;
    phaseTime = 0;
    viewport.dataset.phase = next;
  }

  setTimeout(() => {
    if (phase === 'sky') setPhase('intro');
  }, prefersReducedMotion ? 200 : 1100);

  function triggerDive() {
    if (phase !== 'sky' && phase !== 'intro') return;
    setPhase('diving');
  }

  function triggerAscend() {
    if (window.CityLife) window.CityLife.cancelCamera();
    closeDetailSheet();
    closeTimeline();
    setPhase('ascending');
  }

  let activeAnalyticsPlot = null;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateRegionToggleUI() {
    if (!regionToggleBtn || !regionToggleLabel) return;
    const isLiving = activeRegion === 'living';
    regionToggleBtn.dataset.region = activeRegion;
    regionToggleLabel.textContent = isLiving ? 'Downtown' : 'Living & Coast';
    regionToggleBtn.setAttribute(
      'aria-label',
      isLiving
        ? 'Travel along the coastal road back to Downtown'
        : 'Travel along the coastal road to Living and Coast'
    );
  }

  function renderBuildingAnalytics(plot) {
    if (!analyticsSidebar || !plot || !window.BuildingAnalytics) return;
    const liveAgents = (window.CityLife && typeof window.CityLife.getRoster === 'function')
      ? window.CityLife.getRoster()
      : [];
    const snap = window.BuildingAnalytics.getSnapshot(plot, globalTime, liveAgents);
    if (!snap) return;

    if (analyticsRegion) analyticsRegion.textContent = snap.regionLabel;
    if (analyticsStatus) analyticsStatus.textContent = snap.statusLabel;
    if (analyticsTitle) analyticsTitle.textContent = snap.buildingName;
    if (analyticsType) analyticsType.textContent = snap.typeLabel;
    if (analyticsOccCount) analyticsOccCount.textContent = `${snap.occupantsCount} / ${snap.capacity}`;
    if (analyticsOccFill) analyticsOccFill.style.transform = `scaleX(${clamp(snap.utilizationPct / 100, 0, 1).toFixed(3)})`;
    if (analyticsFocusNote) analyticsFocusNote.textContent = snap.focusNote;

    if (analyticsMetrics) {
      analyticsMetrics.innerHTML = (snap.metrics || []).map((m) => `
        <div class="analytics-metric-row">
          <div class="analytics-metric-head">
            <span>${escapeHtml(m.label)}</span>
            <span class="analytics-metric-val">${escapeHtml(m.value)}</span>
          </div>
          <div class="analytics-bar-track" aria-hidden="true">
            <div class="analytics-bar-fill" style="transform: scaleX(${clamp((m.pct || 0) / 100, 0, 1).toFixed(3)});"></div>
          </div>
        </div>
      `).join('');
    }

    if (analyticsAgents) {
      const agents = snap.activeAgents || [];
      if (!agents.length) {
        analyticsAgents.innerHTML = '<li class="analytics-agent-item"><p class="analytics-agent-act">Open parcel ready for future development.</p></li>';
      } else {
        analyticsAgents.innerHTML = agents.map((a) => `
          <li class="analytics-agent-item">
            <div class="analytics-agent-top">
              <span class="analytics-agent-name">${escapeHtml(a.name)}</span>
              <span class="analytics-agent-role">${escapeHtml(a.role)}</span>
            </div>
            <p class="analytics-agent-act">${escapeHtml(a.activity)}</p>
            <div class="analytics-agent-meta">
              <span>${escapeHtml(a.mood)}</span>
              <span>${a.energyPct}% energy</span>
            </div>
          </li>
        `).join('');
      }
    }

    if (analyticsChart) {
      const vals = snap.hourlyTraffic || [];
      const maxVal = Math.max(1, ...vals);
      const nowIdx = Math.floor((globalTime / 14) % 12);
      analyticsChart.innerHTML = vals.map((v, i) => `
        <div class="analytics-chart-bar${i === nowIdx ? ' is-now' : ''}" style="transform: scaleY(${clamp(v / maxVal, 0.08, 1).toFixed(3)});" title="${v} agents"></div>
      `).join('');
    }
  }

  function closeBuildingAnalytics() {
    activeAnalyticsPlot = null;
    if (analyticsSidebar) {
      analyticsSidebar.classList.remove('is-open');
      analyticsSidebar.setAttribute('aria-hidden', 'true');
    }
    targetViewOffset = 0;
    delete viewport.dataset.analytics;
  }

  function openBuildingAnalytics(plot) {
    if (!plot) return;
    if (window.CityLife) window.CityLife.cancelCamera();
    if (phase === 'sky' || phase === 'intro') setPhase('city');
    closeTimeline();
    closeMarket();
    clearExteriorGuide();
    clearGhostState();
    detailSheet.classList.remove('is-open', 'is-book-open');
    detailSheet.setAttribute('aria-hidden', 'true');
    spiralState = null;

    // Sync active region & shadow frustum if user searched directly across regions
    const plotRegion = plot.region === 'living' ? 'living' : 'downtown';
    if (plotRegion !== activeRegion) {
      activeRegion = plotRegion;
      updateRegionToggleUI();
      focusSunOnRegion(plotRegion);
    }

    // Gentle non-spiraling focus pan toward the selected building
    const center = getPlotWorldCenter(plot);
    const selfH = window.CityBuildings ? window.CityBuildings.getPlotHeight(plot) : 4.5;
    const targetPos = new THREE.Vector3(center.x, plot.status === 'built' ? clamp(selfH * 0.34, 1.0, 6.0) : 0.6, center.z);
    const dist = plot.style === 'skyscraper' ? 32 : plot.style === 'tower' ? 24 : 20;
    const endPos = new THREE.Vector3(center.x + dist * 0.68, Math.max(selfH * 0.95 + 10, 15), center.z + dist * 0.78);

    activeAnalyticsPlot = plot;
    renderBuildingAnalytics(plot);
    if (analyticsSidebar) {
      analyticsSidebar.classList.add('is-open');
      analyticsSidebar.setAttribute('aria-hidden', 'false');
    }
    viewport.dataset.analytics = 'open';
    targetViewOffset = width > 820 ? Math.min(width * 0.34, 372) * 0.5 : 0;

    controls.enabled = false;
    returnState = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos,
      endTarget: targetPos,
      elapsed: 0,
      duration: prefersReducedMotion ? 0.25 : 0.9,
    };
  }

  function driveToRegion(targetRegion) {
    const dest = targetRegion === 'living' ? 'living' : 'downtown';
    if (window.CityLife) window.CityLife.cancelCamera();
    closeBuildingAnalytics();
    closeTimeline();
    closeMarket();
    clearExteriorGuide();
    clearGhostState();
    detailSheet.classList.remove('is-book-open', 'is-open');
    detailSheet.setAttribute('aria-hidden', 'true');
    targetViewOffset = 0;
    spiralState = null;
    returnState = null;

    activeRegion = dest;
    updateRegionToggleUI();
    focusSunOnRegion(dest);

    const curve = (window.LivingRegion && typeof window.LivingRegion.getRoadCurve === 'function')
      ? window.LivingRegion.getRoadCurve(THREE)
      : null;

    const endView = REGION_VIEWS[dest] || REGION_VIEWS.downtown;
    if (!curve || prefersReducedMotion) {
      controls.enabled = false;
      returnState = {
        startPos: camera.position.clone(),
        startTarget: controls.target.clone(),
        endPos: endView.pos.clone(),
        endTarget: endView.target.clone(),
        elapsed: 0,
        duration: prefersReducedMotion ? 0.35 : 1.4,
      };
      setPhase('city');
      return;
    }

    if (regionToggleBtn) regionToggleBtn.disabled = true;
    controls.enabled = false;
    roadDriveState = {
      curve,
      reverse: dest === 'downtown',
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: endView.pos.clone(),
      endTarget: endView.target.clone(),
      elapsed: 0,
      duration: 3.1,
    };
    setPhase('traveling');
  }

  function toggleRegion() {
    if (roadDriveState) return;
    driveToRegion(activeRegion === 'living' ? 'downtown' : 'living');
  }

  if (regionToggleBtn) {
    regionToggleBtn.addEventListener('click', toggleRegion);
    updateRegionToggleUI();
  }
  if (analyticsCloseBtn) {
    analyticsCloseBtn.addEventListener('click', closeBuildingAnalytics);
  }

  if (rotateDismissBtn && rotateOverlay) {
    rotateDismissBtn.addEventListener('click', () => {
      rotateOverlay.classList.add('is-dismissed');
    });
  }

  // --- Collision-Free 360 Spiral Fly-To + Opening Field Notebook (shelved when LEGACY_MODES.spiralCamera is false) ---
  function focusPlotWithSpiral(plot) {
    if (!LEGACY_MODES.spiralCamera) {
      openBuildingAnalytics(plot);
      return;
    }
    if (window.CityLife) window.CityLife.cancelCamera();
    if (phase === 'sky' || phase === 'intro') setPhase('city');
    closeTimeline();
    detailSheet.classList.remove('is-open', 'is-book-open');
    detailSheet.setAttribute('aria-hidden', 'true');

    const { center, selfHeight, endRadius, endHeight, spiralApexHeight } = getSafeSpiralParams(plot);
    const targetY = plot.status === 'built' ? clamp(selfHeight * 0.38, 1.2, 7.5) : 0.4;
    const targetPos = new THREE.Vector3(center.x, targetY, center.z);

    const dx = camera.position.x - targetPos.x;
    const dz = camera.position.z - targetPos.z;
    const startRadius = Math.max(Math.hypot(dx, dz), endRadius + 6);
    const startTheta = Math.atan2(dz, dx);

    // Ghost surrounding buildings so the focused house is never blocked!
    setSurroundingOpacity(plot.id);

    controls.enabled = false;
    returnState = null;
    spiralState = {
      plot,
      targetPos,
      startTarget: controls.target.clone(),
      startRadius,
      endRadius,
      startHeight: spiralApexHeight,
      endHeight,
      startTheta,
      elapsed: 0,
      duration: prefersReducedMotion ? 0.5 : 2.1,
    };
    setPhase('spiraling');
  }

  function populateDetailSheet(plot) {
    activeDetailPlot = plot;
    const districtLabel = (plot.district || 'city').toUpperCase();
    detailKicker.textContent = `PLOT ${plot.id} · ${districtLabel} · ${(plot.buildingType || 'PROPERTY').toUpperCase()}`;
    detailStatus.textContent = plot.status === 'built' ? 'Built' : plot.status === 'in-progress' ? 'In Progress' : 'Open Lot';
    detailStatus.className = 'detail-status' + (plot.status === 'in-progress' ? ' detail-status--progress' : plot.status === 'empty' ? ' detail-status--empty' : '');

    detailTitle.textContent = plot.status === 'empty' ? `Available Lot ${plot.id}` : (plot.title || `Project ${plot.id}`);
    detailDesc.textContent = plot.description || '';
    detailType.textContent = plot.buildingType || 'Open Lot';
    detailSize.textContent = `${plot.w} × ${plot.h} tiles`;

    if (plot.image) {
      detailImage.src = plot.image;
      detailImage.alt = plot.title || `Plot ${plot.id}`;
      detailImageWrap.classList.remove('hidden');
    } else {
      detailImageWrap.classList.add('hidden');
    }

    if (plot.software) { detailSoftwareRow.classList.remove('hidden'); detailSoftware.textContent = plot.software; }
    else detailSoftwareRow.classList.add('hidden');

    if (plot.date) { detailDateRow.classList.remove('hidden'); detailDate.textContent = plot.date; }
    else detailDateRow.classList.add('hidden');

    if (plot.inspiration || (Array.isArray(plot.inspirations) && plot.inspirations.length > 0)) {
      detailInspirationSec.classList.remove('hidden');
      detailInspiration.textContent = plot.inspiration || '';
      if (detailPolaroids) {
        if (Array.isArray(plot.inspirations) && plot.inspirations.length > 0) {
          detailPolaroids.innerHTML = plot.inspirations.map((ins) => {
            const jpgFallback = ins.image.replace(/\.webp$/i, '.jpg');
            return `
            <figure class="polaroid-card">
              <img class="polaroid-photo" src="${ins.image}" alt="${ins.caption}" loading="lazy" decoding="async" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${jpgFallback}';}" />
              <figcaption class="polaroid-caption">
                <span>${ins.caption}</span>
                <a class="polaroid-link-icon" href="${ins.url}" target="_blank" rel="noopener noreferrer" aria-label="Open ${ins.caption} inspiration" title="${ins.label || ins.url}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                    <polyline points="15 3 21 3 21 9"></polyline>
                    <line x1="10" y1="14" x2="21" y2="3"></line>
                  </svg>
                </a>
              </figcaption>
            </figure>`;
          }).join('');
          detailPolaroids.classList.remove('hidden');
        } else {
          detailPolaroids.innerHTML = '';
          detailPolaroids.classList.add('hidden');
        }
      }
    } else {
      detailInspirationSec.classList.add('hidden');
    }

    if (Array.isArray(plot.materials) && plot.materials.length > 0) {
      detailMaterialsSec.classList.remove('hidden');
      detailMaterials.innerHTML = plot.materials
        .map((m) => `<li class="material-item"><span class="material-swatch" style="background:${m.swatch}"></span><span>${m.name}</span></li>`)
        .join('');
    } else {
      detailMaterialsSec.classList.add('hidden');
    }

    renderDetailMarket(plot);

    if (Array.isArray(plot.history) && plot.history.length > 0) {
      detailHistorySec.classList.remove('hidden');
      detailHistory.innerHTML = plot.history
        .map((h) => `<li class="history-item"><span class="history-date">${h.date}</span>${h.note}</li>`)
        .join('');
    } else {
      detailHistorySec.classList.add('hidden');
    }

    detailFilePath.textContent = `designs/${plot.id}/render.png`;
    detailGitHeading.textContent = plot.status === 'empty' ? 'Claim this lot via git push' : 'Update this design via git push';
    detailSnippet.textContent = JSON.stringify({
      id: plot.id, district: plot.district, gx: plot.gx, gy: plot.gy, w: plot.w, h: plot.h,
      status: 'built', style: 'custom', title: 'Your Design',
      buildingType: 'Residential', software: 'Rhino / Revit / SketchUp',
      image: `designs/${plot.id}/render.png`,
    }, null, 2);

    if (coverPlotId) coverPlotId.textContent = `PLOT ${plot.id}`;
    if (coverTitle) coverTitle.textContent = plot.status === 'empty' ? 'Open Site' : (plot.title || 'Field Notes');

    detailSheet.classList.remove('is-book-open');
    detailSheet.classList.add('is-open');
    detailSheet.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => requestAnimationFrame(() => detailSheet.classList.add('is-book-open')));
    targetViewOffset = width > 820 ? Math.min(width * 0.46, 540) * 0.5 : 0;
  }

  function closeDetailSheet() {
    closeBlueprint();
    clearGhostState();
    detailSheet.classList.remove('is-book-open', 'is-open');
    detailSheet.setAttribute('aria-hidden', 'true');
    targetViewOffset = 0;
    if (phase === 'focused' || phase === 'spiraling') {
      spiralState = null;
      controls.enabled = false;
      returnState = {
        startPos: camera.position.clone(),
        startTarget: controls.target.clone(),
        endPos: DEFAULT_CAM_POS.clone(),
        endTarget: DEFAULT_CAM_TARGET.clone(),
        elapsed: 0,
        duration: prefersReducedMotion ? 0.35 : 1.35,
      };
      setPhase('city');
    }
  }

  function openBlueprint(view = 'plan') {
    if (!activeDetailPlot || !blueprintOverlay) return;
    bpKicker.textContent = `PLOT ${activeDetailPlot.id} · ${(activeDetailPlot.title || 'TECHNICAL DRAWINGS').toUpperCase()}`;
    bpTabs.forEach((btn) => {
      const isActive = btn.dataset.bpView === view;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    if (typeof window.renderBlueprintSVG === 'function') {
      blueprintCanvasWrap.innerHTML = window.renderBlueprintSVG(activeDetailPlot, view);
    }
    blueprintOverlay.classList.add('is-open');
    blueprintOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeBlueprint() {
    if (!blueprintOverlay) return;
    blueprintOverlay.classList.remove('is-open');
    blueprintOverlay.setAttribute('aria-hidden', 'true');
  }

  if (openBlueprintBtn) openBlueprintBtn.addEventListener('click', () => openBlueprint('plan'));
  if (closeBlueprintBtn) closeBlueprintBtn.addEventListener('click', closeBlueprint);
  if (blueprintOverlay) {
    blueprintOverlay.addEventListener('click', (e) => { if (e.target === blueprintOverlay) closeBlueprint(); });
  }
  bpTabs.forEach((btn) => btn.addEventListener('click', () => openBlueprint(btn.dataset.bpView)));

  function renderTimeline() {
    const active = cityData.plots
      .filter((p) => p.status !== 'empty')
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    timelineListEl.innerHTML = '';
    for (const p of active) {
      const li = document.createElement('li');
      li.className = 'timeline-item';
      li.innerHTML = `
        <div class="timeline-top">
          <span>PLOT ${p.id} · ${(p.district || '').toUpperCase()}</span>
          <span>${p.date || 'TBD'}</span>
        </div>
        <div class="timeline-title">${p.title || 'Untitled Design'}</div>
        <div class="timeline-sub">${p.buildingType || 'Architecture'}</div>
      `;
      li.addEventListener('click', () => { closeTimeline(); focusPlotWithSpiral(p); });
      timelineListEl.appendChild(li);
    }
  }

  function closeTimeline() {
    timelineSheet.classList.remove('is-open');
    timelineSheet.setAttribute('aria-hidden', 'true');
    timelineBtn.setAttribute('aria-expanded', 'false');
    const councilEl = document.getElementById('council-sheet');
    if ((!marketSheet || !marketSheet.classList.contains('is-open')) && (!councilEl || !councilEl.classList.contains('is-open'))) {
      delete viewport.dataset.drawer;
    }
  }

  function renderDetailMarket(plot) {
    if (!detailMarketGrid || !window.CityMarket || !plot) return;
    const v = window.CityMarket.getValuation(plot.id);
    if (!v) return;
    detailMarketGrid.innerHTML = `
      <div class="market-kv-item"><dt>Est. Value</dt><dd>${window.CityMarket.fmtUSD(v.totalValue)}</dd></div>
      <div class="market-kv-item"><dt>Price / sq ft</dt><dd>$${v.pricePerSqft.toLocaleString()}</dd></div>
      <div class="market-kv-item"><dt>Monthly Rent</dt><dd>${window.CityMarket.fmtUSD(v.monthlyRent)}</dd></div>
      <div class="market-kv-item"><dt>Cap Rate</dt><dd>${(v.capRate * 100).toFixed(2)}%</dd></div>
    `;
    const parts = [];
    if (v.parkPremPct > 1) parts.push(`+${v.parkPremPct}% park buffer`);
    if (v.beachPremPct > 1) parts.push(`+${v.beachPremPct}% coast`);
    if (v.jobPremPct > 1) parts.push(`+${v.jobPremPct}% CBD access`);
    if (v.towerPenaltyPct > 0) parts.push(`-${v.towerPenaltyPct}% tower shadow`);
    if (detailMarketNote) {
      detailMarketNote.textContent = `Top bidder: ${v.topBidder}. Drivers: ${parts.join(', ') || 'baseline land value'}.`;
    }
  }

  function renderAreaChartSVG(svgEl, history, tall) {
    if (!svgEl || !Array.isArray(history) || history.length < 2) return;
    const W = 300, H = tall ? 132 : 84;
    const padL = tall ? 34 : 8, padR = 8, padT = 10, padB = tall ? 20 : 10;
    const vals = history.map((d) => d.avgPsf);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(maxV - minV, 20);
    const lo = Math.max(0, minV - span * 0.16);
    const hi = maxV + span * 0.16;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = vals.map((v, i) => {
      const x = padL + (i / (vals.length - 1)) * plotW;
      const y = padT + (1 - (v - lo) / (hi - lo)) * plotH;
      return [x, y];
    });
    const lineD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${pts[pts.length - 1][0].toFixed(1)},${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
    const lastPt = pts[pts.length - 1];
    const gridLines = tall ? [0, 0.5, 1].map((t) => {
      const gy = (padT + t * plotH).toFixed(1);
      const gv = Math.round(hi - t * (hi - lo));
      return `<line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="rgba(29,32,29,0.12)" stroke-dasharray="2 3"/>
              <text x="${padL - 5}" y="${Number(gy) + 3}" font-size="8.5" fill="rgba(29,32,29,0.58)" text-anchor="end" font-family="IBM Plex Mono,monospace">$${gv}</text>`;
    }).join('') : `<line x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH).toFixed(1)}" stroke="rgba(29,32,29,0.14)"/>`;
    const xLabel = tall ? `<text x="${padL}" y="${H - 4}" font-size="8" fill="rgba(29,32,29,0.5)" font-family="IBM Plex Mono,monospace">-${history.length - 1}t</text><text x="${W - padR}" y="${H - 4}" font-size="8" fill="rgba(29,32,29,0.5)" text-anchor="end" font-family="IBM Plex Mono,monospace">Now ($${vals[vals.length - 1]})</text>` : '';
    svgEl.innerHTML = `${gridLines}
      <path d="${areaD}" fill="rgba(43,64,52,0.14)"/>
      <path d="${lineD}" fill="none" stroke="#1d201d" stroke-width="1.65" stroke-linejoin="round"/>
      <circle cx="${lastPt[0].toFixed(1)}" cy="${lastPt[1].toFixed(1)}" r="3" fill="#2b4034"/>
      ${xLabel}`;
  }

  function renderYieldCurveSVG(svgEl, curve, currentRatePct) {
    if (!svgEl || !Array.isArray(curve) || curve.length < 2) return;
    const W = 300, H = 120;
    const padL = 34, padR = 12, padT = 10, padB = 22;
    const caps = curve.map((c) => c.capRate);
    const minC = Math.min(...caps) - 0.4;
    const maxC = Math.max(...caps) + 0.4;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = curve.map((c, i) => {
      const x = padL + (i / (curve.length - 1)) * plotW;
      const y = padT + (1 - (c.capRate - minC) / Math.max(maxC - minC, 0.5)) * plotH;
      return { x, y, rate: c.rate, cap: c.capRate };
    });
    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const closest = pts.reduce((best, p) => Math.abs(p.rate - currentRatePct) < Math.abs(best.rate - currentRatePct) ? p : best, pts[0]);
    const yTicks = [0, 0.5, 1].map((t) => {
      const gy = padT + t * plotH;
      const gv = (maxC - t * (maxC - minC)).toFixed(1);
      return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="rgba(29,32,29,0.1)" stroke-dasharray="2 3"/>
              <text x="${padL - 5}" y="${(gy + 3).toFixed(1)}" font-size="8.5" fill="rgba(29,32,29,0.58)" text-anchor="end" font-family="IBM Plex Mono,monospace">${gv}%</text>`;
    }).join('');
    const xTicks = pts.map((p) => `<text x="${p.x.toFixed(1)}" y="${H - 5}" font-size="8" fill="rgba(29,32,29,0.55)" text-anchor="middle" font-family="IBM Plex Mono,monospace">${p.rate}%</text>`).join('');
    svgEl.innerHTML = `${yTicks}
      <path d="${lineD}" fill="none" stroke="#2b4034" stroke-width="1.8"/>
      ${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="#1d201d" opacity="0.5"/>`).join('')}
      <circle cx="${closest.x.toFixed(1)}" cy="${closest.y.toFixed(1)}" r="4.2" fill="#1d201d"/>
      ${xTicks}`;
  }

  let activePhoneTab = 'overview';
  let lastMarketSummary = null;

  function renderMarketLedger(summary, forceAll) {
    if (!summary || !window.CityMarket) return;
    lastMarketSummary = summary;
    const phoneOpen = marketSheet && marketSheet.classList.contains('is-open');
    if (activeDetailPlot) renderDetailMarket(activeDetailPlot);
    if (!phoneOpen && !forceAll) return;

    if (mktClock) {
      const d = new Date();
      const clockStr = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
      if (mktClock.textContent !== clockStr) mktClock.textContent = clockStr;
    }

    const needOverview = forceAll || activePhoneTab === 'overview';
    const needCharts = forceAll || activePhoneTab === 'charts';
    const needPeople = forceAll || activePhoneTab === 'people';
    const analytics = (needOverview || needCharts || needPeople) && typeof window.CityMarket.getAnalytics === 'function'
      ? window.CityMarket.getAnalytics()
      : null;

    if (needOverview) {
      if (mktTotalVal) mktTotalVal.textContent = window.CityMarket.fmtUSD(summary.totalMarketValue);
      if (mktAvgPsf) mktAvgPsf.textContent = `$${summary.avgPricePerSqft.toLocaleString()}`;
      if (analytics) {
        if (mktConfidenceVal) mktConfidenceVal.textContent = `${analytics.psychology.confidence}%`;
        if (mktPsychVal) {
          const pPct = analytics.psychology.psychMultiplierPct;
          mktPsychVal.textContent = `${pPct >= 0 ? '+' : ''}${pPct}%`;
        }
        renderAreaChartSVG(mktTrendSvg, analytics.history, false);
      }
      if (mktDistrictBars) {
        const vals = Object.values(summary.districtAvgs);
        const maxV = Math.max(...vals, 1);
        const labels = { commercial: 'Commercial Core', civic: 'Civic & Park Belt', residential: 'Residential', beach: 'Beachfront' };
        mktDistrictBars.innerHTML = ['beach', 'commercial', 'residential', 'civic'].map((k) => {
          const val = summary.districtAvgs[k] || 0;
          const frac = (val / maxV).toFixed(3);
          return `
            <li class="market-bar-item">
              <div class="market-bar-top"><span>${labels[k]}</span><span>$${val.toLocaleString()}/sf</span></div>
              <div class="market-bar-track"><div class="market-bar-fill" style="transform:scaleX(${frac})"></div></div>
            </li>`;
        }).join('');
      }
    }

    if (needCharts && analytics) {
      renderAreaChartSVG(mktHistorySvg, analytics.history, true);
      renderYieldCurveSVG(mktYieldSvg, analytics.yieldCurve, Number(window.CityMarket.state.interestRate * 100));
      if (mktPsychBars) {
        const p = analytics.psychology;
        const rows = [
          ['Consumer Confidence', p.confidence],
          ['FOMO Momentum', p.fomo],
          ['Loss Aversion', p.lossAversion],
          ['Herding Sensitivity', p.herding],
        ];
        mktPsychBars.innerHTML = rows.map(([lbl, val]) => `
          <li class="market-bar-item">
            <div class="market-bar-top"><span>${lbl}</span><span>${val}%</span></div>
            <div class="market-bar-track"><div class="market-bar-fill" style="transform:scaleX(${(clamp(val, 0, 100) / 100).toFixed(3)})"></div></div>
          </li>`).join('');
      }
    }

    if (needPeople) {
      if (analytics && mktPeopleCount) mktPeopleCount.textContent = `${analytics.agentCount} residents`;
      if (mktAgentFeed && typeof window.CityMarket.getFeed === 'function') {
        const feed = window.CityMarket.getFeed();
        mktAgentFeed.innerHTML = feed.slice(0, 10).map((evt) => `
          <li class="phone-feed-item">
            <div class="phone-feed-meta"><span>${evt.agent}</span><span>${evt.time}</span></div>
            <p class="phone-feed-text">${evt.text}</p>
          </li>`).join('');
      }
      if (mktAgentRoster && typeof window.CityMarket.getAgents === 'function') {
        const agents = window.CityMarket.getAgents();
        mktAgentRoster.innerHTML = agents.map((a) => {
          const moodPct = Math.round(a.mood * 100);
          const trait = Array.isArray(a.personality) ? a.personality.slice(0, 2).join(', ') : '';
          return `
            <li class="phone-roster-item">
              <div class="phone-roster-top">
                <strong>${a.name}</strong>
                <span class="phone-mood-badge">${moodPct}% mood</span>
              </div>
              <div class="phone-roster-sub">${a.role} · ${trait}</div>
              <div class="phone-roster-activity">${a.activity}</div>
            </li>`;
        }).join('');
      }
    }
  }

  // Phone App Tab Switching (render newly active tab immediately)
  phoneTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.phoneTab;
      activePhoneTab = target;
      phoneTabs.forEach((b) => {
        const act = b.dataset.phoneTab === target;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-selected', String(act));
      });
      phonePanels.forEach((p) => {
        const act = p.dataset.phonePanel === target;
        p.classList.toggle('is-active', act);
        p.hidden = !act;
      });
      if (lastMarketSummary) renderMarketLedger(lastMarketSummary, false);
    });
  });

  function closeMarket() {
    if (!marketSheet) return;
    marketSheet.classList.remove('is-open');
    marketSheet.setAttribute('aria-hidden', 'true');
    if (marketBtn) marketBtn.setAttribute('aria-expanded', 'false');
    const councilEl = document.getElementById('council-sheet');
    if ((!timelineSheet || !timelineSheet.classList.contains('is-open')) && (!councilEl || !councilEl.classList.contains('is-open'))) {
      delete viewport.dataset.drawer;
    }
  }

  if (marketBtn && marketSheet) {
    marketBtn.addEventListener('click', () => {
      const open = !marketSheet.classList.contains('is-open');
      closeTimeline();
      clearExteriorGuide();
      closeDetailSheet();
      if (open) {
        marketSheet.classList.add('is-open');
        marketSheet.setAttribute('aria-hidden', 'false');
        marketBtn.setAttribute('aria-expanded', 'true');
        viewport.dataset.drawer = 'open';
        if (window.CityMarket) renderMarketLedger(window.CityMarket.recalc(), false);
      } else closeMarket();
    });
  }
  if (closeMarketBtn) closeMarketBtn.addEventListener('click', closeMarket);

  if (mktDemandInput) {
    mktDemandInput.addEventListener('input', () => {
      if (mktDemandLbl) mktDemandLbl.textContent = `${Number(mktDemandInput.value).toFixed(2)}x`;
      if (window.CityMarket) renderMarketLedger(window.CityMarket.setDemand(mktDemandInput.value));
    });
  }
  if (mktRateInput) {
    mktRateInput.addEventListener('input', () => {
      if (mktRateLbl) mktRateLbl.textContent = `${Number(mktRateInput.value).toFixed(1)}%`;
      if (window.CityMarket) renderMarketLedger(window.CityMarket.setInterestRate(Number(mktRateInput.value) / 100));
    });
  }
  if (mktElasticityInput) {
    mktElasticityInput.addEventListener('input', () => {
      if (mktElasticityLbl) mktElasticityLbl.textContent = Number(mktElasticityInput.value).toFixed(2);
      if (window.CityMarket) renderMarketLedger(window.CityMarket.setSupplyElasticity(mktElasticityInput.value));
    });
  }
  if (mktShockOptimism) mktShockOptimism.addEventListener('click', () => { if (window.CityMarket) renderMarketLedger(window.CityMarket.setMoodShock(0.25)); });
  if (mktShockPanic) mktShockPanic.addEventListener('click', () => { if (window.CityMarket) renderMarketLedger(window.CityMarket.setMoodShock(-0.25)); });
  if (mktShockFomo) mktShockFomo.addEventListener('click', () => { if (window.CityMarket) renderMarketLedger(window.CityMarket.setFomoBoost(0.25)); });
  if (mktShockReset) {
    mktShockReset.addEventListener('click', () => {
      if (!window.CityMarket) return;
      if (mktDemandInput) { mktDemandInput.value = '1.0'; if (mktDemandLbl) mktDemandLbl.textContent = '1.00x'; }
      if (mktRateInput) { mktRateInput.value = '5.5'; if (mktRateLbl) mktRateLbl.textContent = '5.5%'; }
      if (mktElasticityInput) { mktElasticityInput.value = '0.45'; if (mktElasticityLbl) mktElasticityLbl.textContent = '0.45'; }
      window.CityMarket.setDemand(1.0);
      window.CityMarket.setInterestRate(0.055);
      window.CityMarket.setSupplyElasticity(0.45);
      renderMarketLedger(window.CityMarket.setMoodShock(0));
    });
  }

  // --- Search / Type-to-Jump ---
  function updateSearchResults(query) {
    const q = query.trim().toLowerCase();
    const pool = allPlots.length ? allPlots : cityData.plots;
    const matches = pool.filter((p) => {
      if (!q) return p.status !== 'empty';
      return (
        p.id.toLowerCase().includes(q) ||
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.district && p.district.toLowerCase().includes(q)) ||
        (p.buildingType && p.buildingType.toLowerCase().includes(q))
      );
    }).slice(0, 8);

    searchResults.innerHTML = '';
    if (matches.length === 0) {
      searchResults.classList.remove('is-open');
      searchInput.setAttribute('aria-expanded', 'false');
      return;
    }
    for (const p of matches) {
      const li = document.createElement('li');
      li.className = 'search-result-item';
      li.role = 'option';
      li.innerHTML = `
        <span class="search-result-title">${p.status === 'empty' ? `Open Lot ${p.id}` : p.title}</span>
        <span class="search-result-meta">${p.id}</span>
      `;
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        searchInput.value = '';
        searchResults.classList.remove('is-open');
        searchInput.setAttribute('aria-expanded', 'false');
        focusPlotWithSpiral(p);
      });
      searchResults.appendChild(li);
    }
    searchResults.classList.add('is-open');
    searchInput.setAttribute('aria-expanded', 'true');
  }

  searchInput.addEventListener('focus', () => updateSearchResults(searchInput.value));
  searchInput.addEventListener('input', () => updateSearchResults(searchInput.value));
  searchInput.addEventListener('blur', () => setTimeout(() => searchResults.classList.remove('is-open'), 150));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) return;
      const pool = allPlots.length ? allPlots : cityData.plots;
      const match = pool.find((p) =>
        p.id.toLowerCase() === q ||
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.district && p.district.toLowerCase().includes(q)) ||
        (p.buildingType && p.buildingType.toLowerCase().includes(q))
      );
      if (match) {
        searchInput.value = '';
        searchInput.blur();
        searchResults.classList.remove('is-open');
        focusPlotWithSpiral(match);
      }
    }
  });

  // --- Property Guide (steps out of front door) & Interactive 3D Interior Tour ---
  let exteriorGuide = null;
  let exteriorGuideAnim = null;
  let interiorScene = null;
  let interiorCamera = new THREE.PerspectiveCamera(56, width / height, 0.12, 80);
  let interiorControls = new THREE.OrbitControls(interiorCamera, cityCanvas);
  interiorControls.enableDamping = true;
  interiorControls.dampingFactor = 0.08;
  interiorControls.minDistance = 4;
  interiorControls.maxDistance = 22;
  interiorControls.maxPolarAngle = Math.PI * 0.48;
  interiorControls.enabled = false;

  let interiorMode = 'first'; // 'first' | 'third'
  let interiorHandbookHidden = false;
  let savedExteriorCamPos = null;
  let savedExteriorTarget = null;
  let fpYaw = -0.35;
  let fpPitch = -0.04;
  let fpDragging = false;
  let fpLastX = 0, fpLastY = 0;
  const fpKeys = new Set();
  const guideHeadWorld = new THREE.Vector3();

  function hideGuidePrompt() {
    if (guidePrompt) guidePrompt.classList.remove('is-visible');
  }

  function clearExteriorGuide() {
    if (exteriorGuide) {
      scene.remove(exteriorGuide);
      exteriorGuide = null;
    }
    exteriorGuideAnim = null;
    hideGuidePrompt();
  }

  function spawnExteriorGuide(plot) {
    clearExteriorGuide();
    if (!LEGACY_MODES.interiorGuide) return;
    if (!plot || plot.status !== 'built' || !window.CityInterior) return;
    const center = getPlotWorldCenter(plot);
    const doorZ = center.z + plot.h * TILE * 0.28;
    const standZ = center.z + plot.h * TILE * 0.44;
    const guide = window.CityInterior.createGuideFigure(THREE);
    guide.position.set(center.x, 0.08, doorZ);
    guide.userData.isGuide = true;
    guide.traverse((ch) => { if (ch.isMesh) ch.userData.isGuide = true; });
    scene.add(guide);
    exteriorGuide = guide;
    exteriorGuideAnim = {
      startZ: doorZ,
      endZ: standZ,
      elapsed: 0,
      duration: prefersReducedMotion ? 0.2 : 0.9,
    };
  }

  let lastGuideX = -9999, lastGuideY = -9999;
  function updateGuidePromptPosition() {
    if (!exteriorGuide || !guidePrompt || phase !== 'focused') {
      hideGuidePrompt();
      return;
    }
    guideHeadWorld.set(exteriorGuide.position.x, exteriorGuide.position.y + 2.15, exteriorGuide.position.z);
    guideHeadWorld.project(camera);
    if (guideHeadWorld.z > 1 || guideHeadWorld.z < -1) {
      hideGuidePrompt();
      return;
    }
    const sx = (guideHeadWorld.x * 0.5 + 0.5) * width;
    const sy = (-guideHeadWorld.y * 0.5 + 0.5) * height;
    const cx = clamp(sx, 86, Math.max(120, width - (detailSheet.classList.contains('is-open') && width > 820 ? 520 : 120)));
    const cy = clamp(sy - 16, 68, height - 80);
    if (Math.abs(cx - lastGuideX) >= 0.5 || Math.abs(cy - lastGuideY) >= 0.5) {
      lastGuideX = cx; lastGuideY = cy;
      guidePrompt.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    if (!guidePrompt.classList.contains('is-visible')) guidePrompt.classList.add('is-visible');
  }

  function updateInteriorCameraUI() {
    if (interiorFpBtn) {
      const isFp = interiorMode === 'first';
      interiorFpBtn.classList.toggle('is-active', isFp);
      interiorFpBtn.setAttribute('aria-pressed', String(isFp));
    }
    if (interiorTpBtn) {
      const isTp = interiorMode === 'third';
      interiorTpBtn.classList.toggle('is-active', isTp);
      interiorTpBtn.setAttribute('aria-pressed', String(isTp));
    }
    if (interiorHandbookBtn) {
      interiorHandbookBtn.textContent = interiorHandbookHidden ? 'Show Handbook' : 'Hide Handbook';
      interiorHandbookBtn.setAttribute('aria-pressed', String(!interiorHandbookHidden));
    }
  }

  function setInteriorMode(mode) {
    interiorMode = mode === 'third' ? 'third' : 'first';
    if (interiorMode === 'first') {
      interiorControls.enabled = false;
      interiorCamera.position.set(-2.6, 1.65, 3.6);
      fpYaw = -0.35;
      fpPitch = -0.05;
      interiorCamera.rotation.order = 'YXZ';
      interiorCamera.rotation.y = fpYaw;
      interiorCamera.rotation.x = fpPitch;
    } else {
      interiorControls.enabled = true;
      interiorCamera.position.set(10.5, 8.2, 11.2);
      interiorControls.target.set(0, 1.2, 0);
      interiorControls.update();
    }
    updateInteriorCameraUI();
  }

  let interiorGuide = null;
  let interiorGuideTipIdx = 0;
  const interiorAgentTips = [
    'Need anything? Ask about this space.',
    'Oak planks & travertine stay cool in afternoon sun.',
    'East glazing frames daylight while cutting glare.',
    'Tap Hide Handbook anytime for a full-room view.',
    'Check the Phone Market Ledger for live comps.',
  ];

  function hideInteriorGuidePrompt() {
    if (guideInteriorPrompt) guideInteriorPrompt.classList.remove('is-visible');
  }

  let lastIntGuideX = -9999, lastIntGuideY = -9999;
  function updateInteriorGuidePromptPosition() {
    if (!interiorGuide || !guideInteriorPrompt || phase !== 'interior') {
      hideInteriorGuidePrompt();
      return;
    }
    guideHeadWorld.set(interiorGuide.position.x, interiorGuide.position.y + 1.98, interiorGuide.position.z);
    guideHeadWorld.project(interiorCamera);
    // Only show when guide is in front of camera
    if (guideHeadWorld.z > 1 || guideHeadWorld.z < -1 || Math.abs(guideHeadWorld.x) > 1.05 || Math.abs(guideHeadWorld.y) > 1.05) {
      hideInteriorGuidePrompt();
      return;
    }
    const sx = (guideHeadWorld.x * 0.5 + 0.5) * width;
    const sy = (-guideHeadWorld.y * 0.5 + 0.5) * height;
    const rightMargin = (!interiorHandbookHidden && width > 820) ? 540 : 140;
    const cx = clamp(sx, 110, Math.max(150, width - rightMargin));
    const cy = clamp(sy - 18, 70, height - 100);
    if (Math.abs(cx - lastIntGuideX) >= 0.5 || Math.abs(cy - lastIntGuideY) >= 0.5) {
      lastIntGuideX = cx; lastIntGuideY = cy;
      guideInteriorPrompt.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    if (!guideInteriorPrompt.classList.contains('is-visible')) guideInteriorPrompt.classList.add('is-visible');
  }

  function enterInteriorTour(plot) {
    const targetPlot = plot || activeDetailPlot;
    if (!targetPlot || !window.CityInterior) return;
    if (window.CityLife) window.CityLife.cancelCamera();
    hideGuidePrompt();
    savedExteriorCamPos = camera.position.clone();
    savedExteriorTarget = controls.target.clone();
    controls.enabled = false;
    camera.clearViewOffset();

    const built = window.CityInterior.buildInteriorScene(THREE, targetPlot);
    interiorScene = built.scene;
    interiorGuide = built.guide || null;
    interiorGuideTipIdx = 0;
    if (guideInteriorPrompt) guideInteriorPrompt.textContent = interiorAgentTips[0];
    interiorHandbookHidden = false;
    interiorCamera.aspect = width / height;
    interiorCamera.updateProjectionMatrix();
    setPhase('interior');
    setInteriorMode('first');
    if (width > 820) {
      const off = Math.min(width * 0.46, 540) * 0.42;
      interiorCamera.setViewOffset(width, height, off, 0, width, height);
    } else {
      interiorCamera.clearViewOffset();
    }
    updateInteriorCameraUI();
  }

  function exitInteriorTour() {
    if (phase !== 'interior') return;
    hideInteriorGuidePrompt();
    interiorControls.enabled = false;
    interiorScene = null;
    interiorGuide = null;
    interiorCamera.clearViewOffset();
    interiorHandbookHidden = false;
    if (activeDetailPlot && !detailSheet.classList.contains('is-open')) {
      detailSheet.classList.add('is-open');
      detailSheet.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => detailSheet.classList.add('is-book-open'));
    }
    if (savedExteriorCamPos && savedExteriorTarget) {
      camera.position.copy(savedExteriorCamPos);
      controls.target.copy(savedExteriorTarget);
    }
    controls.enabled = true;
    targetViewOffset = width > 820 ? Math.min(width * 0.46, 540) * 0.5 : 0;
    setPhase('focused');
    updateGuidePromptPosition();
  }

  function toggleInteriorHandbook() {
    interiorHandbookHidden = !interiorHandbookHidden;
    if (interiorHandbookHidden) {
      detailSheet.classList.remove('is-book-open', 'is-open');
      detailSheet.setAttribute('aria-hidden', 'true');
      interiorCamera.clearViewOffset();
    } else {
      detailSheet.classList.add('is-open');
      detailSheet.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => detailSheet.classList.add('is-book-open'));
      if (width > 820) {
        const off = Math.min(width * 0.46, 540) * 0.42;
        interiorCamera.setViewOffset(width, height, off, 0, width, height);
      }
    }
    updateInteriorCameraUI();
  }

  function cycleInteriorAgentPrompt() {
    if (!guideInteriorPrompt) return;
    interiorGuideTipIdx = (interiorGuideTipIdx + 1) % interiorAgentTips.length;
    guideInteriorPrompt.textContent = interiorAgentTips[interiorGuideTipIdx];
  }

  if (guidePrompt) guidePrompt.addEventListener('click', (e) => { e.stopPropagation(); enterInteriorTour(activeDetailPlot); });
  if (guideInteriorPrompt) guideInteriorPrompt.addEventListener('click', (e) => { e.stopPropagation(); cycleInteriorAgentPrompt(); });
  if (interiorFpBtn) interiorFpBtn.addEventListener('click', () => setInteriorMode('first'));
  if (interiorTpBtn) interiorTpBtn.addEventListener('click', () => setInteriorMode('third'));
  if (interiorHandbookBtn) interiorHandbookBtn.addEventListener('click', toggleInteriorHandbook);
  if (interiorExitBtn) interiorExitBtn.addEventListener('click', exitInteriorTour);

  // --- Click 3D Property / Guide Raycast & 1st-Person Interior Look ---
  const raycaster = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let downX = 0, downY = 0;
  cityCanvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY;
    if (phase === 'interior' && interiorMode === 'first') {
      fpDragging = true; fpLastX = e.clientX; fpLastY = e.clientY;
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!fpDragging || phase !== 'interior' || interiorMode !== 'first') return;
    const dx = e.clientX - fpLastX;
    const dy = e.clientY - fpLastY;
    fpLastX = e.clientX; fpLastY = e.clientY;
    fpYaw -= dx * 0.0045;
    fpPitch = clamp(fpPitch - dy * 0.0038, -0.55, 0.55);
    interiorCamera.rotation.order = 'YXZ';
    interiorCamera.rotation.y = fpYaw;
    interiorCamera.rotation.x = fpPitch;
  });
  window.addEventListener('pointerup', () => { fpDragging = false; });

  cityCanvas.addEventListener('pointerup', (e) => {
    if (phase !== 'city' && phase !== 'focused') return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    ptr.x = (e.clientX / width) * 2 - 1;
    ptr.y = -(e.clientY / height) * 2 + 1;
    raycaster.setFromCamera(ptr, camera);

    if (window.CityLife && window.CityLife.handleCanvasClick(raycaster)) return;

    if (exteriorGuide && phase === 'focused') {
      const gHits = raycaster.intersectObject(exteriorGuide, true);
      if (gHits.length > 0) {
        enterInteriorTour(activeDetailPlot);
        return;
      }
    }

    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length > 0) {
      const plot = findAnyPlot(hits[0].object.userData.plotId);
      if (plot) focusPlotWithSpiral(plot);
    } else if (activeAnalyticsPlot) {
      closeBuildingAnalytics();
    }
  });

  enterCta.addEventListener('click', (e) => { e.stopPropagation(); triggerDive(); });
  if (brandBtn) {
    brandBtn.addEventListener('click', () => {
      if (phase === 'focused' || phase === 'spiraling') closeDetailSheet();
      else if (activeAnalyticsPlot) closeBuildingAnalytics();
      else if (phase === 'city') driveToRegion('downtown');
    });
  }
  backToSkyBtn.addEventListener('click', () => { clearExteriorGuide(); closeBuildingAnalytics(); triggerAscend(); });
  backToCityBtn.addEventListener('click', () => {
    if (phase === 'interior') exitInteriorTour();
    else { clearExteriorGuide(); closeDetailSheet(); }
  });
  timelineBtn.addEventListener('click', () => {
    const open = !timelineSheet.classList.contains('is-open');
    clearExteriorGuide();
    closeBuildingAnalytics();
    closeDetailSheet();
    if (open) {
      closeMarket();
      timelineSheet.classList.add('is-open');
      timelineSheet.setAttribute('aria-hidden', 'false');
      timelineBtn.setAttribute('aria-expanded', 'true');
      viewport.dataset.drawer = 'open';
    } else closeTimeline();
  });
  closeTimelineBtn.addEventListener('click', closeTimeline);

  viewport.addEventListener('click', (e) => {
    if (window.CityLife && window.CityLife.isIntro()) { window.CityLife.skipIntro(); e.stopPropagation(); return; }
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('.notebook-stage') || e.target.closest('.analytics-sidebar') || e.target.closest('.blueprint-overlay') || e.target.closest('#council-sheet') || e.target.closest('#interior-bar') || e.target.closest('.onboarding-layer')) return;
    if (phase === 'sky' || phase === 'intro') triggerDive();
  });

  window.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / width) * 2 - 1;
    mouseY = (e.clientY / height) * 2 - 1;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && window.CityLife && window.CityLife.handleEscape()) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (e.target.closest && (e.target.closest('.onboarding-layer') || e.target.closest('.onboarding-bar'))) return;
    const k = e.key.toLowerCase();
    fpKeys.add(k);
    if ((phase === 'city' || phase === 'focused') && (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright')) {
      e.preventDefault();
      if (returnState) { returnState = null; controls.enabled = true; }
      if (window.CityLife && typeof window.CityLife.cancelCamera === 'function') window.CityLife.cancelCamera();
    } else if ((phase === 'city' || phase === 'focused') && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'q' || k === 'e')) {
      if (returnState) { returnState = null; controls.enabled = true; }
      if (window.CityLife && typeof window.CityLife.cancelCamera === 'function') window.CityLife.cancelCamera();
    }
    if ((e.key === 'Enter' || e.key === ' ') && (phase === 'sky' || phase === 'intro')) {
      e.preventDefault(); triggerDive();
    } else if (e.key === 'Escape') {
      if (blueprintOverlay && blueprintOverlay.classList.contains('is-open')) closeBlueprint();
      else if (activeAnalyticsPlot) closeBuildingAnalytics();
      else if (phase === 'interior') exitInteriorTour();
      else if (detailSheet.classList.contains('is-open') || phase === 'spiraling') { clearExteriorGuide(); closeDetailSheet(); }
      else if (marketSheet && marketSheet.classList.contains('is-open')) closeMarket();
      else if (timelineSheet.classList.contains('is-open')) closeTimeline();
    }
  });
  window.addEventListener('keyup', (e) => fpKeys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => fpKeys.clear());

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    interiorCamera.aspect = width / height;
    interiorCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // --- Main Render Loop ---
  const DIVE_DURATION = prefersReducedMotion ? 0.8 : 2.1;
  const ASCEND_DURATION = prefersReducedMotion ? 0.7 : 1.6;
  let last = performance.now();

  let lastUserInputTime = performance.now();
  let lastIdleRender = 0;
  const markActive = () => { lastUserInputTime = performance.now(); };
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'].forEach((ev) => {
    window.addEventListener(ev, markActive, { passive: true });
  });

  function animate(now) {
    requestAnimationFrame(animate);
    if (document.hidden) return;
    if (blueprintOverlay && blueprintOverlay.classList.contains('is-open')) {
      last = now;
      return;
    }
    const isTransitioning = phase === 'diving' || phase === 'ascending' || phase === 'spiraling' || phase === 'traveling' || !!roadDriveState || !!returnState || fpDragging || fpKeys.size > 0 || !!exteriorGuideAnim || (window.CityLife && window.CityLife.isAnimating());
    const isRecentlyActive = (now - lastUserInputTime) < 1200;
    if (!isTransitioning && !isRecentlyActive && (now - lastIdleRender) < 33) {
      return;
    }
    lastIdleRender = now;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    globalTime += dt;
    phaseTime += dt;
    smoothMX = lerp(smoothMX, mouseX, clamp(dt * 3, 0, 1));
    smoothMY = lerp(smoothMY, mouseY, clamp(dt * 3, 0, 1));

    // Handle isolated 3D Interior Tour mode
    if (phase === 'interior' && interiorScene) {
      if (interiorMode === 'first') {
        const speed = 4.2 * dt;
        const forwardX = -Math.sin(fpYaw), forwardZ = -Math.cos(fpYaw);
        const rightX = Math.cos(fpYaw), rightZ = -Math.sin(fpYaw);
        let mx = 0, mz = 0;
        if (fpKeys.has('w') || fpKeys.has('arrowup')) { mx += forwardX; mz += forwardZ; }
        if (fpKeys.has('s') || fpKeys.has('arrowdown')) { mx -= forwardX; mz -= forwardZ; }
        if (fpKeys.has('d') || fpKeys.has('arrowright')) { mx += rightX; mz += rightZ; }
        if (fpKeys.has('a') || fpKeys.has('arrowleft')) { mx -= rightX; mz -= rightZ; }
        const len = Math.hypot(mx, mz);
        if (len > 0) {
          interiorCamera.position.x = clamp(interiorCamera.position.x + (mx / len) * speed, -5.2, 5.2);
          interiorCamera.position.z = clamp(interiorCamera.position.z + (mz / len) * speed, -4.2, 4.4);
        }
      } else {
        interiorControls.update();
      }
      if (interiorGuide && !prefersReducedMotion) {
        const targetAngle = Math.atan2(
          interiorCamera.position.x - interiorGuide.position.x,
          interiorCamera.position.z - interiorGuide.position.z
        );
        let deltaA = targetAngle - interiorGuide.rotation.y;
        while (deltaA > Math.PI) deltaA -= Math.PI * 2;
        while (deltaA < -Math.PI) deltaA += Math.PI * 2;
        interiorGuide.rotation.y += deltaA * clamp(dt * 3.0, 0, 1);
        if (interiorGuide.userData.torso) {
          interiorGuide.userData.torso.position.y = 0.745 + Math.sin(globalTime * 1.8) * 0.006;
        }
        if (interiorGuide.userData.head) {
          interiorGuide.userData.head.rotation.x = Math.sin(globalTime * 1.1) * 0.03;
        }
      }
      updateInteriorGuidePromptPosition();
      if (window.CityMarket && cityBuilt) {
        marketTickAcc += dt;
        if (marketTickAcc >= 2.0) {
          marketTickAcc = 0;
          const summary = window.CityMarket.step(2.0);
          if ((marketSheet && marketSheet.classList.contains('is-open')) || detailSheet.classList.contains('is-open')) {
            renderMarketLedger(summary);
          }
        }
      }
      renderer.render(interiorScene, interiorCamera);
      return;
    }

    // Drift instanced 3D cloud deck gently when visible (zero per-cluster matrix churn)
    const showClouds = phase === 'sky' || phase === 'intro' || phase === 'diving' || phase === 'ascending';
    if (showClouds) {
      cloudDeckGroup.position.x = Math.sin(globalTime * 0.08) * 5;
      if (phase === 'sky' || phase === 'intro') {
        setCloudDeckOpacity(1.0);
      }
    } else {
      setCloudDeckOpacity(0.0);
    }

    // Ambient city motion
    for (let i = 0; i < craneBooms.length; i++) {
      craneBooms[i].rotation.y = Math.sin(globalTime * 0.25 + i) * 0.45;
    }
    // Sync road vehicles 1:1 with real commuting residents (0 fake filler cars)
    if (window.CityLife && cityBuilt) {
      const lifeState = window.CityLife.getState();
      const residents = (lifeState && lifeState.roles && Array.isArray(lifeState.roles.residents))
        ? lifeState.roles.residents
        : [];
      const seenIds = new Set();
      for (let i = 0; i < residents.length; i++) {
        const r = residents[i];
        const commuting = r.mode === 'toWork' || r.mode === 'toHome';
        if (!commuting || !r.world) {
          const prevCar = agentVehicles.get(r.id);
          if (prevCar) prevCar.visible = false;
          agentLastPos.set(r.id, r.world ? { x: r.world.x, z: r.world.z } : null);
          continue;
        }
        seenIds.add(r.id);
        let car = agentVehicles.get(r.id);
        if (!car) {
          car = new THREE.Group();
          car.name = 'commuter-' + r.id;
          const colorHex = residentVehiclePalette[r.id] || 0x4b5560;
          const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.42 });
          const tailMat = new THREE.MeshStandardMaterial({ color: 0xa63a32, emissive: 0x6e201b, emissiveIntensity: 0.35, roughness: 0.4 });
          // Enclosed modern sedan/EV (resident standing mesh hides while inside)
          addBox(car, 0.88, 0.3, 1.72, 0, 0.14, 0, bodyMat, true);         // lower chassis
          addBox(car, 0.78, 0.28, 0.94, 0, 0.44, -0.06, MAT.glass, false); // wraparound cabin glass
          addBox(car, 0.74, 0.08, 0.86, 0, 0.71, -0.08, bodyMat, true);    // contoured roof cap
          addBox(car, 0.22, 0.09, 0.05, -0.26, 0.26, 0.86, MAT.warmGlow, false); // headlight L
          addBox(car, 0.22, 0.09, 0.05, 0.26, 0.26, 0.86, MAT.warmGlow, false);  // headlight R
          addBox(car, 0.22, 0.08, 0.05, -0.26, 0.26, -0.86, tailMat, false);     // taillight L
          addBox(car, 0.22, 0.08, 0.05, 0.26, 0.26, -0.86, tailMat, false);      // taillight R
          addBox(car, 0.15, 0.22, 0.3, -0.44, 0.03, 0.54, MAT.darkSteel, false);
          addBox(car, 0.15, 0.22, 0.3, 0.44, 0.03, 0.54, MAT.darkSteel, false);
          addBox(car, 0.15, 0.22, 0.3, -0.44, 0.03, -0.54, MAT.darkSteel, false);
          addBox(car, 0.15, 0.22, 0.3, 0.44, 0.03, -0.54, MAT.darkSteel, false);
          worldGroup.add(car);
          agentVehicles.set(r.id, car);
        }
        car.visible = true;
        car.position.set(r.world.x, 0.02, r.world.z);
        const last = agentLastPos.get(r.id);
        if (last) {
          const dx = r.world.x - last.x;
          const dz = r.world.z - last.z;
          if (Math.abs(dx) + Math.abs(dz) > 0.005) {
            car.rotation.y = Math.atan2(dx, dz);
          }
        }
        agentLastPos.set(r.id, { x: r.world.x, z: r.world.z });
      }
      for (const [id, car] of agentVehicles.entries()) {
        if (!seenIds.has(id)) car.visible = false;
      }
    }

    if (window.LivingRegion && cityBuilt) {
      window.LivingRegion.update(dt, globalTime);
    }
    if (window.CityRealism && cityBuilt) {
      window.CityRealism.update(dt, globalTime);
    }

    const prevOffset = activeViewOffset;
    if (Math.abs(targetViewOffset - activeViewOffset) < 0.6) {
      activeViewOffset = targetViewOffset;
    } else {
      activeViewOffset = lerp(activeViewOffset, targetViewOffset, clamp(dt * 5.2, 0, 1));
    }
    if (Math.abs(activeViewOffset - prevOffset) >= 0.8 || (targetViewOffset === 0 && activeViewOffset !== 0 && Math.abs(activeViewOffset) < 0.8)) {
      if (Math.abs(activeViewOffset) >= 0.8) camera.setViewOffset(width, height, activeViewOffset, 0, width, height);
      else { camera.clearViewOffset(); activeViewOffset = 0; }
    }

    if (exteriorGuideAnim && exteriorGuide) {
      exteriorGuideAnim.elapsed += dt;
      const gt = easeOutQuart(clamp(exteriorGuideAnim.elapsed / exteriorGuideAnim.duration, 0, 1));
      exteriorGuide.position.z = lerp(exteriorGuideAnim.startZ, exteriorGuideAnim.endZ, gt);
      if (gt >= 1) exteriorGuideAnim = null;
    }

    // Avatar in the world: intro, walking, speech bubble, name button and follow camera.
    if (window.CityLife) window.CityLife.update(dt, now);
    if (window.CityLife && window.CityLife.drivesCamera()) hideGuidePrompt();

    if (phase === 'traveling' && roadDriveState) {
      hideGuidePrompt();
      roadDriveState.elapsed += dt;
      const rawT = clamp(roadDriveState.elapsed / roadDriveState.duration, 0, 1);
      const t = easeInOutCubic(rawT);
      const u = roadDriveState.reverse ? (1 - t) : t;
      const roadPt = roadDriveState.curve.getPointAt(u);
      const lookU = clamp(roadDriveState.reverse ? (u - 0.14) : (u + 0.14), 0, 1);
      const lookPt = roadDriveState.curve.getPointAt(lookU);

      // Blend smoothly from start overview -> low scenic coastal road drive -> destination overview
      const driveBlend = Math.sin(rawT * Math.PI);
      const roadCamPos = _tmpRoadPos.set(roadPt.x + 8, 12.5 + Math.sin(rawT * Math.PI) * 3.5, roadPt.z + (roadDriveState.reverse ? 10 : -10));
      const roadTarget = _tmpRoadTarget.set(lookPt.x, 1.4, lookPt.z);

      camera.position.lerpVectors(roadDriveState.startPos, roadDriveState.endPos, t);
      camera.position.lerp(roadCamPos, driveBlend * 0.86);
      controls.target.lerpVectors(roadDriveState.startTarget, roadDriveState.endTarget, t);
      controls.target.lerp(roadTarget, driveBlend * 0.82);
      camera.lookAt(controls.target);

      if (rawT >= 1) {
        camera.position.copy(roadDriveState.endPos);
        controls.target.copy(roadDriveState.endTarget);
        roadDriveState = null;
        if (regionToggleBtn) regionToggleBtn.disabled = false;
        controls.enabled = true;
        setPhase('city');
      }
    } else if (phase === 'spiraling' && spiralState) {
      hideGuidePrompt();
      spiralState.elapsed += dt;
      const rawT = clamp(spiralState.elapsed / spiralState.duration, 0, 1);
      const t = easeInOutCubic(rawT);
      const theta = spiralState.startTheta + Math.PI * 2 * t;
      const radius = lerp(spiralState.startRadius, spiralState.endRadius, easeOutQuart(rawT));
      const y = lerp(spiralState.startHeight, spiralState.endHeight, t);

      controls.target.lerpVectors(spiralState.startTarget, spiralState.targetPos, easeOutQuart(rawT));
      camera.position.set(
        controls.target.x + Math.cos(theta) * radius,
        controls.target.y + y,
        controls.target.z + Math.sin(theta) * radius
      );
      camera.lookAt(controls.target);

      if (rawT > 0.7 && !detailSheet.classList.contains('is-open')) {
        populateDetailSheet(spiralState.plot);
      }
      if (rawT >= 1) {
        controls.enabled = true;
        setPhase('focused');
        spawnExteriorGuide(spiralState.plot);
      }
    } else if (returnState) {
      hideGuidePrompt();
      returnState.elapsed += dt;
      const rt = clamp(returnState.elapsed / returnState.duration, 0, 1);
      const ease = easeInOutCubic(rt);
      camera.position.lerpVectors(returnState.startPos, returnState.endPos, ease);
      controls.target.lerpVectors(returnState.startTarget, returnState.endTarget, ease);
      camera.lookAt(controls.target);
      if (rt >= 1) {
        returnState = null;
        controls.enabled = true;
      }
    } else if (phase === 'city' || phase === 'focused') {
      if (fpKeys.size > 0 && controls.enabled) {
        let fwdIn = 0;
        let rightIn = 0;
        let yawIn = 0;
        let zoomIn = 0;
        if (fpKeys.has('arrowup') || fpKeys.has('w')) fwdIn += 1;
        if (fpKeys.has('arrowdown') || fpKeys.has('s')) fwdIn -= 1;
        if (fpKeys.has('arrowright') || fpKeys.has('d')) rightIn += 1;
        if (fpKeys.has('arrowleft') || fpKeys.has('a')) rightIn -= 1;
        if (fpKeys.has('q')) yawIn += 1;
        if (fpKeys.has('e')) yawIn -= 1;
        if (fpKeys.has('=') || fpKeys.has('+')) zoomIn += 1;
        if (fpKeys.has('-') || fpKeys.has('_')) zoomIn -= 1;
        const boost = fpKeys.has('shift') ? 2.1 : 1.0;
        if (fwdIn !== 0 || rightIn !== 0) {
          const fx = controls.target.x - camera.position.x;
          const fz = controls.target.z - camera.position.z;
          const flen = Math.hypot(fx, fz) || 1;
          const fnx = fx / flen;
          const fnz = fz / flen;
          // Right vector perpendicular to forward on XZ plane: (fnx, fnz) x (0, 1) = (-fnz, fnx)
          const rnx = -fnz;
          const rnz = fnx;
          const dist = camera.position.distanceTo(controls.target);
          const speed = clamp(dist * 0.52, 12, 54) * boost * dt;
          const mx = fnx * fwdIn + rnx * rightIn;
          const mz = fnz * fwdIn + rnz * rightIn;
          const mlen = Math.hypot(mx, mz) || 1;
          const dx = (mx / mlen) * speed;
          const dz = (mz / mlen) * speed;
          const nextTx = clamp(controls.target.x + dx, -110, 110);
          const nextTz = clamp(controls.target.z + dz, -90, 225);
          const sdx = nextTx - controls.target.x;
          const sdz = nextTz - controls.target.z;
          controls.target.x = nextTx;
          controls.target.z = nextTz;
          camera.position.x += sdx;
          camera.position.z += sdz;
        }
        if (yawIn !== 0) {
          const angle = yawIn * 1.15 * boost * dt;
          const ox = camera.position.x - controls.target.x;
          const oz = camera.position.z - controls.target.z;
          const ca = Math.cos(angle);
          const sa = Math.sin(angle);
          camera.position.x = controls.target.x + ox * ca - oz * sa;
          camera.position.z = controls.target.z + ox * sa + oz * ca;
        }
        if (zoomIn !== 0) {
          const ox = camera.position.x - controls.target.x;
          const oy = camera.position.y - controls.target.y;
          const oz = camera.position.z - controls.target.z;
          const dist = Math.hypot(ox, oy, oz) || 1;
          const nextDist = clamp(dist * (1 - zoomIn * 0.9 * boost * dt), controls.minDistance, controls.maxDistance);
          const scale = nextDist / dist;
          camera.position.set(
            controls.target.x + ox * scale,
            controls.target.y + oy * scale,
            controls.target.z + oz * scale
          );
        }
      }
      controls.update();
      if (phase === 'focused') updateGuidePromptPosition();
      else hideGuidePrompt();
    }

    if (phase === 'sky' || phase === 'intro') {
      hideGuidePrompt();
      camera.position.set(SKY_CAM_POS.x + smoothMX * 6, SKY_CAM_POS.y + Math.sin(globalTime * 0.25) * 1.4 - smoothMY * 3, SKY_CAM_POS.z);
      camera.lookAt(SKY_CAM_TARGET);
      if (lastCloudVeilOpacity !== '0') { cloudVeil.style.opacity = '0'; lastCloudVeilOpacity = '0'; }
    } else if (phase === 'diving') {
      const p = clamp(phaseTime / DIVE_DURATION, 0, 1);
      const ease = easeInOutCubic(p);
      camera.position.lerpVectors(SKY_CAM_POS, DEFAULT_CAM_POS, ease);
      _tmpLook.lerpVectors(SKY_CAM_TARGET, DEFAULT_CAM_TARGET, ease);
      camera.lookAt(_tmpLook);
      const f = clamp((p - 0.16) / 0.68, 0, 1);
      setCloudDeckOpacity(1 - f * f * (3 - 2 * f));
      const veilStr = String(clamp(Math.exp(-Math.pow((p - 0.44) / 0.15, 2)) * 0.58, 0, 0.58));
      cloudVeil.style.opacity = veilStr; lastCloudVeilOpacity = veilStr;
      if (p >= 1) {
        setCloudDeckOpacity(0);
        cloudVeil.style.opacity = '0'; lastCloudVeilOpacity = '0';
        controls.target.copy(DEFAULT_CAM_TARGET);
        camera.position.copy(DEFAULT_CAM_POS);
        controls.enabled = true;
        setPhase('city');
      }
    } else if (phase === 'ascending') {
      const p = clamp(phaseTime / ASCEND_DURATION, 0, 1);
      const ease = easeInOutCubic(p);
      camera.position.lerpVectors(DEFAULT_CAM_POS, SKY_CAM_POS, ease);
      _tmpLook.lerpVectors(DEFAULT_CAM_TARGET, SKY_CAM_TARGET, ease);
      camera.lookAt(_tmpLook);
      const f = clamp((p - 0.14) / 0.68, 0, 1);
      setCloudDeckOpacity(f * f * (3 - 2 * f));
      const veilStr = String(clamp(Math.exp(-Math.pow((p - 0.52) / 0.15, 2)) * 0.58, 0, 0.58));
      cloudVeil.style.opacity = veilStr; lastCloudVeilOpacity = veilStr;
      if (p >= 1) {
        setCloudDeckOpacity(1);
        cloudVeil.style.opacity = '0'; lastCloudVeilOpacity = '0';
        setPhase('intro');
      }
    }

    if (window.CityMarket && cityBuilt) {
      marketTickAcc += dt;
      if (marketTickAcc >= 2.0) {
        marketTickAcc = 0;
        const summary = window.CityMarket.step(2.0);
        if (marketSheet && marketSheet.classList.contains('is-open')) {
          renderMarketLedger(summary);
        } else if (detailSheet.classList.contains('is-open') && activeDetailPlot) {
          renderDetailMarket(activeDetailPlot);
        }
        if (activeAnalyticsPlot && analyticsSidebar && analyticsSidebar.classList.contains('is-open')) {
          renderBuildingAnalytics(activeAnalyticsPlot);
        }
      }
    }

    renderer.render(scene, camera);
  }

  let marketTickAcc = 0;
  let lastCloudVeilOpacity = '0';
  const _tmpLook = new THREE.Vector3();
  const _tmpRoadPos = new THREE.Vector3();
  const _tmpRoadTarget = new THREE.Vector3();
  const cachedRoadMaxCol = 40;
  requestAnimationFrame(animate);
})();
