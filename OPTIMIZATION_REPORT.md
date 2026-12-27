# Performance Optimization Report — Her City (3D Architecture Portfolio)

> Audit performed without modifying `app.js`, `index.html`, or `styles.css` directly. Apply the snippets below once active edits wrap up.

---

## 1. Completed Asset Optimizations

| Asset | Before | After | Savings | Notes |
| --- | ---: | ---: | ---: | --- |
| `assets/sky_vista.jpg` | 509.2 KB | **92.3 KB** | **-81.9%** | Optimized in place (1344×756 preserved, progressive JPEG `q=85`, `optimize=True`) |
| `assets/sky_vista.webp` *(new)* | — | **39.8 KB** | **-92.2%** vs orig | WebP `q=82`, `method=6` copy ready for optional swap in `app.js` / `<link rel="preload">` |

### Current Bundle Snapshot
| File | Raw | Gzip |
| --- | ---: | ---: |
| `vendor/three.min.js` | 593.5 KB | 148.7 KB |
| `vendor/OrbitControls.js` | 26.0 KB | 5.3 KB |
| `app.js` | 59.3 KB | 16.7 KB |
| `blueprints.js` | 17.3 KB | 4.0 KB |
| `styles.css` | 12.4 KB | 2.9 KB |
| `data/city-plots.json` | 9.0 KB | 2.6 KB |
| `index.html` | 6.5 KB | 2.3 KB |

---

## 2. Quick Wins (Highest Impact)

### A. Remove Unused Asset — Saves **905.5 KB**
`assets/city_aerial.jpg` (905.5 KB) has **zero references** anywhere in `index.html`, `styles.css`, or `app.js`. Remove it or move it outside the deployed site directory.

### B. Preload Sky Hero & Defer Scripts (`index.html`)
Right now `sky_vista` isn't discovered until `three.min.js`, `OrbitControls.js`, and `app.js` finish executing. Add a preload link in `<head>` (pointing to the new 39.8 KB WebP or 92.3 KB JPEG) and `defer` the scripts:

```html
<!-- In <head> -->
<link rel="preload" as="image" href="assets/sky_vista.webp" type="image/webp" />

<!-- Before </body> -->
<script defer src="vendor/three.min.js"></script>
<script defer src="vendor/OrbitControls.js"></script>
<script defer src="app.js"></script>
```

And in `app.js:238`, prefer WebP with automatic JPEG fallback (or swap directly for modern browsers):
```js
skyImg.onerror = () => {
  if (skyImg.src.endsWith('.webp')) skyImg.src = 'assets/sky_vista.jpg';
};
skyImg.src = window.__SKY_VISTA_SRC__ || 'assets/sky_vista.webp';
```

### C. Trim Google Fonts Request (`index.html:9-11`)
Currently loads 3 families / 9 style-weight variants as a render-blocking stylesheet. `DM Sans:600` is used in only one rule (`.sheet-heading`). Trimming unused weights speeds up FCP:

```html
<link
  href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=DM+Sans:wght@400;500&family=JetBrains+Mono:wght@400&display=swap"
  rel="stylesheet"
/>
```

Also add `decoding="async"` on `#detail-image` (`index.html:80`) so future plot renders in `designs/<id>/render.png` don't hitch the main thread when opening the property sheet:
```html
<img id="detail-image" alt="" loading="lazy" decoding="async" />
```

---

## 3. Runtime & Frame-Time Fixes (`app.js`)

### A. Stop Per-Frame `updateProjectionMatrix()` & Allocations (`app.js:1209-1276`)
1. **`camera.setViewOffset` / `clearViewOffset` (`app.js:1220-1225`)** runs every single frame when `cityVisible` is true, triggering `updateProjectionMatrix()` even when the offset has already settled. Only update while moving:
```js
const nextOffset = lerp(activeViewOffset, targetViewOffset, clamp(dt * 5.2, 0, 1));
if (Math.abs(nextOffset - activeViewOffset) > 0.05 || (targetViewOffset === 0 && activeViewOffset !== 0)) {
  activeViewOffset = Math.abs(nextOffset - targetViewOffset) < 0.08 ? targetViewOffset : nextOffset;
  if (activeViewOffset > 0.4) {
    camera.setViewOffset(width, height, activeViewOffset, 0, width, height);
  } else {
    camera.clearViewOffset();
  }
}
```
2. **Hoist dive start vector (`app.js:1275`)** instead of allocating `new THREE.Vector3(52, 58, 66)` every frame during dive:
```js
const DIVE_START_POS = new THREE.Vector3(52, 58, 66);
// inside animate():
camera.position.lerpVectors(DIVE_START_POS, DEFAULT_CAM_POS, settle);
```
3. **Zero-allocation car positioning (`app.js:1214-1217`)** — currently calls `gridToWorld()` 6×/frame (~360 `Vector3` allocations/sec):
```js
const wx = c.axis === 'x'
  ? (c.pos - COLS * 0.5) * TILE
  : (c.colIdx + 0.5 + (c.dir > 0 ? -0.16 : 0.16) - COLS * 0.5) * TILE;
const wz = c.axis === 'x'
  ? (c.row + 0.5 + (c.dir > 0 ? 0.16 : -0.16) - ROWS * 0.5) * TILE
  : (c.pos - ROWS * 0.5) * TILE;
c.mesh.position.set(wx, 0, wz);
```

### B. Pause Render Loop When Tab Is Hidden (`app.js:1197`)
Add a visibility guard so background tabs don't burn GPU/battery:
```js
let rafId = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(rafId);
  } else {
    last = performance.now();
    rafId = requestAnimationFrame(animate);
  }
});
```

### C. Share Geometries & Materials in `buildPlot()` (`app.js:523-528, 688-699, 895`)
- **Shrub geometry (`app.js:524`)**: creates a new `DodecahedronGeometry(r, 1)` for every shrub. Reuse one unit sphere/dodecahedron and scale it:
```js
const _shrubGeo = new THREE.DodecahedronGeometry(1, 1);
function addSmallShrub(parent, x, y, z, r = 0.32, mat = MAT.oak) {
  const m = new THREE.Mesh(_shrubGeo, mat);
  m.scale.setScalar(r);
  m.position.set(x, y + r * 0.65, z);
  m.castShadow = true;
  parent.add(m);
}
```
- **Empty lot materials (`app.js:689-692`)**: creates 10 duplicate `MeshStandardMaterial` and `LineBasicMaterial` instances (one per empty lot). Hoist both into `MAT.emptyLot` and `const LOT_BORDER_MAT = new THREE.LineBasicMaterial({ color: 0x2f5741, transparent: true, opacity: 0.58 });`.
- **Car materials (`app.js:895`)**: cache materials by hex color so duplicate colors share a single material.

### D. Road Overlay Alpha Sorting (`app.js:598`)
Because the road plane already uses `alphaTest: 0.1` for crisp cutout edges, remove `transparent: true` to avoid alpha-blend sorting overhead:
```js
new THREE.MeshStandardMaterial({
  map: tex,
  alphaTest: 0.1,
  roughness: 0.9,
  polygonOffset: true,
  polygonOffsetFactor: -1,
})
```

### E. What's Already Well-Optimized (Keep It!)
- Static shadow map baking (`renderer.shadowMap.autoUpdate = false`, `1024×1024`) with tight frustum (`±36`) — just remember to set `renderer.shadowMap.needsUpdate = true` after any dynamic plot rebuild.
- Instanced surrounding forest (5 `InstancedMesh` draw calls instead of 1,200+).
- Shared `_boxGeo` helper for architectural boxes.
- Single baked road network canvas texture.
- Pixel ratio capped at `Math.min(dpr, 1.5)`.

---

## 4. Architecture Notes (Nice-to-Have)
- **Defer 3D scene build past first sky paint**: currently all procedural textures, buildings, instanced forest, and the 1024×1024 shadow bake run synchronously before the first sky intro frame renders. Triggering `buildCity()` inside `requestIdleCallback` (with `setTimeout(..., 120)` fallback) right after the first `renderSky()` makes the intro feel instantaneous.
- **Data consistency**: `app.js:219-229` fetches `data/city-plots.json` and calls `renderTimeline()`, but does not rebuild 3D plots if the JSON changes. If `FALLBACK_DATA` is kept for `file://` offline use, ensure changes in `city-plots.json` also trigger a plot rebuild (or keep only the JSON source on hosted builds).
- **Draw call ceiling for detailed buildings**: `addMullionWindow()` emits `1 + 2 + (cols+1) + (rows-1)` separate `Mesh` draw calls per window (9+ per window). If new detailed buildings from `blueprints.js` push draw calls above ~300–400, batch dark steel mullions into a single `InstancedMesh` per scene.
