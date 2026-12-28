# Handoff - sandbox-1b-4 avatar enters the world

## Outcome and state

- **State:** complete. Node tests and the full headless browser check are green on the branch. The code commit is on `build/sandbox-1b-4`; this handoff and the screenshots are the next commits on the same branch.
- **Outcome:** a user who creates an avatar and links the harness now sees that avatar live in the city. It spawns at one of the built residential houses and the camera cuts straight to that house. A once-only intro plays: a 360 degree spiral camera sweep around the avatar, smoke puffs and confetti, the avatar jumps in a spiral and lands, then the agent speaks its own two lines ("I'm home." then "My journey is beginning.") in a speech bubble with its name. One click or Escape skips the intro and lands the avatar; it never replays for that avatar on later loads. The landed avatar has a name button in the city. Pressing it opens the ID card, the birth certificate and a live statistics dashboard, and moves the camera close to follow the avatar. Escape or the Leave button returns to the free city view; the avatar keeps moving. The avatar walks the roads to the places that match up to 6 chosen interests (shopping for skills, the library to learn and teach, its job to build, care, make music, explore and so on) and each finished task awards progress. Tasks completed, knowledge, morale, progress and paths tried are stored per avatar and survive reload, and the birth certificate has a live statistics side panel.
- **Branch:** `build/sandbox-1b-4`, created from `build/sandbox-1b-2` at `70626e8eb4a327741fca203a4eecd824292bbbbd` (pass 1B-2 handoff, accepted).
- **Base:** `70626e8eb4a327741fca203a4eecd824292bbbbd`.
- **Code and test commit:** `93ba12fdec5d02a268a055d62c8fd902919df35d` - "Avatar enters the world: spawn, intro, follow camera and live stats".
- **Handoff commit:** this file is added in the next commit on the same branch.
- **Untouched:** `main` stays at `8dfc8d0`; nothing was deployed. The city, houses, buildings, interiors, real-estate code, `js/buildings.js`, `js/city-props.js`, `js/interior.js`, `js/market-sim.js`, `js/registry.js`, `js/registry-ui.js`, `js/aging.js` and the README were not edited. In `app.js` only the existing points that build the world, run the render loop, handle Escape and clicks, and cancel the camera on city navigation changed. Pass 1B-1 and 1B-2 behaviour is kept and re-checked.

## What was built

1. **Avatar spawn and intro (`js/city-life.js`, new; wired from `app.js` and `js/avatar-ui.js`).**
   - Only the active avatar with a linked harness (`provider` set by the existing connect flow) enters the city. A local-only avatar stays out.
   - The home is chosen per avatar id from the built residential houses (`A2`, `C2`, `R1`, `S1`, `S2`); the avatar spawns on the front yard of its home plot. To the user the camera "cuts into that house": the cut is a hard camera move to a close orbit around the avatar at its home house, then the spiral sweep.
   - Intro: 360 degree spiral camera sweep (2.8 s, radius 13 to 6.2, height 7.6 to 3.1), 9 smoke puffs and 40 confetti pieces, the avatar jumps in a spiral (2 turns, 1.9 m high) and lands on its home spot, then the speech bubble shows the agent's name with "I'm home.", then "My journey is beginning." (3.6 s). Shortened to 0.8 s sweep with no particles under reduced motion.
   - Skip: one click on the city or Escape stops the intro, clears particles and speech, and drops the avatar landed at home in normal city view. A skipped intro counts as seen.
   - Once per avatar: `introSeen` is stored per avatar in the life store (`tiffanys-city.life.v1`). Later loads, including reloads, do not replay it. A new avatar id runs its own intro once.
2. **Name button and follow camera.**
   - `#avatar-name-btn` floats on the avatar's head in the city view and pins to the screen edge when the avatar walks out of frame, so it stays reachable. Its text is the avatar name; it is hidden during the intro.
   - Pressing it enters the follow camera (camera eases to about 6.9 m from the avatar and keeps tracking it) and dispatches `citylife:namerecord`. The UI opens `#city-record-modal`, which shows the 1B-1 ID card and birth certificate (same builders as the existing dialogs) plus the live statistics panel. Escape closes the record first and keeps the follow camera; the next Escape, or the `#follow-leave-btn` Leave button, restores the pre-follow camera, target and phase, and the avatar keeps walking. City navigation (district buttons, plot focus, interior tour, return to sky) also cancels the avatar camera.
   - `#avatar-speech` is the agent's voice slot: speaker name in `.avatar-speech-name`, line in `.avatar-speech-text`, `role="status" aria-live="polite"`.
3. **Avatar life and stats (`js/life.js`, new; `js/avatar-ui.js`).**
   - `ACTIVITIES` maps each of the 12 interests to one job path, one built plot, a place name, a task and gains. Examples: trade shops for a new skill at the Glass Horizon shops; teaching and research go to the Botanical Reading Hall library; the academia path has `job: "Academia"` and research solves a complex problem at work. Growing food tends the home garden (so the first task completes at home).
   - The avatar walks a road-aware route (nearest crossing, along roads, to the yard of the destination), works there for 3.2 s, then moves to the next stop of its route, looping through its chosen interests (never more than 6). Walking and working stay inside the main render loop; the idle-render throttle is lifted while the avatar is active.
   - Each finished task emits `citylife:activity`; the UI records it through `recordActivity` and saves the life store. Stats: Tasks completed, Knowledge, Morale (capped at 100), Progress, Paths tried. Each row shows its label, value and a source line that says what it comes from; the panel also shows the last task and time.
   - Stats are stored per avatar under `tiffanys-city.life.v1` and survive reload. The birth certificate dialog from the creator now has the same live statistics panel beside the certificate (side by side on desktop, stacked on mobile).
4. **In-world limits kept:** the avatar, its tasks and the city text never mention the mission, tiers, hidden checks or the aging ladder. `js/life.js` and `js/city-life.js` are pure in-world text and `getAgentGateInput` is untouched.

## Changed paths (code commit `93ba12fdec5d02a268a055d62c8fd902919df35d`)

| Path | Change |
| --- | --- |
| `js/life.js` | New pure module: `ACTIVITIES` (one job, place, task and gains per interest), `stopsFor`, `emptyStats`, `normalizeStats`, `applyActivity`, `statsRows`, `emptyLife`, `normalizeLife`, `loadLife`, `saveLife`, `lifeFor`, `markIntroSeen`, `recordActivity`. No DOM, storage globals or clock. |
| `js/city-life.js` | New classic script: avatar figure (recolored `CityInterior.createGuideFigure`), home pick, road route, walking and work loop, intro and skip, particles, speech bubble, name button, follow camera, overlays, `getState`. |
| `js/avatar-ui.js` | Imports the life store; syncs the linked active avatar (name, resolved palette, up to 6 stops) into `CityLife`; listens for `citylife:introdone`, `citylife:activity`, `citylife:namerecord`; shared `buildIdCardArticle` / `buildCertificateArticle`; live stats panels on the certificate and the city record view; `#city-record-modal` added to `modalLayers`. |
| `index.html` | Loads `js/city-life.js` before `app.js`; adds `#avatar-name-btn`, `#avatar-speech`, `#follow-leave-btn`, the certificate layout with `#certificate-stats`, and `#city-record-modal` (ID card, certificate, stats). |
| `styles.css` | New section for the name button, speech bubble, Leave button, statistics panel, certificate side layout and city record grid; no rules added for removed markup. |
| `app.js` | `CityLife.attach(...)` at the end of `buildWorld`; `CityLife.update(dt, now)` in the main loop; idle throttle lifted while the avatar is active; Escape and city clicks route to the intro/follow camera; `cancelCamera()` on district fly, plot focus, interior tour and return to sky. |
| `package.json` | `npm test` also runs `tests/life.test.mjs`. |
| `tests/life.test.mjs` | New Node tests for activities, routes, stats, validation, life store, intro-seen, persistence and clean wording. |
| `tests/static.test.mjs` | Updated layer count and `modalLayers`; new checks for the 1B-4 markup, script order, app wiring, event names, speech lines, storage key, no console, no mission wording. |
| `tests/browser_check.py` | GPU-independent counters now also time city renders; `--only` group filter; new `avatar world` group with 31 checks per viewport. |
| `docs/tasks/sandbox-1b-4/screenshots/` | 12 JPEG screenshots (desktop and mobile) in the follow-up commit. |
| `docs/tasks/sandbox-1b-4/handoff.md` | This handoff. |

## Decisions

- **"Inside a residential house":** the city houses have no enterable exterior-scale interior (the interior tour is a separate room scene). The avatar spawns on the front yard inside the footprint edge of its home house (`R1`, `A2`, `C2`, `S1` or `S2`), and the camera cuts straight to a close orbit around it at that house. This keeps the avatar on the real city map where it can walk to places.
- **Name button opens a combined record view:** the 1B-1 ID card drawer and certificate dialog are separate overlays and open over the panel; opening both at once would fight the focus trap. The name button opens one record card that reuses the same ID card and certificate builders side by side with the live stats panel. The certificate dialog from the creator also gets the stats panel beside it, as asked for the "certificate side dashboard".
- **Name button pins to the screen edge** when the avatar is off camera, so it stays reachable while the avatar walks; the speech bubble only shows while the avatar is on screen.
- **Stats live in a separate life store** (`tiffanys-city.life.v1`), keyed by avatar id, so the 1B-1/1B-2 avatar record validation does not change and old records keep working. Intro-seen is stored there too, per avatar.
- **City avatar look:** the city figure reuses `CityInterior.createGuideFigure` and recolors its jacket, trousers, shirt, skin and hair to the avatar's chosen presets, and drops the guide's rolled plan. Hair style and glasses are not rebuilt in the city figure (they show in the creator preview, ID card and certificate). This keeps the figure at the guide's geometry and material budget.
- **Avatar walk route:** simple road-aware path (home yard to nearest road crossing, along road rows and columns, to the destination yard). No new pathfinding code, no collision mesh.
- **Walking speed and dwell:** 5.6 m/s walking, 3.2 s per task, so a task finishes within about 4 s at home and within about 10-15 s on a far stop; the browser check waits up to 30 s for the second task.
- **Frame cost:** one figure (reused guide geometry, shared cached materials, cast shadows off), particles only during the intro sweep (9 + 40 small meshes, removed at the end), no extra renderer. Continuous rendering only while the avatar is active in the city, the intro runs or the camera follows.

## Commands and results (on `build/sandbox-1b-4`, code commit `93ba12fdec5d02a268a055d62c8fd902919df35d`)

```text
node --check app.js                  -> exit 0
node --check js/city-life.js         -> exit 0
node --check js/avatar-ui.js         -> exit 0
npm test                             -> exit 0
  all registry tests pass / deep model tests pass / audit regression tests pass
  worker C tests pass: 5395 checks, 0 known bugs marked xfail
  all avatar tests pass
  all records tests pass
  all aging tests pass
  all interest tests pass
  all life tests pass
  all static checks pass
```

Browser check (venv `/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe`, headless Chromium with `--use-angle=d3d11 --enable-gpu`, external requests blocked, run from the repo root):

```text
python tests/browser_check.py --shots <dir>
  -> 217/217 checks passed, exit 0, both viewports (155 existing checks + 31 new checks per viewport).

python tests/browser_check.py --only "avatar world" --shots C:/Users/imgay/Projects/agent-server/merge-sandbox-1a/docs/tasks/sandbox-1b-4/screenshots
  -> 62/62 checks passed, exit 0.
```

New coverage in the check (both viewports):
- a local-only avatar (no linked harness) stays out of the city;
- linked avatar spawns at a built residential house, phase `avatar-intro`, camera cut within 16 m of the house; name button hidden during the intro;
- intro fires smoke puffs and confetti; camera sweep changes angle around the avatar;
- the first line is spoken with the agent's own name as speaker; both lines run in order ("I'm home." then "My journey is beginning."); avatar lands at home height; intro-seen stored;
- intro never replays after a full reload and city re-entry (sampled for 1.5 s);
- landed avatar shows its name button in view;
- name button opens the record view with ID card, birth certificate (all 7 rows), focus inside, background inert, and starts the follow camera; camera closes to under 11 m;
- frame cost during intro and follow;
- avatar keeps moving while followed; Escape closes the record first and keeps follow; Leave returns to free city view (camera over 14 m away, Leave hidden, phase city); avatar still moves after leaving; re-entering follow and pressing Escape leaves it;
- a finished task is stored for the avatar; the city record shows 5 labelled stat rows with sources and a last-task line; the open dashboard updates live when the next task finishes; stats stored per avatar; after reload the dashboard shows the same tasks, knowledge and morale;
- the birth certificate dialog from the creator has the side statistics panel (side by side on desktop, stacked on mobile) and fits the viewport;
- Escape during a new avatar's intro lands the avatar immediately, hides speech, stores intro-seen and never replays on reload; one click during a new avatar's intro also skips to the landed avatar;
- no mission, tier or hidden-check wording in page, storage or console; no page errors.

### Measured frame cost (final run, city render inside `WebGLRenderer.render` for the city canvas)

| Viewport | Scenario | Frames / window | FPS | Mean render | Max render |
| --- | --- | --- | --- | --- | --- |
| 1440x900 | intro active (spiral + particles) | 55 / 0.92 s | 60.0 | 3.295 ms | 4.2 ms |
| 1440x900 | follow camera active | 61 / 1.02 s | 59.8 | 3.984 ms | 5.0 ms |
| 390x844 | intro active | 54 / 0.91 s | 59.6 | 2.844 ms | 3.7 ms |
| 390x844 | follow camera active | 60 / 1.01 s | 59.4 | 2.230 ms | 2.9 ms |

Max is measured inside the 1 s window (previous windows ran 60.6 / 60.5 / 59.8 / 59.2 fps with mean 4.11 / 4.22 / 2.80 / 1.94 ms). For comparison, the same check on the base tree could not run because the avatar does not exist there.

### Before-tree evidence (base `70626e8`, new tests copied in)

```text
node tests/life.test.mjs   -> exit 1 (ERR_MODULE_NOT_FOUND: js/life.js)
node tests/static.test.mjs -> exit 1 (AssertionError: index.html still loads js/city-life.js)
python tests/browser_check.py --root <70626e8 copy> --only "avatar world"  -> exit 1, 2/8 checks passed
  FAIL both viewports: an avatar without a linked harness stays out of the city (no CityLife state)
  FAIL both viewports: linked avatar spawns inside a residential house and the camera cuts in (state null)
  FAIL both viewports: avatar world checks complete (no #avatar-name-btn / #avatar-speech elements)
```

### Deliberate break (copy of the worktree)

```text
js/city-life.js applySync: "if (!state.introSeen) requestIntro();" -> "if (true) requestIntro();"
python tests/browser_check.py --root <break copy> --only "avatar world"  -> exit 1
  FAIL desktop: the intro never replays for the same avatar on later loads :: replays ['pending', ...]
  FAIL mobile:  the intro never replays for the same avatar on later loads :: replays ['pending', ...]
  FAIL both: a skipped intro is also never replayed on later loads (same cause: reload restarts the intro)
  (later follow and stats checks also fail on both viewports because the replaying intro takes over the camera)
```

## Screenshots (kept in `docs/tasks/sandbox-1b-4/screenshots/`, reviewed)

- `desktop-20-intro.jpg`, `mobile-20-intro.jpg`: intro sweep at the home house with smoke puffs, confetti and the avatar mid-jump.
- `desktop-20b-after-intro.jpg`, `mobile-20b-after-intro.jpg`: landed avatar with its name button right after the intro.
- `desktop-21-record-follow.jpg`, `mobile-21-record-follow.jpg`: name button record view with ID card, birth certificate and live statistics, follow camera active, Leave button at the bottom.
- `desktop-22-follow-camera.jpg`, `mobile-22-follow-camera.jpg`: record closed, follow camera on the walking avatar with the name button over it and the Leave button.
- `desktop-23-record-stats.jpg`: record view after the first task; Tasks completed 1, Knowledge 1, Morale 2 / 100, Progress 2, Paths tried 1, last task "Tends the vegetable beds at home".
- `desktop-24-certificate-stats.jpg`, `mobile-24-certificate-stats.jpg`: birth certificate dialog from the creator with the live statistics side panel (side by side on desktop, stacked on mobile).

## Not run

- No real phone, Safari or Firefox run; headless Chromium only.
- No real screen-reader pass; the speech bubble has `role="status" aria-live="polite"` and the name button is a plain button with an aria-label, checked in the DOM only.
- No real-world frame-rate measurement on low-end hardware; numbers come from this machine's GPU in headless Chromium.
- No push to `main` and no deploy (not asked).
- City figure hair style and glasses are not rebuilt in the city model (palette colors only); not visually checked beyond the screenshots above.

## Residual risks

- The avatar's home is the front yard of a residential house, not inside an enterable building (see Decisions). If Max wants the cut to go inside the 1B-1 interior room first, that is a new step before the yard landing.
- City avatar figure shows the avatar's colours but not its hair style or glasses; hair and glasses show in the creator preview, ID card and certificate. If Max wants a full per-design city model, `js/city-life.js` needs its own small blocky builder.
- The avatar walks simple road routes; it does not avoid other props or trees (the name button can pin to the screen edge while it is out of frame).
- After the intro the camera stays at the close home view until the user orbits or clicks the name button; the avatar starts walking right away (the name button stays reachable at the screen edge if it walks off frame).
- Stats only advance while the city page is open and the avatar is in city/focus/follow phases; no offline progression.
- The "Last task" time is shown in UTC (`HH:MM UTC`).
- Headless frame numbers depend on the GPU flags in the test; on a machine without hardware GL the check falls back to software rendering and may be slow.
- `#avatar-name-btn` pins to the screen edge when the avatar is off camera; it is intentionally always shown in city, focus and follow phases.

## Next action with gate

One next step: get Max to open the city with a linked avatar and watch the intro, then press the name button and walk with the follow camera, and confirm (a) the intro reveals the avatar the way he wants and (b) the record view with ID card, birth certificate and live statistics is the right thing behind the name button. Gate: his yes on both, plus a quick look on a phone if he wants the mobile record layout confirmed. Only after that should this branch merge to `main` (not done here).
