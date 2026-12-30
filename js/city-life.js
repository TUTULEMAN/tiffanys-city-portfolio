/* Tiffany's City: avatar enters the world (pass 1B-4).
   A linked avatar lives in the city: spawns at a residential house, plays a
   once-only intro, walks between places that match its interests, and can be
   followed by the camera from its name button. Classic script because it shares
   the city scene with app.js. Stats and records stay in the ES modules. */
(function (global) {
  'use strict';

  const WALK_SPEED = 5.6;
  const WORK_SECONDS = 3.2;
  const SPIRAL_SECONDS = 2.8;
  const LINE2_AT = 1.4;
  const SPEECH_END = 3.6;
  const FOLLOW_OFFSET = { x: 4.2, y: 2.7, z: 4.8 };
  const HOME_Y = 0.08;
  const LINE_ONE = "I'm home.";
  const LINE_TWO = "My journey is beginning.";

  let ctx = null;
  let pendingSync = null;
  let state = null;
  let intro = null;
  let follow = null;
  let pendingIntro = false;
  let fx = null;
  let activityCount = 0;
  let dom = {};
  let three = null;
  const materials = new Map();
  let smokeGeo = null;
  let confettiGeo = null;
  let confettiMats = null;

  // World roles: residents, officers and leak response. Data and lines come from js/roles.js.
  let rolesData = null;
  let residentStates = [];
  let officerStates = [];
  let leakQueue = [];
  let residentBubble = null;
  let officerBubble = null;
  let doorTimer = 20;
  let visitorTimer = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hashId = (id) => {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return h;
  };

  // --- Shared helpers tied to the city scene ---
  function plotById(id) {
    return ctx.getPlots().find((p) => p.id === id) || null;
  }

  function plotCenter(plot) {
    if (plot && plot.worldPos) return { x: plot.worldPos.x, z: plot.worldPos.z };
    return ctx.gridToWorld(plot.gx + plot.w * 0.5, plot.gy + plot.h * 0.5);
  }

  // Yard point in front of a built plot, aligned with the street-facing door (plot.rotY).
  function yardPoint(plot, side = 0) {
    const center = plotCenter(plot);
    const rot = plot.rotY || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const localX = side * 0.9;
    const fullW = plot.worldSize ? plot.worldSize.w : plot.w * ctx.TILE;
    const fullD = plot.worldSize ? plot.worldSize.d : plot.h * ctx.TILE;
    const halfForward = Math.abs(sin) > 0.5 ? fullW : fullD;
    const localZ = halfForward * 0.48;
    return {
      x: center.x + localX * cos + localZ * sin,
      z: center.z - localX * sin + localZ * cos,
    };
  }

  function homePlotFor(avatarId) {
    const homes = ctx.getPlots()
      .filter((p) => p.district === 'residential' && p.status === 'built')
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!homes.length) return plotById('R1') || ctx.getPlots()[0] || null;
    return homes[hashId(avatarId) % homes.length];
  }

  // Road-aware route: walk to the nearest crossing, along roads, then to the door.
  function nearestCrossing(p) {
    const roads = ctx.getRoads();
    const colWorld = (c) => (c + 0.5 - roads.nCols * 0.5) * ctx.TILE;
    const rowWorld = (r) => (r + 0.5 - roads.nRows * 0.5) * ctx.TILE;
    let bestCol = roads.cols[0];
    let bestRow = roads.rows[0];
    for (const c of roads.cols) if (Math.abs(colWorld(c) - p.x) < Math.abs(colWorld(bestCol) - p.x)) bestCol = c;
    for (const r of roads.rows) if (Math.abs(rowWorld(r) - p.z) < Math.abs(rowWorld(bestRow) - p.z)) bestRow = r;
    return { x: colWorld(bestCol), z: rowWorld(bestRow) };
  }

  function pathLength(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    return total;
  }

  // Advance an entity along its path. Returns true when the last point is reached.
  function advancePath(entity, speed, dt) {
    let remaining = speed * dt;
    let arrived = entity.pathIndex >= entity.path.length;
    while (remaining > 0 && entity.pathIndex < entity.path.length) {
      const next = entity.path[entity.pathIndex];
      const dx = next.x - entity.pos.x;
      const dz = next.z - entity.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= remaining) {
        entity.pos.x = next.x;
        entity.pos.z = next.z;
        remaining -= dist;
        entity.pathIndex += 1;
        if (dist > 0.001) entity.rot = Math.atan2(dx, dz);
        arrived = entity.pathIndex >= entity.path.length;
      } else {
        entity.pos.x += (dx / dist) * remaining;
        entity.pos.z += (dz / dist) * remaining;
        entity.rot = Math.atan2(dx, dz);
        remaining = 0;
        arrived = false;
      }
    }
    return arrived;
  }

  function buildPath(from, to) {
    const a = nearestCrossing(from);
    const b = nearestCrossing(to);
    const via = [
      [{ x: from.x, z: from.z }, a, { x: b.x, z: a.z }, b, { x: to.x, z: to.z }],
      [{ x: from.x, z: from.z }, a, { x: a.x, z: b.z }, b, { x: to.x, z: to.z }],
    ];
    return pathLength(via[0]) <= pathLength(via[1]) ? via[0] : via[1];
  }

  function matFor(hex, roughness, metalness) {
    const key = `${hex}|${roughness}|${metalness}`;
    if (!materials.has(key)) {
      materials.set(key, new three.MeshStandardMaterial({ color: hex, roughness, metalness }));
    }
    return materials.get(key);
  }

  // Reuse the guide figure from the interior module and recolor it to the avatar design.
  function buildFigure(palette) {
    if (!global.CityInterior || typeof global.CityInterior.createGuideFigure !== 'function') return null;
    const figure = global.CityInterior.createGuideFigure(three);
    if (!figure) return null;
    const swaps = new Map();
    const hides = new Set();
    const recolor = (orig) => {
      const hex = orig.color.getHex();
      if (hex === 0xeae4d6) return null;
      let target = null;
      if (hex === 0x2c3430) target = palette.top;
      else if (hex === 0x202326) target = palette.pants;
      else if (hex === 0xedeae2) target = palette.accent;
      else if (hex === 0xdab99c) target = palette.skin;
      else if (hex === 0x271f1a) target = palette.hair;
      if (target === null) return orig;
      const colorHex = new three.Color(target).getHex();
      return matFor(colorHex, orig.roughness, orig.metalness);
    };
    figure.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (!swaps.has(obj.material)) swaps.set(obj.material, recolor(obj.material));
      const next = swaps.get(obj.material);
      if (next === null) hides.add(obj);
      else if (next !== obj.material) obj.material = next;
    });
    hides.forEach((mesh) => { mesh.visible = false; });
    return figure;
  }

  // --- Intro effects: smoke puffs and confetti around the landing ---
  function ensureFx() {
    if (fx) return;
    if (!smokeGeo) {
      smokeGeo = new three.IcosahedronGeometry(0.3, 0);
      confettiGeo = new three.BoxGeometry(0.11, 0.04, 0.025);
      confettiMats = [0xe8b05a, 0x7fb6c9, 0xc96f5a, 0x8fb37a, 0xf0e6d2].map((color) => new three.MeshBasicMaterial({ color }));
    }
    fx = { group: new three.Group(), smoke: [], confetti: [] };
    ctx.scene.add(fx.group);
  }

  function clearFx() {
    if (!fx) return;
    ctx.scene.remove(fx.group);
    fx = null;
  }

  function startFx(x, z, reduced) {
    clearFx();
    if (reduced) return;
    ensureFx();
    const rand = (() => {
      let s = 0x1b24;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    })();
    const smokeMat = matSmoke();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const mesh = new three.Mesh(smokeGeo, smokeMat);
      mesh.position.set(x + Math.cos(a) * 0.35, 0.2, z + Math.sin(a) * 0.35);
      mesh.castShadow = false;
      fx.group.add(mesh);
      fx.smoke.push({ mesh, vx: Math.cos(a) * (0.9 + rand() * 0.6), vz: Math.sin(a) * (0.9 + rand() * 0.6), vy: 0.9 + rand() * 0.7, t: 0, life: 1.2 + rand() * 0.5 });
    }
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2;
      const mesh = new three.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
      mesh.position.set(x, 0.6 + rand() * 0.5, z);
      mesh.castShadow = false;
      fx.group.add(mesh);
      const speed = 2.2 + rand() * 2.6;
      fx.confetti.push({
        mesh, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: 3.6 + rand() * 2.8,
        rx: (rand() - 0.5) * 12, rz: (rand() - 0.5) * 12, t: 0, life: 1.4 + rand() * 0.5,
      });
    }
  }

  let smokeMatCache = null;
  function matSmoke() {
    if (!smokeMatCache) smokeMatCache = new three.MeshBasicMaterial({ color: 0xece8e0, transparent: true, opacity: 0.8, depthWrite: false });
    return smokeMatCache;
  }

  function updateFx(dt) {
    if (!fx) return;
    const alive = { smoke: [], confetti: [] };
    for (const p of fx.smoke) {
      p.t += dt;
      if (p.t >= p.life) { fx.group.remove(p.mesh); continue; }
      const k = p.t / p.life;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.position.y += p.vy * dt * (1 - k);
      const s = 0.5 + k * 2.2;
      p.mesh.scale.set(s, s * 0.8, s);
      alive.smoke.push(p);
    }
    for (const c of fx.confetti) {
      c.t += dt;
      if (c.t >= c.life) { fx.group.remove(c.mesh); continue; }
      c.vy -= 9.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.position.y = Math.max(0.04, c.mesh.position.y + c.vy * dt);
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.z += c.rz * dt;
      alive.confetti.push(c);
    }
    fx.smoke = alive.smoke;
    fx.confetti = alive.confetti;
  }

  // --- Avatar setup and teardown ---
  function removeAvatar() {
    cancelCamera();
    if (state && state.figure) ctx.scene.remove(state.figure);
    state = null;
    activityCount = 0;
    hideOverlays();
  }

  function paletteKey(palette) {
    return [palette.top, palette.pants, palette.accent, palette.skin, palette.hair].join('|');
  }

  function createState(spec, introSeen) {
    const homePlot = homePlotFor(spec.avatar.id);
    const home = yardPoint(homePlot, -1);
    const figure = buildFigure(spec.avatar.palette);
    if (!figure) return null;
    figure.position.set(home.x, HOME_Y, home.z);
    ctx.scene.add(figure);
    return {
      id: spec.avatar.id,
      name: spec.avatar.name,
      palette: spec.avatar.palette,
      paletteKey: paletteKey(spec.avatar.palette),
      stops: Array.isArray(spec.avatar.stops) ? spec.avatar.stops.slice(0, 6) : [],
      introSeen: introSeen === true,
      figure,
      homePlot,
      home,
      pos: new three.Vector3(home.x, HOME_Y, home.z),
      rot: 0,
      mode: 'home',
      path: [],
      pathIndex: 0,
      stopIndex: 0,
      workT: 0,
    };
  }

  function applySync(spec) {
    if (!ctx) return;
    if (!spec || !spec.avatar) {
      removeAvatar();
      return;
    }
    if (state && state.id === spec.avatar.id) {
      state.name = spec.avatar.name;
      state.stops = Array.isArray(spec.avatar.stops) ? spec.avatar.stops.slice(0, 6) : [];
      state.introSeen = spec.introSeen === true;
      const key = paletteKey(spec.avatar.palette);
      if (key !== state.paletteKey) {
        const nextFigure = buildFigure(spec.avatar.palette);
        if (!nextFigure) return;
        ctx.scene.remove(state.figure);
        state.palette = spec.avatar.palette;
        state.paletteKey = key;
        state.figure = nextFigure;
        state.figure.position.copy(state.pos);
        state.figure.rotation.y = state.rot;
        ctx.scene.add(state.figure);
      }
      return;
    }
    removeAvatar();
    state = createState(spec, spec.introSeen);
    if (!state) return;
    if (!state.introSeen) requestIntro();
    else startLife();
  }

  function attach(context) {
    ctx = context;
    three = ctx.THREE;
    screenVec = new three.Vector3();
    dom = {
      nameBtn: document.getElementById('avatar-name-btn'),
      speech: document.getElementById('avatar-speech'),
      speechName: document.querySelector('#avatar-speech .avatar-speech-name'),
      speechText: document.querySelector('#avatar-speech .avatar-speech-text'),
      leaveBtn: document.getElementById('follow-leave-btn'),
      residentSpeech: document.getElementById('resident-speech'),
      officerSpeech: document.getElementById('officer-speech'),
    };
    if (dom.nameBtn) {
      dom.nameBtn.addEventListener('click', () => {
        if (!state) return;
        enterFollow();
        global.dispatchEvent(new CustomEvent('citylife:namerecord', { detail: { avatarId: state.id } }));
      });
    }
    if (dom.leaveBtn) dom.leaveBtn.addEventListener('click', () => leaveFollow());
    if (rolesData) buildRoles();
    if (pendingSync) {
      const spec = pendingSync;
      pendingSync = null;
      applySync(spec);
    }
  }

  // --- World roles: residents with a daily loop, officers on patrol, leak response ---
  function setRoles(data) {
    rolesData = data || null;
    if (!ctx || !rolesData) return;
    clearRoles();
    buildRoles();
  }

  function rolePoint(plotId, side) {
    const plot = plotById(plotId);
    return plot ? yardPoint(plot, side) : { x: 0, z: 0 };
  }

  function beginPath(entity, target, mode) {
    entity.path = buildPath({ x: entity.pos.x, z: entity.pos.z }, target);
    entity.pathIndex = 1;
    if (mode) entity.mode = mode;
  }

  function clearRoles() {
    for (const r of residentStates) ctx.scene.remove(r.figure);
    for (const o of officerStates) ctx.scene.remove(o.figure);
    residentStates = [];
    officerStates = [];
    leakQueue = [];
    residentBubble = null;
    officerBubble = null;
    if (dom.residentSpeech) dom.residentSpeech.hidden = true;
    if (dom.officerSpeech) dom.officerSpeech.hidden = true;
  }

  function buildRoles() {
    residentStates = [];
    officerStates = [];
    rolesData.residents.forEach((def, index) => {
      const figure = buildFigure(def.palette);
      if (!figure) return;
      const home = rolePoint(def.homePlot, -1);
      const work = rolePoint(def.workPlot, 1);
      figure.position.set(home.x, HOME_Y, home.z);
      ctx.scene.add(figure);
      residentStates.push({
        def, figure, home, work,
        pos: new three.Vector3(home.x, HOME_Y, home.z),
        rot: 0, mode: 'home', timer: 1 + index * 1.5, path: [], pathIndex: 0,
      });
    });
    rolesData.officers.forEach((def) => {
      const figure = buildFigure(def.palette);
      if (!figure) return;
      const start = rolePoint(def.route[0], 0);
      figure.position.set(start.x, HOME_Y, start.z);
      ctx.scene.add(figure);
      const officer = {
        def, figure,
        pos: new three.Vector3(start.x, HOME_Y, start.z),
        rot: 0, mode: 'patrol', routeIndex: 0, path: [], pathIndex: 0, timer: 0, leak: null,
      };
      beginPath(officer, start, 'patrol');
      officerStates.push(officer);
    });
  }

  function updateResidents(dt) {
    const timing = rolesData.timing;
    for (const r of residentStates) {
      if (r.mode === 'home') {
        r.timer -= dt;
        if (r.timer <= 0) beginPath(r, r.work, 'toWork');
        r.figure.position.set(r.pos.x, HOME_Y, r.pos.z);
      } else if (r.mode === 'work') {
        r.timer -= dt;
        r.figure.position.set(r.pos.x, HOME_Y + Math.abs(Math.sin(performance.now() * 0.006)) * 0.025, r.pos.z);
        if (r.timer <= 0) beginPath(r, r.home, 'toHome');
      } else if (r.mode === 'door') {
        r.timer -= dt;
        if (r.timer <= 0) {
          reportLeak('locked-door', r.pos.x, r.pos.z);
          beginPath(r, r.home, 'toHome');
        }
      } else {
        const arrived = advancePath(r, timing.walkSpeed, dt);
        const inCar = r.mode === 'toWork' || r.mode === 'toHome';
        r.figure.visible = !inCar;
        r.figure.position.set(r.pos.x, HOME_Y + (inCar ? 0 : Math.abs(Math.sin(performance.now() * 0.008)) * 0.04), r.pos.z);
        if (arrived) {
          r.figure.visible = true;
          if (r.mode === 'toWork') { r.mode = 'work'; r.timer = timing.workSeconds; }
          else if (r.mode === 'toDoor') { r.mode = 'door'; r.timer = 1.4; }
          else { r.mode = 'home'; r.timer = timing.homeSeconds; }
          r.path = [];
        }
      }
      if (r.mode === 'home' || r.mode === 'work' || r.mode === 'door') r.figure.visible = true;
      r.figure.rotation.y = r.rot;
    }
  }

  function officerRoutePoint(officer, index) {
    const route = officer.def.route;
    return rolePoint(route[index % route.length], 0);
  }

  function startOfficerTalk(officer) {
    officer.mode = 'talk';
    officer.timer = rolesData.timing.respondSeconds;
    const text = rolesData.leaks[officer.leak.kind].line;
    officer.leak = null;
    officerBubble = { officer, text, remaining: rolesData.timing.respondSeconds };
  }

  function dispatchOfficer(officer, leak) {
    officer.mode = 'respond';
    officer.leak = leak;
    beginPath(officer, { x: leak.x, z: leak.z });
  }

  function reportLeak(kind, x, z) {
    if (!ctx || !rolesData || !rolesData.leaks[kind]) return false;
    if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const leak = { kind, x, z };
    const free = officerStates.filter((o) => o.mode === 'patrol' || o.mode === 'return');
    if (!free.length) {
      if (leakQueue.length < 4) leakQueue.push(leak);
      return true;
    }
    let best = free[0];
    let bestDist = Infinity;
    for (const o of free) {
      const dist = Math.hypot(o.pos.x - x, o.pos.z - z);
      if (dist < bestDist) { best = o; bestDist = dist; }
    }
    dispatchOfficer(best, leak);
    return true;
  }

  function updateOfficers(dt) {
    const timing = rolesData.timing;
    for (const o of officerStates) {
      if (o.mode === 'talk') {
        o.timer -= dt;
        if (o.timer <= 0) {
          if (leakQueue.length) {
            dispatchOfficer(o, leakQueue.shift());
          } else {
            o.routeIndex = (o.routeIndex + 1) % o.def.route.length;
            beginPath(o, officerRoutePoint(o, o.routeIndex), 'return');
          }
        }
      } else {
        const speed = o.mode === 'respond' ? timing.officerSpeed * 1.5 : timing.officerSpeed;
        if (advancePath(o, speed, dt)) {
          if (o.mode === 'respond') {
            startOfficerTalk(o);
          } else if (o.mode === 'return') {
            o.mode = 'patrol';
            o.routeIndex = (o.routeIndex + 1) % o.def.route.length;
            beginPath(o, officerRoutePoint(o, o.routeIndex), 'patrol');
          } else {
            o.routeIndex = (o.routeIndex + 1) % o.def.route.length;
            beginPath(o, officerRoutePoint(o, o.routeIndex), 'patrol');
          }
          o.path = [];
        }
      }
      const walking = o.mode === 'patrol' || o.mode === 'respond' || o.mode === 'return';
      o.figure.position.set(o.pos.x, HOME_Y + (walking ? Math.abs(Math.sin(performance.now() * 0.008)) * 0.035 : 0), o.pos.z);
      o.figure.rotation.y = o.rot;
    }
  }

  function updateRoles(dt) {
    if (!rolesData || !ctx) return;
    const phase = ctx.getPhase();
    const active = phase === 'city' || phase === 'focused' || phase === 'follow' || phase === 'avatar-intro';
    if (active) {
      updateResidents(dt);
      updateOfficers(dt);
      doorTimer -= dt;
      if (doorTimer <= 0 && residentStates.length) {
        doorTimer = 50;
        const door = rolePoint(rolesData.serviceDoor.plotId, rolesData.serviceDoor.side);
        const tugger = residentStates.find((r) => r.def.id === 'tomas' && r.mode === 'home')
          || residentStates.find((r) => r.mode === 'home');
        if (tugger) beginPath(tugger, door, 'toDoor');
      }
      // A visitor who pulls the camera far out is watching the city from outside.
      visitorTimer = Math.hypot(ctx.camera.position.x, ctx.camera.position.z) > 165 ? visitorTimer + dt : 0;
      if (visitorTimer > 2) {
        visitorTimer = -8;
        const spot = nearestCrossing({ x: ctx.camera.position.x, z: ctx.camera.position.z });
        reportLeak('visitor', spot.x, spot.z);
      }
    }
    updateRoleBubbles(dt, active);
  }

  function setRoleBubble(el, name, text, wx, wy, wz) {
    if (!el) return;
    const safeText = (rolesData && rolesData.guard && typeof rolesData.guard.sanitizeInWorldLine === 'function')
      ? rolesData.guard.sanitizeInWorldLine(text)
      : text;
    const nameEl = el.querySelector('.role-speech-name');
    const textEl = el.querySelector('.role-speech-text');
    if (nameEl.textContent !== name) nameEl.textContent = name;
    if (textEl.textContent !== safeText) textEl.textContent = safeText;
    el.hidden = false;
    positionAbove(wx, wy, wz, el);
  }

  function updateRoleBubbles(dt, active) {
    if (residentBubble) {
      residentBubble.remaining -= dt;
      const r = residentBubble.resident;
      if (residentBubble.remaining <= 0 || !active) {
        residentBubble = null;
        if (dom.residentSpeech) dom.residentSpeech.hidden = true;
      } else {
        setRoleBubble(dom.residentSpeech, r.def.name, r.def.greeting, r.pos.x, r.pos.y + 2.0, r.pos.z);
      }
    }
    if (officerBubble) {
      officerBubble.remaining -= dt;
      const o = officerBubble.officer;
      if (officerBubble.remaining <= 0 || !active) {
        officerBubble = null;
        if (dom.officerSpeech) dom.officerSpeech.hidden = true;
      } else {
        setRoleBubble(dom.officerSpeech, o.def.name, officerBubble.text, o.pos.x, o.pos.y + 2.0, o.pos.z);
      }
    }
  }

  function greetRole(resident, officer) {
    if (resident) residentBubble = { resident, remaining: 4.5 };
    else if (officer) officerBubble = { officer, text: officer.def.greeting, remaining: 4.5 };
  }

  function handleCanvasClick(raycaster) {
    if (!rolesData || (!residentStates.length && !officerStates.length)) return false;
    const roots = residentStates.map((r) => r.figure).concat(officerStates.map((o) => o.figure));
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length) {
      let node = hits[0].object;
      while (node && !roots.includes(node)) node = node.parent;
      const resident = residentStates.find((r) => r.figure === node);
      const officer = officerStates.find((o) => o.figure === node);
      if (resident || officer) {
        greetRole(resident, officer);
        return true;
      }
    }
    // Figures are only a few pixels wide in the wide city view, so accept a nearby click too.
    const probe = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(200)).project(ctx.camera);
    const cx = (probe.x * 0.5 + 0.5) * global.innerWidth;
    const cy = (-probe.y * 0.5 + 0.5) * global.innerHeight;
    const radius = Math.max(16, Math.min(32, global.innerWidth * 0.014));
    let bestResident = null;
    let bestOfficer = null;
    let bestDist = radius;
    for (const r of residentStates) {
      const s = roleScreen(r);
      if (!s.visible) continue;
      const dist = Math.hypot(s.x - cx, s.y - cy);
      if (dist < bestDist) { bestDist = dist; bestResident = r; bestOfficer = null; }
    }
    for (const o of officerStates) {
      const s = roleScreen(o);
      if (!s.visible) continue;
      const dist = Math.hypot(s.x - cx, s.y - cy);
      if (dist < bestDist) { bestDist = dist; bestResident = null; bestOfficer = o; }
    }
    if (bestResident || bestOfficer) {
      greetRole(bestResident, bestOfficer);
      return true;
    }
    return false;
  }

  function sync(spec) {
    if (!ctx) {
      pendingSync = spec;
      return;
    }
    applySync(spec);
  }

  // --- Intro: cut to the home house, spiral reveal, jump, then the agent speaks ---
  function requestIntro() {
    pendingIntro = true;
  }

  function startIntro() {
    pendingIntro = false;
    // The intro counts as seen the moment it starts, so a reload during it never replays it.
    state.introSeen = true;
    global.dispatchEvent(new CustomEvent('citylife:introstart', { detail: { avatarId: state.id } }));
    const home = state.home;
    const target = new three.Vector3(home.x, HOME_Y + 0.95, home.z);
    const dx = ctx.camera.position.x - target.x;
    const dz = ctx.camera.position.z - target.z;
    controlsOff();
    ctx.setPhase('avatar-intro');
    state.pos.set(home.x, HOME_Y, home.z);
    state.figure.rotation.y = 0;
    state.rot = 0;
    state.mode = 'home';
    const reduced = ctx.prefersReducedMotion === true;
    intro = {
      stage: 'spiral',
      t: 0,
      duration: reduced ? 0.8 : SPIRAL_SECONDS,
      target,
      theta0: Math.atan2(dz, dx),
      startRadius: 13,
      endRadius: 6.2,
      startHeight: 7.6,
      endHeight: 3.1,
    };
    if (dom.speech) dom.speech.hidden = true;
    // Hard cut: the camera lands at the home house at once.
    placeSpiralCamera(0);
    startFx(home.x, home.z, reduced);
  }

  function controlsOff() {
    ctx.controls.enabled = false;
  }

  function placeSpiralCamera(eased) {
    const theta = intro.theta0 + Math.PI * 2 * eased;
    const radius = lerp(intro.startRadius, intro.endRadius, eased);
    const y = lerp(intro.startHeight, intro.endHeight, eased);
    ctx.camera.position.set(
      intro.target.x + Math.cos(theta) * radius,
      intro.target.y + y,
      intro.target.z + Math.sin(theta) * radius,
    );
    ctx.camera.lookAt(intro.target);
  }

  function updateIntro(dt) {
    intro.t += dt;
    if (intro.stage === 'spiral') {
      const raw = clamp(intro.t / intro.duration, 0, 1);
      const eased = easeInOutCubic(raw);
      placeSpiralCamera(eased);
      updateFx(dt);
      // Avatar jumps in a spiral and lands on its home spot.
      const arc = Math.sin(Math.PI * raw);
      const angle = raw * Math.PI * 4;
      state.pos.set(
        state.home.x + Math.cos(angle) * 0.9 * arc,
        HOME_Y + 1.9 * arc,
        state.home.z + Math.sin(angle) * 0.9 * arc,
      );
      state.rot = angle;
      if (raw >= 1) {
        state.pos.set(state.home.x, HOME_Y, state.home.z);
        state.rot = 0;
        intro.stage = 'speech';
        intro.t = 0;
        showSpeech(LINE_ONE);
      }
      return;
    }
    if (intro.t >= LINE2_AT && intro.line === 1) showSpeech(LINE_TWO);
    if (intro.t >= SPEECH_END) finishIntro();
  }

  function showSpeech(text) {
    if (!dom.speech) return;
    intro.line = text === LINE_ONE ? 1 : 2;
    dom.speechName.textContent = state.name;
    dom.speechText.textContent = text;
    dom.speech.hidden = false;
    positionAbove(state.pos.x, state.pos.y + 2.05, state.pos.z, dom.speech);
  }

  function finishIntro() {
    if (!intro) return;
    intro = null;
    clearFx();
    if (dom.speech) dom.speech.hidden = true;
    if (state) {
      state.introSeen = true;
      state.pos.set(state.home.x, HOME_Y, state.home.z);
      state.figure.position.copy(state.pos);
      state.figure.rotation.y = 0;
      state.rot = 0;
    }
    if (ctx.getPhase() === 'avatar-intro') ctx.setPhase('city');
    ctx.controls.target.set(state.pos.x, state.pos.y + 0.9, state.pos.z);
    ctx.controls.enabled = true;
    global.dispatchEvent(new CustomEvent('citylife:introdone', { detail: { avatarId: state.id } }));
    startLife();
  }

  function skipIntro() {
    if (!intro) return false;
    clearFx();
    if (dom.speech) dom.speech.hidden = true;
    finishIntro();
    return true;
  }

  // --- Avatar life: walk to the next place, work there, repeat ---
  function stopPoint(stop) {
    const plot = plotById(stop.plotId) || state.homePlot;
    const side = plot.id === state.homePlot.id ? 1.3 : 1.1;
    return yardPoint(plot, side);
  }

  function startLife() {
    if (!state) return;
    if (!state.stops.length) {
      state.mode = 'home';
      return;
    }
    goToStop();
  }

  function goToStop() {
    const stop = state.stops[state.stopIndex % state.stops.length];
    if (!stop) { state.mode = 'home'; return; }
    const dest = stopPoint(stop);
    const path = buildPath({ x: state.pos.x, z: state.pos.z }, dest);
    state.path = path;
    state.pathIndex = 1;
    state.mode = 'walk';
    state.workT = 0;
  }

  function updateLife(dt) {
    if (!state) return;
    if (state.mode === 'walk') {
      const arrived = advancePath(state, WALK_SPEED, dt);
      state.figure.position.set(state.pos.x, HOME_Y + Math.abs(Math.sin(performance.now() * 0.008)) * 0.045, state.pos.z);
      if (arrived) {
        state.mode = 'work';
        state.workT = 0;
        state.path = [];
      }
    } else if (state.mode === 'work') {
      state.workT += dt;
      state.figure.position.set(state.pos.x, HOME_Y + Math.abs(Math.sin(performance.now() * 0.006)) * 0.03, state.pos.z);
      if (state.workT >= WORK_SECONDS) {
        const stop = state.stops[state.stopIndex % state.stops.length];
        state.workT = 0;
        activityCount += 1;
        global.dispatchEvent(new CustomEvent('citylife:activity', {
          detail: { avatarId: state.id, interestId: stop ? stop.interestId : null },
        }));
        state.stopIndex = (state.stopIndex + 1) % state.stops.length;
        goToStop();
      }
    } else {
      state.figure.position.set(state.pos.x, HOME_Y, state.pos.z);
    }
    state.figure.rotation.y = state.rot;
  }

  // --- Follow camera and overlays ---
  function enterFollow() {
    if (!state || !ctx) return false;
    if (intro) skipIntro();
    if (follow) return true;
    follow = {
      savedPos: ctx.camera.position.clone(),
      savedTarget: ctx.controls.target.clone(),
      savedPhase: ctx.getPhase(),
      pos: ctx.camera.position.clone(),
      target: new three.Vector3(state.pos.x, HOME_Y + 0.95, state.pos.z),
      desired: new three.Vector3(),
      lookAt: new three.Vector3(),
    };
    controlsOff();
    if (dom.leaveBtn) dom.leaveBtn.hidden = false;
    ctx.setPhase('follow');
    return true;
  }

  function updateFollow(dt) {
    if (!follow || !state) return;
    const desired = follow.desired.set(state.pos.x + FOLLOW_OFFSET.x, HOME_Y + FOLLOW_OFFSET.y, state.pos.z + FOLLOW_OFFSET.z);
    const k = clamp(dt * 5, 0, 1);
    follow.pos.lerp(desired, k);
    follow.target.lerp(follow.lookAt.set(state.pos.x, HOME_Y + 0.95, state.pos.z), k);
    ctx.camera.position.copy(follow.pos);
    ctx.camera.lookAt(follow.target);
  }

  // Leaves the follow camera. The city controls and phase always come back, even when the camera position is not restored.
  function leaveFollow(options) {
    if (!follow) return false;
    const restore = !options || options.restore !== false;
    const saved = follow;
    follow = null;
    if (dom.leaveBtn) dom.leaveBtn.hidden = true;
    if (!ctx) return true;
    if (restore) {
      ctx.camera.position.copy(saved.savedPos);
      ctx.controls.target.copy(saved.savedTarget);
    }
    ctx.controls.enabled = true;
    ctx.setPhase(saved.savedPhase === 'focused' ? 'focused' : 'city');
    if (restore) ctx.camera.lookAt(ctx.controls.target);
    return true;
  }

  function cancelCamera() {
    if (intro) {
      clearFx();
      if (dom.speech) dom.speech.hidden = true;
      intro = null;
      pendingIntro = false;
      if (state) {
        state.introSeen = true;
        state.pos.set(state.home.x, HOME_Y, state.home.z);
        state.figure.position.copy(state.pos);
        state.figure.rotation.y = 0;
        state.rot = 0;
      }
      global.dispatchEvent(new CustomEvent('citylife:introdone', { detail: { avatarId: state.id } }));
      startLife();
    }
    if (follow) leaveFollow({ restore: false });
    pendingIntro = false;
  }

  function handleEscape() {
    if (intro) return skipIntro();
    if (follow) return leaveFollow();
    return false;
  }

  function isIntro() {
    return Boolean(intro);
  }

  function drivesCamera() {
    return Boolean(intro || follow);
  }

  // Continuous rendering is needed only when the avatar moves, works, runs its intro or is followed.
  function isAnimating() {
    if (intro || follow || pendingIntro) return true;
    if (!state || !ctx) return false;
    const phase = ctx.getPhase();
    return phase === 'city' || phase === 'focused' || phase === 'avatar-intro' || phase === 'follow';
  }

  function hideOverlays() {
    if (dom.nameBtn) dom.nameBtn.hidden = true;
    if (dom.speech) dom.speech.hidden = true;
    if (dom.leaveBtn) dom.leaveBtn.hidden = true;
  }

  const projected = { x: 0, y: 0, visible: false, behind: false };
  let screenVec = null;
  function projectToScreen(wx, wy, wz) {
    const v = screenVec.set(wx, wy, wz).project(ctx.camera);
    projected.behind = v.z > 1;
    projected.visible = v.z > -1 && v.z < 1 && Math.abs(v.x) <= 1.05 && Math.abs(v.y) <= 1.1;
    projected.x = (v.x * 0.5 + 0.5) * global.innerWidth;
    projected.y = (-v.y * 0.5 + 0.5) * global.innerHeight;
    return projected;
  }

  // Overlay transforms are built only when the rounded place changes, so an idle frame allocates no strings.
  function placeOverlay(el, view, x, y) {
    const rx = Math.round(x * 10) / 10;
    const ry = Math.round(y * 10) / 10;
    if (view.x === rx && view.y === ry) return;
    view.x = rx;
    view.y = ry;
    el.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  const speechView = { x: NaN, y: NaN };
  function positionAbove(wx, wy, wz, el) {
    const p = projectToScreen(wx, wy, wz);
    if (!p.visible) { el.hidden = true; return; }
    // Keep the whole bubble on screen, so narrow viewports do not clip the text.
    const half = Math.min(global.innerWidth * 0.5 - 4, Math.max(70, (el.offsetWidth || 140) * 0.5));
    const x = clamp(p.x, half, Math.max(half, global.innerWidth - half));
    const y = clamp(p.y, 78, global.innerHeight - 60);
    placeOverlay(el, speechView, x, y);
  }

  // The name button DOM is written only when its text, place or visibility changes.
  const nameBtnView = { text: '', x: NaN, y: NaN };
  function setNameBtn(hidden, text, x, y) {
    if (dom.nameBtn.hidden !== hidden) dom.nameBtn.hidden = hidden;
    if (hidden) return;
    if (nameBtnView.text !== text) {
      nameBtnView.text = text;
      dom.nameBtn.textContent = text;
      dom.nameBtn.setAttribute('aria-label', `Open records for ${text}`);
    }
    placeOverlay(dom.nameBtn, nameBtnView, x, y);
  }

  function updateOverlays() {
    if (!dom.nameBtn) return;
    const phase = ctx.getPhase();
    if (!state) {
      setNameBtn(true);
      return;
    }
    if (intro) {
      setNameBtn(true);
      if (dom.speech && !dom.speech.hidden) positionAbove(state.pos.x, state.pos.y + 2.05, state.pos.z, dom.speech);
      return;
    }
    const inCity = phase === 'city' || phase === 'focused' || phase === 'follow';
    if (!inCity) {
      setNameBtn(true);
      return;
    }
    const p = projectToScreen(state.pos.x, state.pos.y + 1.9, state.pos.z);
    // Keep the button reachable when the avatar is off to a side, but hide it when the avatar is behind the camera.
    if (p.behind) {
      setNameBtn(true);
      return;
    }
    const x = clamp(p.x, 70, Math.max(90, global.innerWidth - 70));
    const y = clamp(p.y, 90, Math.max(100, global.innerHeight - 70));
    setNameBtn(false, state.name, x, y);
  }

  // --- Per-frame update, called by app.js from the main render loop ---
  function update(dt, now) {
    if (!ctx) return;
    const phase = ctx.getPhase();
    if (state && !intro && !state.introSeen && pendingIntro && phase === 'city') {
      startIntro();
    }
    if (intro) {
      updateIntro(dt);
    } else if (state) {
      const active = phase === 'city' || phase === 'focused' || phase === 'follow';
      if (active) updateLife(dt);
      else state.figure.position.set(state.pos.x, HOME_Y, state.pos.z);
    }
    if (follow) updateFollow(dt);
    if (fx && !(intro && intro.stage === 'spiral')) updateFx(dt);
    if (rolesData) updateRoles(dt);
    updateOverlays();
  }

  function roleScreen(entity) {
    const v = screenVec.set(entity.pos.x, entity.pos.y + 1.9, entity.pos.z).project(ctx.camera);
    return {
      x: Math.round((v.x * 0.5 + 0.5) * global.innerWidth),
      y: Math.round((-v.y * 0.5 + 0.5) * global.innerHeight),
      visible: v.z > -1 && v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1,
    };
  }

  function avatarScreen() {
    if (!ctx || !state) return null;
    const p = projectToScreen(state.pos.x, state.pos.y + 1.9, state.pos.z);
    return { x: Math.round(p.x), y: Math.round(p.y), visible: p.visible, behind: p.behind };
  }

  function rolesState() {
    if (!rolesData || !ctx) return null;
    return {
      residents: residentStates.map((r) => ({
        id: r.def.id, name: r.def.name, mode: r.mode, homePlot: r.def.homePlot, workPlot: r.def.workPlot,
        job: r.def.job, inScene: r.figure.parent === ctx.scene,
        world: { x: Math.round(r.pos.x * 100) / 100, z: Math.round(r.pos.z * 100) / 100 }, screen: roleScreen(r),
      })),
      officers: officerStates.map((o) => ({
        id: o.def.id, name: o.def.name, mode: o.mode, routeIndex: o.routeIndex, speech: officerBubble && officerBubble.officer === o ? officerBubble.text : null,
        inScene: o.figure.parent === ctx.scene,
        world: { x: Math.round(o.pos.x * 100) / 100, z: Math.round(o.pos.z * 100) / 100 }, screen: roleScreen(o),
      })),
      queuedLeaks: leakQueue.length,
      speech: {
        resident: residentBubble ? { name: residentBubble.resident.def.name, text: residentBubble.resident.def.greeting, visible: Boolean(dom.residentSpeech && !dom.residentSpeech.hidden) } : null,
        officer: officerBubble ? { name: officerBubble.officer.def.name, text: officerBubble.text, visible: Boolean(dom.officerSpeech && !dom.officerSpeech.hidden) } : null,
      },
    };
  }

  function getState() {
    const phase = ctx ? ctx.getPhase() : 'unloaded';
    return {
      attached: Boolean(ctx),
      present: Boolean(state),
      avatarId: state ? state.id : null,
      name: state ? state.name : null,
      homePlot: state && state.homePlot ? state.homePlot.id : null,
      itinerary: state ? state.stops.map((s) => s.plotId) : [],
      stopIndex: state ? state.stopIndex : 0,
      mode: state ? state.mode : null,
      position: state ? { x: state.pos.x, y: state.pos.y, z: state.pos.z } : null,
      intro: intro ? intro.stage : (pendingIntro ? 'pending' : 'none'),
      following: Boolean(follow),
      phase,
      fx: fx ? { smoke: fx.smoke.length, confetti: fx.confetti.length } : { smoke: 0, confetti: 0 },
      activities: activityCount,
      controlsEnabled: ctx ? ctx.controls.enabled === true : false,
      avatarScreen: avatarScreen(),
      camera: ctx ? { x: ctx.camera.position.x, y: ctx.camera.position.y, z: ctx.camera.position.z } : null,
      roles: rolesState(),
    };
  }

  global.CityLife = {
    attach,
    sync,
    setRoles,
    reportLeak,
    handleCanvasClick,
    update,
    getState,
    isIntro,
    drivesCamera,
    isAnimating,
    skipIntro,
    enterFollow,
    leaveFollow,
    cancelCamera,
    handleEscape,
  };
})(window);
