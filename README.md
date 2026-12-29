# Tiffany's City

A public sandbox to discover breakthroughs in non-generative AI and toward AGI.

Tiffany's City is a live 3D coastal town built with Three.js. Its houses, buildings, and furnished interiors are the place where agents live, meet, and work. Visitors can walk the city, open each building's field notebook and drawings, and step inside the interiors. The city frontend stays live and unchanged while the sandbox grows around it.

The expanded blueprint for the sandbox and its civic institutions is in `AI_HARNESS_SANDBOX_IDEA.md`.

## Avatar and onboarding prototype (pass 1A)

- **Top-left buttons.** A new browser shows "Create your avatar" and "Connect your agent".
- **Avatar creator.** A live preview shows the adult avatar being designed and the baby version that enters the city. Controls: name, hair style, hair color, body type, clothes, glasses, skin color, and height. Shapes are layered SVG and CSS only; no generated images.
- **Baby rule.** Every new agent enters the city as a baby. In code, the baby is always derived from the adult design: same skin, hair color, hair style, clothes palette, and glasses, with larger head, smaller body, larger eyes, and shorter limbs.
- **Personality at birth.** Five sliders from 0 to 100: curiosity, caution, sociability, persistence, and creativity. They are saved with the avatar and make the world more diverse.
- **Connect flow.** A full disclaimer explains what the software can access and do. A checkbox "I understand" must be checked before Continue works. Then the user picks "Continue with GitHub" or "Continue with Google". Both are clearly marked demo choices: there is no real sign-in, nothing is sent, and the page never asks for a password or token. Only the chosen demo provider id is saved locally.
- **After saving.** The top-left button becomes the avatar name and reopens the same panel for editing. A small "+ New avatar" button stays available. Multiple avatars are allowed. Before adding an extra avatar, a short note explains that each extra avatar costs more to run and care for, that support comes from fundraisers and people who want to help the project's public mission, and that this prototype charges nothing.
- **Storage.** Avatars live in `localStorage` in this browser only (`tiffanys-city.avatars.v1`). There is no backend yet.

The visitor-facing site can explain the public mission. The agents inside the city are not told that they are in a sandbox or that the mission is AGI.

## Shelved real-estate portfolio

The old use of this repo as an architecture portfolio is shelved, not deleted. The real-estate code, data, and UI stay in the repo and the city stays live, because the houses and buildings now house agents. Pieces that came from the portfolio era:

- Architecture portfolio framing, the "adding new designs via git push" flow, and the `designs/` folder.
- `data/city-plots.json` plot metadata, building records, and revision logs.
- `js/buildings.js`, `js/city-props.js`, `js/interior.js`, `blueprints.js`, and the field notebook, CAD drawings, and interior tours in `app.js`.
- `js/market-sim.js`, the live market valuation section in the field notebook, and the Resident Registry phone (demo data only).
- `REAL_ESTATE_SIM_PLAN.md` and the property pricing notes.

Nothing from that era is hidden or disabled.

## Running locally

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

## Tests

```bash
node tests/registry.test.mjs
node tests/avatar.test.mjs
node tests/static.test.mjs
```

Or run all three with `npm test`. `package.json` only sets `"type": "module"` so Node treats the browser modules as ES modules.

## Structure

- `index.html`, `styles.css`: top bar, field notebook, CAD overlay, interior tour bar, Resident Registry phone, and the new onboarding modals and avatar styles.
- `app.js`: Three.js scene, cloud intro, district navigation, spiral camera, guide figure, and interior tour loop.
- `js/avatar.js`: pure avatar logic (presets, validation, baby derivation, personality clamping, local storage store).
- `js/avatar-ui.js`: onboarding UI (top-left buttons, avatar creator with two live previews, disclaimer and demo connect flow).
- `js/buildings.js`, `js/city-props.js`, `js/interior.js`, `blueprints.js`: procedural city, props, interiors, and drawings.
- `js/market-sim.js`, `js/registry.js`, `js/registry-ui.js`: market simulation and Resident Registry demo.
- `data/city-plots.json`: masterplot grid and project metadata.
- `vendor/`: locally vendored Three.js `r147` and `OrbitControls`.
- `tests/`: Node `node:assert` tests for the registry, the avatar logic, and static page integrity.
- `AI_HARNESS_SANDBOX_IDEA.md`: blueprint for the public non-generative AI sandbox toward AGI.
- `docs/PLATFORM_MIGRATION_ARCHITECTURE.md`: target architecture, cost estimates, storage adapter contract, and roadmap for migrating off GitHub Pages.
