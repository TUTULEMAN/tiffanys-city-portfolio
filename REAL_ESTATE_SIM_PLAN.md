# Real Estate & Autonomous NPC Simulation Plan: *Tiffany's City*

> A client-side CS + Real Estate Economics + Data Science + Architecture layer designed to run natively alongside the existing Three.js portfolio without disturbing the core rendering loop (`app.js`) or plot schema (`data/city-plots.json`).

---

## Baseline Spatial Footprint (`data/city-plots.json`)

The simulation operates directly on the existing **28 × 22** grid (`roadRows: [4, 9, 14, 18]`, `roadCols: [4, 10, 16, 22]`):

| District ID | Label | Bounds `(x1,y1)–(x2,y2)` | Plots (Built / In-Prog / Empty) | Total Area (grid²) | Landmark Plots |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `commercial` | Downtown Core | `(5,1)–(15,8)` | **11** (2 / 1 / 8) | 62 | `M1` (skyscraper), `B4` (tower), `B3` (timber studio) |
| `residential` | Garden District | `(1,10)–(15,20)` | **17** (3 / 0 / 14) | 99 | `R1` (family house), `A2` (courtyard), `C2` (modern) |
| `civic` | Waterfront Park | `(17,1)–(21,13)` | **6** (2 / 1 / 3) | 38 | `A1` (cabin), `B2` (pavilion), `B6` (pavilion) |
| `beach` | Coastal Shore | `(23,1)–(26,20)` | **5** (2 / 0 / 3) | 36 | `S1`, `S2` (beach villas) |
| **Total** | | **28 × 22 grid** | **39** (9 / 2 / 28) | **235** | **76.9% buildable capacity remaining** |

Road intersections `(roadCols × roadRows)` give **16** exact navigation waypoints for NPC pathing with zero A* overhead on the main thread.

---

## 1. Autonomous NPC Archetypes & Utility Functions

Each agent belongs to one of four household/market archetypes. On each market tick, an NPC evaluates candidate plots `i` (built or residentially/commercially eligible) using a normalized **Cobb-Douglas-inspired linear utility score** `U_a(i) ∈ [0, 100]` minus normalized price burden:

$$
U_a(i) = 100 \cdot \left( \sum_{k \in \mathcal{F}} w_{a,k} \cdot f_k(i) - \lambda_a \cdot \frac{\hat{P}_i}{B_a} \right) + \varepsilon_{a,i}
$$

where `f_k(i) ∈ [0, 1]` are spatial/architectural features of plot `i`, `w_{a,k}` are archetype preference weights (`Σ w = 1`), `B_a` is the archetype's budget cap, `λ_a` is price sensitivity, and `ε_{a,i} ~ N(0, 0.04)` adds realistic heterogeneity.

### Normalized Feature Vector `f_k(i)` (computed once per plot, updated when a plot changes status)

- **`f_comm(i)`**: Inverse Manhattan distance along roads to nearest built/in-progress `commercial` plot (`M1`, `B4`, `B3`), normalized `[0, 1]`.
- **`f_civic(i)`**: Proximity to `civic` amenities (`B2`, `A1`, `B6`) and waterfront edge `x = 22`.
- **`f_beach(i)`**: Proximity to `beach` shoreline (`x = 26`) and sightline bonus for plots with unobstructed east-facing rows (`S1`–`S5`, `K1`–`K3`).
- **`f_res(i)`**: Quiet neighborhood density factor (peaks near `residential` cluster `R1`, `A2`, `C2`; decays inside heavy `commercial` blocks).
- **`f_walk(i)`**: **Walkability / Transit score**: `1 / (1 + d_road(i))` where `d_road` is distance to the nearest road axis (`[4, 9, 14, 18]` or `[4, 10, 16, 22]`) plus intersection corner bonus.
- **`f_green(i)`**: Proximity to Waterfront Park (`x ∈ [17,21]`), Garden District courtyards (`A2`), and lower lot-coverage ratio.
- **`f_lot(i)`**: Normalized parcel footprint `(w · h) / max(w · h)`, where `max = 9` (e.g., `M1`, `C2`, `R8`, `R12`, `B2`, `B6`, `S1`, `S2`).

### Archetype Weights Matrix (`w_{a,k}`)

| Archetype | Share of 120 NPCs | `comm` | `civic` | `beach` | `res` | `walk` | `green` | `lot` | Budget `B_a` ($/sqft) | Price Sensitivity `λ_a` | Daily Routine Loop |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Commuters** | 35% (42) | **0.32** | 0.08 | 0.04 | 0.08 | **0.28** | 0.10 | 0.10 | `$620` | `0.45` | Home (`R*`/`B3`) → `M1`/`B4` → Civic cafe (`B2`) → Home |
| **Families** | 25% (30) | 0.06 | **0.18** | 0.08 | **0.24** | 0.08 | **0.20** | **0.16** | `$540` | `0.55` | Home (`R1`/`A2`/`C2`) → Waterfront Park (`B2`/`B6`) → Home |
| **Coastal Buyers** | 15% (18) | 0.04 | 0.12 | **0.42** | 0.06 | 0.06 | 0.14 | **0.16** | `$980` | `0.25` | `S1`/`S2` → Beach boardwalk (`x=22..26`) → Pavilion (`B2`) |
| **Creatives / Students** | 25% (30) | **0.22** | **0.20** | 0.06 | 0.10 | **0.26** | 0.12 | 0.04 | `$410` | `0.70` | Studio (`B3`/`M*`) → Gallery/Pavilion (`B2`/`A1`) → Home |

> **Architectural payoff:** Updating an empty lot in `city-plots.json` (e.g., turning `M4` into a sunlit gallery or `R8` into a townhome cluster) immediately shifts NPC foot traffic, neighborhood scores, and willingness-to-pay-no hardcoded paths required.

---

## 2. Live Hedonic Pricing Model

Each plot `i` carries a dynamic price per square foot `P_i(t)` updated every simulation tick `t` (1Hz):

$$
P_i(t) = P^{\text{base}}_{d(i)} \cdot \Big(1 + V_i + Q_i(t) + \alpha \cdot E_i(t)\Big) \cdot \left(\frac{1 + r_{\text{ref}}}{1 + r(t)}\right)^{\gamma} \cdot \left(\frac{D_{d(i)}(t)}{S_{d(i)}(t)}\right)^{\eta_d}
$$

With smoothed exponential damping so prices glide naturally rather than jitter:

$$
\hat{P}_i(t) = (1 - \beta) \hat{P}_i(t-1) + \beta P_i(t), \qquad \beta = 0.18
$$

### Term Definitions & Portfolio-Calibrated Defaults

| Symbol | Meaning | Default / Formula |
| :--- | :--- | :--- |
| `P^base_{d(i)}` | District baseline `$/sqft` | `commercial`: `$520` · `residential`: `$410` · `civic`: `$460` · `beach`: `$780` |
| `V_i` | **View & Corner Premium** | `+0.22` east oceanfront (`x2 ≥ 25`), `+0.10` park-facing (`x2 = 16` or `x1 = 17`), `+0.05` road corner |
| `Q_i(t)` | **Status / Quality Multiplier** | `built`: `+0.25` (skyscraper `+0.35`, modern/courtyard `+0.22`), `in-progress`: `+0.08`, `empty`: `-0.18` |
| `E_i(t)` | **Spillover / Amenity Externality** | Mean utility score of adjacent built plots (`α = 0.15`), capturing gentrification near `M1` & `B2` |
| `r(t)` / `r_ref` | **Mortgage Interest Rate** | Slider `2.5% – 9.0%` (default `5.5%`, `r_ref = 5.5%`, duration elasticity `γ = 3.2`) |
| `D_d(t) / S_d(t)` | **Demand-to-Supply Ratio** | `D_d` = count of NPCs ranking district `d` in top 3 choices; `S_d` = active built + `in-progress` plots (floored at `1`) |
| `η_d` | **Demand Elasticity** | Slider `0.10 – 0.85` (default: `commercial` `0.45`, `residential` `0.35`, `civic` `0.25`, `beach` `0.60`: coastal land is inelastic!) |

**Total Estimated Lot Value:**

$$
\text{LotValue}_i(t) = \hat{P}_i(t) \cdot (w_i \cdot h_i \cdot \text{SQFT\_PER\_UNIT}) \cdot \text{FAR}_{d(i)}
$$

where `SQFT_PER_UNIT = 1,200` and Floor Area Ratio `FAR` defaults to `commercial: 6.0`, `residential: 1.5`, `civic: 1.2`, `beach: 1.0`.

---

## 3. Data Science Visualization Ideas

1. **Notebook Price Sparkline (`<svg>` / `<canvas>`)**
   - Inside the existing plot inspection drawer/notebook, render a compact 60-tick rolling sparkline of `P_i(t)` vs. district median, plus a mini badge showing `%Δ` and top driver (e.g., `↑ Ocean View +22%`, `↓ Rate Sensitivity -4.1%`).
   - Clicking a sparkline point highlights the matching tick in the macro stats.

2. **Optional 3D Land-Value Heatmap Overlay**
   - Toggle button (`Heatmap: Off / $/sqft / Demand`) that projects a subtle, semi-transparent `THREE.MeshBasicMaterial` plane (`y = 0.04`, `depthWrite: false`) over each plot colored on a perceptually uniform ramp (`#1d4ed8` cool → `#10b981` mid → `#f59e0b` hot → `#e11d48` peak).
   - Zero shader compilation overhead: just update `.color.setHex()` on the 39 cached overlay meshes once per 1Hz tick.

3. **Interactive Market Control Sliders (Collapsible Drawer)**
   - **Interest Rate `r(t)`** (`2.5%` – `9.0%`)
   - **Demand Elasticity `η`** (`0.1` – `0.85`)
   - **NPC Population** (`40` – `250`)
   - **Sim Speed** (`Pause` / `1×` / `4×`)
   - **Infill Policy Toggle** (simulates developing 50% of empty `R*`/`M*` lots to demonstrate supply-side price cooling in real time).

4. **One-Click CSV / JSON Simulation Export**
   - Keep a ring buffer of the last **300 ticks** (`tick, timestamp, interestRate, plotId, district, status, priceSqft, lotValue, npcDemand, topArchetype`).
   - Export buttons trigger a pure client-side `Blob` download (`tiffanys-city-market-ticks.csv` / `.json`) so a portfolio reviewer can open the exact run in Python/pandas, R, or Observable.

5. **Archetype Mix Stacked Bar**
   - Inside the district summary, show which archetype is winning each parcel (e.g., *Garden District: 52% Families, 28% Commuters, 20% Creatives*).

---

## 4. Performance Architecture (60 FPS, Pure Client-Side JS)

Goal: **120–250 autonomous NPCs + live hedonic pricing across 39 plots at a locked 60fps** on modest laptops without modifying `app.js`'s core shadow or render pipeline.

### Key Architectural Choices

1. **`THREE.InstancedMesh` for NPCs (2 Draw Calls Total)**
   - Instead of 120 individual `THREE.Group` meshes, use **2 `InstancedMesh` objects**:
     - `npcBodies`: low-poly capsule/cylinder (`12` segments, ~40 tris each) with per-instance archetype color via `setColorAt()`.
     - `npcHeads`: low-poly icosahedron/sphere (`1` detail, ~20 tris each) or a single merged `BufferGeometry` if you want **1 draw call** total.
   - Total geometry for 150 NPCs: **~6,000 triangles, 1–2 draw calls, < 0.15ms GPU time**.
   - Reuse a single module-level `THREE.Matrix4` / `THREE.Vector3` / `THREE.Quaternion` scratch object inside the update loop to guarantee **zero per-frame GC allocations**.

2. **Decoupled 1Hz Economic Tick (`sim-worker.js` or Throttled Main-Thread)**
   - **Recommended:** Put hedonic pricing, utility matrix math, and ring-buffer history in a standalone `js/market-sim.js` module with a clean `step(dt)` API. Run it via a **1Hz `setInterval` (or `accumDt >= 1.0` inside `requestAnimationFrame`)**: 39 plots × 150 NPCs = 5,850 scalar ops/tick, which takes **< 0.08ms** on the main thread!
   - **Scale path (1,000+ NPCs):** Move `js/market-sim.js` into a `Web Worker` communicating via `Float32Array` `Transferable` buffers `[x, z, heading, archetypeId]` every 100ms, while the render loop linearly interpolates (`lerp`) positions at 60fps.

3. **Manhattan Road-Graph Pathing**
   - Precompute the 16 road intersections `(roadCols × roadRows)` at startup.
   - NPCs pick a target plot entrance, snap to the nearest road axis, and walk along straight road segments using simple parametric interpolation `(t ∈ [0, 1])` with small lateral lane offsets (`±0.18` grid units) so commuters walk smoothly on sidewalks without clipping buildings.
   - Cost: **O(1)** per NPC per frame.

4. **Lazy DOM / Visualization Updates**
   - Update heatmap colors and notebook sparkline **only on the 1Hz economic tick** (and only redraw the sparkline SVG/canvas when the notebook panel is open).
   - Never touch `innerHTML` inside the `requestAnimationFrame` loop.

---

## 5. Phased MVP Roadmap

| Phase | Scope | New Files (No Core Rewrites) | Portfolio Value | Est. Effort |
| :--- | :--- | :--- | :--- | :---: |
| **Phase 1: Core Market Engine** | Static feature extractor from `city-plots.json`, 4 NPC archetype weights, live 1Hz hedonic pricing model, console/API readouts | `js/market-sim.js` | Demonstrates applied real estate economics & clean modular JS | ~2 hrs |
| **Phase 2: Visual Simulation** | 120 instanced NPCs walking Manhattan road axes + subtle 3D land-value heatmap toggle | `js/npc-layer.js`, tiny hook in `app.js` | High visual "wow" factor at 60fps (1–2 draw calls) | ~2–3 hrs |
| **Phase 3: Data Science UI** | Notebook price sparkline, top price-driver badges, collapsible sliders (rate / elasticity / pop / infill policy) | `js/market-ui.js` | Interactive sandbox connecting CS, Econ & Architecture | ~2 hrs |
| **Phase 4: Export & Polish** | 300-tick ring buffer, CSV/JSON download, optional Web Worker mode for 500+ NPCs, neighborhood summary modal | Update `js/market-sim.js` & `js/market-ui.js` | Turns portfolio piece into a reproducible data-science artifact | ~1.5 hrs |

### Suggested Starting Point
If picking just **one** slice first, build **Phase 1 + Heatmap Toggle (subset of Phase 2)**: it proves the hedonic pricing model immediately against the real 39 plots in `data/city-plots.json`, stays visually faithful to the architectural aesthetic, and cleanly unlocks NPCs, sparklines, and CSV export afterward.


## Academic Research Foundations (Target Universities)

These peer-reviewed papers directly inspire Tiffany's City simulation equations and NPC agent rules:

1. **UC Berkeley: Paul Waddell (2003)**
   *Microsimulation of Urban Development and Location Choices: Design and Implementation of UrbanSim* (*Networks and Spatial Economics*, 3(1):43-67).
   - **What to implement**: Disaggregate household location choice using discrete bid-price functions stratified by income and household composition (families with children vs. singles), plus developer lag between demand shocks, permitting, and construction completion (causing realistic over- and under-building cycles).

2. **MIT: Denise DiPasquale & William C. Wheaton (1996)**
   *Urban Economics and Real Estate Markets* (DiPasquale-Wheaton 4-quadrant model).
   - **What to implement**: Couple the property space market (rent determined by stock and NPC demand) to the asset market (price = rent / cap rate, sensitive to interest rates) and construction flow (new units added when market price exceeds replacement cost).

3. **Harvard & Stanford: Edward L. Glaeser, Joseph Gyourko & Raven E. Saks (2005)**
   *Why Have Housing Prices Gone Up?* (*American Economic Review*, 95(2):329-333) and *Why is Manhattan So Expensive? Regulation and the Rise in Housing Prices* (*Journal of Law & Economics*, 48:331-369).
   - **What to implement**: Consumer utility $U(D) + a - P$, land-use regulatory/zoning elasticity slider controlling how steep prices spike when supply is capped, and construction cost sensitivity to interest rate $rK$.

4. **Cornell University: Multi-Agent Policy Simulation System**
   *A Multi-Agent Policy Simulation System for Housing Market Dynamics* (`ecommons.cornell.edu`).
   - **What to implement**: Separate Buyer, Seller, and Developer agent classes where transaction volumes and clearing prices emerge from actual bid/ask matching and policy toggles (such as LTV limits and zoning caps).

5. **Agent-Based Systemic Risk: Geanakoplos, Axtell, Farmer et al. (2012)**
   *Getting at Systemic Risk via an Agent-Based Model of the Housing Market* (*American Economic Review*, 102(3):53-58).
   - **What to implement**: Heterogeneous household budgets with Loan-to-Value (LTV) constraints and exogenous mortgage rate shock experiments ("ratefall" from 4% to 8%).

6. **Spatial Sorting: Thomas C. Schelling (1969, 1971)**
   *Models of Segregation* (*American Economic Review*, 59:488-493) and *Dynamic Models of Segregation* (*Journal of Mathematical Sociology*, 1:143-186).
   - **What to implement**: Local neighborhood externality feedback where gentle individual proximity preferences gradually shape emergent neighborhood clusters around parks, transit avenues, and oceanfront views.

## Expanded NPC Archetypes (8 Distinct Groups)

Beyond the core 4 archetypes, add 4 richer economic roles for deeper urban realism:
- **Remote Tech Workers**: Flexible commute, pay premiums for spacious home offices, ocean views, and quiet tree-lined blocks.
- **Developers / Investors**: Monitor land price vs. replacement cost ($P > CC + L + EP$) and flag open lots as "High Feasibility" when spreads widen.
- **Downsizers / Retirees**: Prefer single-story accessible layouts, quiet civic parks, and low-maintenance courtyard homes near water.
- **Local Retail / Cafe Founders**: Seek high foot-traffic intersections near commercial towers and civic pavilions; boost nearby residential walkability scores once placed.
