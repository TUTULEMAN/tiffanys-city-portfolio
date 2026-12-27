# Anti-Slop Design & Tone Guide: Her City

Audit of `/home/antigravity/arch-city-portfolio/` (`index.html`, `styles.css`, `app.js`, `js/buildings.js`, `blueprints.js`, `data/city-plots.json`).

**Goal:** Shift the visual register from a bright, saturated, low-poly diorama / AI-brochure aesthetic to a **muted, overcast architectural photography mood** inspired by physical scale models, Nordic daylight photography, and quiet monograph print.

---

## 1. Core Grounded Palette (Canonical Hex Map)

All three builders (`app.js`, `js/buildings.js`, `styles.css`, `blueprints.js`, `data/city-plots.json`) should align on this palette:

| Token / Role | Canonical Hex | Replaces (Current) | Where Used |
| --- | --- | --- | --- |
| **Slate Sky** | `#8e9eab` | `#1e5aa2`, `#7cb2d9`, `0xb8cfe3` | Sky canvas gradient top, WebGL `scene.background`, HTML background, favicon |
| **Overcast Horizon** | `#c2cad0` | `#f4e7d4`, `0xcfdce6` | Sky gradient bottom, atmospheric fog (`FogExp2`), cloud veil tint |
| **Wet Asphalt** | `#26292c` | `#2c3035` | Road surface canvas (`app.js` L481), dark architectural trim |
| **Deep Forest** | `#1f3026` | `0x1f3e29`, `0x2e583a`, `0x436d3e` | Pine & oak canopies, distant hills, notebook cover |
| **Moss / Turf** | `#3a473a` | `#6f8e56`, `0x8ea874`, `0x4f783d`, `0x679150` | Ground plane grass, green roofs, empty residential lots |
| **Weathered Cedar** | `#7d6247` | `#a87a4a`, `#7c552e`, `#9b6d40` | Cedar siding, teak decks, boardwalk, louvers |
| **Muted Brick** | `#7f463b` | `rgb(155,76,60)`, `0xc99c8e` | Brick walls, chimneys, notebook bookmark ribbon |
| **Limestone** | `#bfb9ad` | `#d2cab9`, `#eee9de`, `#f4f0e7`, `#c9c1b2` | Stone podiums, precast concrete, coping, sidewalks |
| **Paper** | `#ece8df` | `#f6f1e4`, `#fffdf8`, `#fdfcf9`, `#ffffff` | Field notebook, search dropdown, CAD sheet, timeline |
| **Ink** | `#1d201d` | `#1e231f`, `#1c1f22` | Typography, CAD linework, borders, mullions |
| **Aged Brass** | `#9c8d73` | `#b6a388`, `#c7a772` | Subtle fins, embossed cover accent, muted trim |
| **Muted Steel Blue** | `#4f6573` | `0x5c8ea8`, `0x35748e`, `0x2d7b99`, `#4a86b8` | Architectural glass, ocean, CAD glazing strokes |
| **Muted Pool Slate** | `#5d7882` | `0x4b9db5`, `#559eb5`, `#69b0bf` | Reflecting pools, mosaic water swatches |
| **Muted Ochre (Crane)** | `#8f6c3e` | `0xcf841b` | Tower crane steel, empty-lot marker flags |
| **Damp Sand** | `#b8ae9c` | `0xdccaa4`, `0xdcc9a3` | Beach strip, empty coastal lots |

---

## 2. Lighting, Exposure, Tone Mapping & Fog (`app.js` L226-L265)

Current lighting creates a harsh "golden-hour video game" contrast: warm directional blast (`1.9`) against cool blue sky and pale cream walls that clip near white.

| Parameter | Current | Target | Rationale |
| --- | --- | --- | --- |
| `renderer.toneMappingExposure` | `0.94` | `0.86` | Pulls highlights off limestone/paper roofs without crushing shadows |
| `scene.background` | `0xb8cfe3` | `0x8e9eab` | Grounded slate overcast sky behind geometry |
| `scene.fog` | `FogExp2(0xcfdce6, 0.0028)` | `FogExp2(0xa9b4bd, 0.0046)` | Stronger atmospheric haze to separate foreground massing from horizon hills |
| **HemisphereLight** | sky `0xcfe2f5`, ground `0x3f4c36`, intensity `0.48` | sky `0xbcc8d2`, ground `0x26292c`, intensity `0.62` | Softer overcast fill so shadowed facades stay legible without looking glowing |
| **Key Sun (`DirectionalLight`)** | `0xffe9c2`, intensity `1.9`, pos `(56, 52, 34)` | `0xe6e0d4`, intensity `1.15`, pos `(48, 56, 38)` | Cuts harsh warm-yellow blast; key:fill ratio moves from `~4:1` down to architectural `~1.85:1` |
| **Rim Light** | `0x88b4d8`, intensity `0.28` | `0x9aa8b4`, intensity `0.22` | Removes cyan edge-glow around buildings |
| `sun.shadow.bias` | `-0.0008` | `-0.0006` | Keeps soft contact shadows clean |

---

## 3. Material Roughness & Metalness Audit (`app.js` L268-L295, `js/buildings.js` L79-L90)

Plastic/glossy sheen is one of the fastest giveaways of "toy/game" 3D. Every natural surface needs higher roughness and low/zero metalness.

| Material | Current (`color` / `rough` / `metal`) | Target (`color` / `rough` / `metal`) | Notes |
| --- | --- | --- | --- |
| `grass` | `0x8ea874` / `0.94` / `0` | `0x4b5947` / `0.98` / `0` | Matte meadow base (see Texture fixes below) |
| `lawnBright` | `0x679150` / `0.95` / `0` | `0x3a473a` / `0.98` / `0` | Eliminate toy-green rooftop lawns |
| `roofGreen` | `0x4f783d` / `0.95` / `0` | `0x2c3b2e` / `0.97` / `0` | Deep sedum green roof |
| `lotGrass` (`buildings.js`) | `0x82a663` / `0.94` / `0` | `0x475444` / `0.98` / `0` | Matches muted ground |
| `duneGrass` (`buildings.js`) | `0x5c7f47` / `0.94` / `0` | `0x4f5b48` / `0.97` / `0` | Dry muted coastal grass |
| `pineDark` / `pineMid` / `oak` | `0x1f3e29` / `0x2e583a` / `0x436d3e` (`0.86-0.88`) | `0x1f3026` / `0x26382c` / `0x314031` (`0.94-0.96`) | Eliminate shiny low-poly foliage facets |
| `cedar` | `#a87a4a` / `#7c552e` / `0.78` | `#7d6247` / `#5c4733` / `0.88` | Weathered matte timber |
| `teak` | `#9b6d40` / `#704b28` / `0.75` | `#6e5640` / `#4e3d2d` / `0.86` | Less orange, more oiled/aged wood |
| `brick` | `rgb(155,76,60)` + `0xc99c8e` / `0.88` | `#7f463b` base + `0xd8cfc6` / `0.94` | Muted kiln brick, matte mortar |
| `stone` | `#d2cab9` / `0.76` | `#bfb9ad` / `0.88` | Honed matte limestone |
| `whiteConcrete` | `#eee9de` / `0.62` | `#cfc9be` / `0.86` | Removes chalky glow and specular shine |
| `coping` | `0xf4f0e7` / `0.65` | `#d4cfc5` / `0.85` | Grounded architectural trim |
| `darkSteel` | `0x26282a` / `0.42` / `0.55` | `0x26292c` / `0.58` / `0.45` | Anodized matte steel, not mirror chrome |
| `champagne` | `0xb6a388` / `0.38` / `0.55` | `0x9c8d73` / `0.56` / `0.42` | Brushed aged brass |
| `glass` | `0x5c8ea8` / `0.10` / `0.45` / op `0.82` | `0x3f5360` / `0.24` / `0.32` / op `0.86` | Subtle overcast architectural glazing |
| `glassRail` | `0x9ec4d6` / `0.08` / `0.20` / op `0.42` | `0x7c8e99` / `0.26` / `0.15` / op `0.36` | Less icy blue tint |
| `warmGlow` | `0xffe0a3`, emissive `0xffb85c`, **intensity `0.58`**, `0.30` | `0xc9b999`, emissive `0xc4a472`, **intensity `0.12`**, `0.62` | Kill daytime neon glow; keep only a quiet interior hint |
| `water` | `0x35748e` / `0.08` / `0.35` | `0x3a4d57` / `0.28` / `0.18` | Dark reflective slate water |
| `ocean` | `0x2d7b99` / `0.12` / `0.28` | `0x364a57` / `0.34` / `0.16` | Overcast Atlantic slate, not Caribbean cyan |
| `poolWater` | `0x4b9db5` / `0.08` / `0.28` | `0x5d7882` / `0.24` / `0.16` | Architectural stone-lined pool |
| `foam` | `0xe6f2f6` / `0.85` / op `0.72` | `0xc7cfd4` / `0.94` / op `0.38` | Soft muted shoreline mist |
| `sand` | `0xdccaa4` / `0.96` | `0xb8ae9c` / `0.98` | Damp coastal sand |
| `crane` | `0xcf841b` / `0.45` / `0.40` | `0x8f6c3e` / `0.68` / `0.28` | Weathered industrial ochre |
| `fabric` | `0xf1ece2` / `0.90` | `0xd8d3c8` / `0.96` | Unbleached linen umbrellas & loungers |
| `roofSlate` (`buildings.js`) | `0x30373f` / `0.48` / `0.42` | `0x2c3034` / `0.72` / `0.22` | Matte standing-seam zinc/slate |
| `driveway` (`buildings.js`) | `0x77736c` / `0.88` | `0x595854` / `0.94` | Weathered concrete/gravel |
| `garageWhite` (`buildings.js`) | `0xf1ede4` / `0.62` | `0xcfc9be` / `0.86` | Matches limestone/concrete |
| **Car paint** (`app.js` L574, L586) | `[0xd69f68, 0xb86655, 0x628ea8, 0xf2eee4, 0x6d8e6c]`, `r:0.35` | `[0x32363a, 0x5c5b57, 0x45535c, 0xc7c2b8, 0x3b453c]`, `r:0.55` | Grounded European sedan palette, less toy-fleet |

---

## 4. Prioritized Anti-Slop Checklist

### P0: Immediate High-Impact Mood & Lighting Fixes
1. **Swap sky gradient & WebGL background** (`app.js` L119, L231-L232; `styles.css` L32; `index.html` L8) from `#1e5aa2` / `#7cb2d9` / `#f4e7d4` to `#8e9eab` -> `#b2bec7` -> `#c2cad0`, and deepen fog to `FogExp2(0xa9b4bd, 0.0046)`.
2. **Re-balance lighting ratios** (`app.js` L228, L250-L265) to overcast daylight (`exposure: 0.86`, `sun: 0xe6e0d4 @ 1.15`, `hemi: 0xbcc8d2 / 0x26292c @ 0.62`, `rim: 0x9aa8b4 @ 0.22`).
3. **Kill emissive daytime glow** (`app.js` L280): reduce `warmGlow.emissiveIntensity` from `0.58` to `0.12`, warm-gray tint `0xc9b999`. In `js/buildings.js`, tone down strip lights on porch door (`L585`), garage lanterns (`L608-L609`), beach soffit (`L690`), cabin soffit (`L810`), and skyscraper crown/beacon (`L770`, `L774`).
4. **Apply canonical matte material palette** across `app.js` L268-L295 and `js/buildings.js` L79-L90 (especially replacing neon grass greens, tropical ocean cyan, and bright white concrete/coping).
5. **Desaturate road paint & sidewalks** (`app.js` L479-L500): asphalt `#26292c`, sidewalks `#9e9a92`, road dashed center line `#9ea09b` at `0.55` alpha instead of `#f0e1b0` yellow, crosswalks `#c9c5bc` at `0.45` alpha.

### P1: Geometry, Texture & Motion De-Gamification
6. **Break up flat grass (`app.js` L188-L201)**: Replace uniform stipple on `#6f8e56` with layered large soft patches of moss (`#3a473a`), olive (`#4d5744`), and cool shadow blotches on `#455241` with subtle `repeat.set(8, 8)` so it reads as natural terrain rather than astro-turf.
7. **Soften distant hills (`app.js` L452-L465)**: Replace sharp 9-sided cones (`ConeGeometry(1, 1, 9)`) with flattened organic ridges (`SphereGeometry(1, 10, 6)` squashed vertically with `scale.y` 0.25-0.4) tinted muted slate-green (`0x3e4c44` / `0x36433c`) so they recede cleanly into the `#a9b4bd` fog.
8. **Tone down ocean foam strip (`app.js` L443-L446)**: Replace single hard-edged straight plane with a soft linear-gradient alpha `CanvasTexture` or lower opacity (`0.38`) in `#c7cfd4`.
9. **De-emphasize toy vehicles (`app.js` L574-L592)**: Switch to muted dark/neutral colors with `roughness: 0.55`, slightly lower height (`0.30`) and longer wheelbase (`1.22`) so they read as scale-model cars rather than blocks.
10. **Restrain camera spiral (`app.js` L722-L756, L1099)**: Replace full 360° orbit (`Math.PI * 2 * t`) on every click with a calm 75°-100° sweeping arc (`Math.PI * 0.45 * t`) and slightly softer ease. A full spin feels dizzying/game-like.
11. **Slow crane swing (`app.js` L1076)**: Reduce `Math.sin(globalTime * 0.25 + i) * 0.45` to `Math.sin(globalTime * 0.08 + i) * 0.22` (barely perceptible ambient drift, not a metronome).
12. **Hide raw dune spheres & orange flags (`js/buildings.js` L489, L623-L624)**: Replace bright orange empty-lot flags with muted ochre (`#8f6c3e`) or simple brass surveyor stakes; replace visible faceted `addShrub` dune mounds with very low, wide flattened ellipses (`scale.y` <= 0.22).

### P2: UI Paper, Typography, CAD Sheet & Copy Tone
13. **Align UI paper & ink tokens (`styles.css` L7-L18, L78, L627, L722, L864)**:
    - `--paper: #ece8df` (was `#f6f1e4`)
    - `--paper-edge: #d4cec2` (was `#e4dcc8`)
    - `--cover: #1f3026` (was `#2c352f`)
    - `--cover-accent: #a6967a` (was `#c7a772`)
    - `--ink: #1d201d` (was `#1e231f`)
    - `--cad-paper: #ece8df` or soft cotton white `#f3f0e8` (was stark `#ffffff`)
    - `--cad-ink: #1d201d` (was `#1c1f22`)
    - `--cad-border: #d0ccc4` (was `#dde2e6`)
    - `.cloud-veil` gradient: tinted slate-paper mist `rgba(218, 224, 228, 0.94)` -> `rgba(176, 186, 194, 0.88)` instead of blinding white `rgba(255, 253, 248, 0.97)`.
    - Reduce heavy navy text-shadow on sky intro (`styles.css` L130, L316, L330, L343, L382) from `rgba(12, 36, 68, 0.56)` to subtle neutral slate `rgba(24, 28, 30, 0.36)`.
    - Add a subtle top fade scrim or soft translucent paper hairline behind `.topbar` when `data-phase="city"` so dark nav labels always stay legible over wet asphalt or deep forest.
14. **Drop cursive Sharpie font on Polaroids (`index.html` L11, `styles.css` L5, L729-L755)**:
    - Replace `Caveat` (`--font-hand`) with italic `Cormorant Garamond` or crisp `JetBrains Mono` uppercase captioning.
    - Remove alternating tilt (`rotate(-1.6deg)` / `rotate(1.4deg)`) on `.polaroid-card` so inspiration cards sit cleanly aligned like a monograph contact sheet.
15. **Mute CAD drawing blues (`blueprints.js` L627, L665-L699)**:
    - Sheet background `#f3f0e8` (warm vellum/paper instead of glaring `#fff`).
    - Glazing fill `#dfe5e8`, glazing stroke `#4f6573` (was `#eaf3fa` / `#4a86b8`).
    - Water fill `#e3e8ea`, stroke `#6c7f8a` (was `#eef5fb` / `#7eaed4`).
    - Primary ink `#1d201d`.
16. **De-slop copy & placeholder links (`index.html`, `data/city-plots.json`)**:
    - Rewrite overly poetic / AI-brochure phrasing in `data/city-plots.json`:
      - Remove clichés: `"biophilic supertalls"`, `"crystalline tower"`, `"public lantern crown"`, `"breathable green edges"`, `"calm microclimates"`, `"soft zenithal light"`, `"glow in sea light"`, `"sweeping ocean and sunset views"`.
      - Replace with concise, factual architectural notes (program, material logic, structural span, orientation, daylight strategy).
    - Replace generic placeholder URLs (`https://www.archdaily.com`, `archdaily.com/atrium-tower`, `dezeen.com/daylight-podium`) with real reference links or omit `url` until real citations are added.
    - Sync `materials[].swatch` hex values in `data/city-plots.json` to the canonical muted palette (especially replacing `#559eb5` pool, `#69b0bf` sea-glass, `#749c5b` / `#6d9656` lawns, `#9d4b3c` terracotta, `#f0ece4` white stucco, `#e6d8bc` sand).
    - Tighten `.notebook-cover` swing delay (`styles.css` L463) from `0.78s ... 0.42s` to `0.48s ... 0.14s` so opening feels crisp instead of theatrical.
    - Consider demoting/collapsing the raw JSON `"Claim this lot via git push"` block (`index.html` L158-L165) into a discreet `<details>` toggle so portfolio visitors stay immersed in the architectural monograph.
