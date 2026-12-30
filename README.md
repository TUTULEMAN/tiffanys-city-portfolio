# Tiffany's City

A public sandbox to discover breakthroughs in non-generative AI and toward AGI.

Tiffany's City is a live 3D coastal city built with Three.js. It is divided into two regions linked by a scenic coastal road: **Downtown** (highrises, **Tiffany's University**, **Grand City Library**, **Museum of Design & Science**, parks) and **Living & Coast** (Beverly Hills estates, suburban homes, Malibu beach houses, Tiki Bars, beach volleyball courts, small parks, and a 6-hole coastal golf course).

The expanded blueprint for the sandbox and its civic institutions is in `AI_HARNESS_SANDBOX_IDEA.md`.

## Current UI & onboarding

- **Top-right onboarding button.** One combined button (`Create avatar & connect agent`) opens the avatar creator and demo connect flow inside one modal.
- **3D avatar preview.** Smooth PBR WebGL preview (`js/avatar-3d.js`) derived from the guide figure palette, with a blocky SVG fallback if WebGL is unavailable. Up to 6 interest toggles drive agent learning.
- **Single region toggle.** One top-bar button switches smoothly along the curved coastal road between **Living & Coast** and **Downtown**.
- **Building Analytics sidebar.** Clicking any building or selecting it in search opens a right-hand analytics sidebar showing live occupancy, active agents, 4 KPI metric bars, and a 12-hour activity chart.
- **Sky return & mobile support.** `Return to sky` lives inside the Timeline drawer. Portrait touch phones see a calm rotate-to-landscape prompt (`Continue anyway` to dismiss).
- **Storage.** Avatars live in `localStorage` in this browser only (`tiffanys-city.avatars.v1`). There is no backend yet.

The visitor-facing site can explain the public mission. The agents inside the city are not told that they are in a sandbox or that the mission is AGI.

## Shelved features (kept in repo)

These earlier features stay intact in the repo behind `LEGACY_MODES` in `app.js` so they can be re-enabled later for floor-by-floor interior tours:

- 360-degree spiraling camera, architect field notebook (`#detail-sheet`), CAD drawings (`blueprints.js`), polaroid inspiration links, and Property Manager interior tour (`js/interior.js`).
- `js/market-sim.js` valuation helpers and `REAL_ESTATE_SIM_PLAN.md`.
- `designs/` folder for adding future architecture designs.

## Running locally

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

## Tests

Run all 8 Node test suites with:

```bash
npm test
```

## Structure

- `index.html`, `styles.css`: top bar, region toggle, Building Analytics sidebar, Resident Registry phone, Council drawer, onboarding modals, and rotate prompt.
- `app.js`: Three.js scene, 3D cloud intro, road-following camera, `LEGACY_MODES` flags, search, timeline, and analytics sidebar wiring.
- `js/living-region.js`: connecting coastal highway, roadside homes, golf course, parks, beach volleyball courts, palms, and coastal traffic.
- `js/buildings.js`, `js/city-props.js`, `js/interior.js`, `blueprints.js`: procedural buildings (including University, Library, Museum, Beverly Hills, Malibu, suburban, Tiki Bar, Clubhouse), props, interiors, and drawings.
- `js/building-analytics.js`: deterministic occupancy, active agents, metrics, and 12-hour activity snapshots for every building.
- `js/realism-pass.js`: procedural coastal PMREM sky environment, sky dome, horizon fog, tightened shadow frustum, PBR bump/roughness maps, Fresnel rims, wet-sand tide line, caustics, sea mist, and adaptive quality monitor.
- `js/avatar.js`, `js/avatar-3d.js`, `js/avatar-ui.js`, `js/interests.js`, `js/records.js`, `js/life.js`, `js/city-life.js`, `js/roles.js`, `js/roles-ui.js`, `js/inert.js`: avatar creation, records, life simulation, world roles, and modal focus management.
- `js/market-sim.js`, `js/registry.js`, `js/registry-ui.js`: market simulation and Resident Registry demo.
- `data/city-plots.json`: Downtown masterplot grid and building metadata.
- `vendor/`: locally vendored Three.js `r147` and `OrbitControls`.
- `tests/`: 8 Node `node:assert` test suites plus Playwright browser checks.
- `.github/workflows/static.yml`: single static GitHub Pages deployment workflow.
- `AI_HARNESS_SANDBOX_IDEA.md`: blueprint for the public non-generative AI sandbox toward AGI.
- `docs/PLATFORM_MIGRATION_ARCHITECTURE.md`: target architecture, cost estimates, storage adapter contract, and roadmap for migrating off GitHub Pages.
- `js/storage-adapter.js`: async `StorageAdapter` (offline `localStorage` default + Phase 1 remote API client).
- `infra/`: ready-to-connect Cloudflare Workers API Gateway, Postgres + `pgvector` schema, Tier 0/1 CPU worker, Courthouse sandbox runner, `.env.example`, importable n8n workflow JSON, and setup guide (`infra/README.md`).
