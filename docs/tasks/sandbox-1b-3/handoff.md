# Handoff - sandbox-1b-3 world roles

## Outcome and state

- **State:** complete. Node tests pass and the full headless browser check passed 228/229 with one timeout in the existing `flow` group on mobile. That group passed 82/82 when run alone (see Commands). The `world roles` group passed 38/38 on both viewports. The code commit is on `build/sandbox-1b-3`; this handoff and the screenshots are the next commit on the same branch.
- **Outcome:** the city is not empty any more.
  - **Seed residents.** Four named residents live in existing built houses and work at existing buildings: Nora Vale (R1 to B6, Botanical Reading Hall library, librarian), Tomas Reed (A2 to M1, Glass Horizon shops, shop clerk), Ines Marlowe (C2 to B4, Atrium Commons Tower, office clerk) and Caleb Shore (S1 to B2, Curved Glass Pavilion cafe, cafe cook). Each walks the roads from home to work, works, and walks home in a loop. Clicking a resident shows a short greeting in their own name. All lines are ordinary in-world lines.
  - **Police.** Two officers, Officer Dana Brooks (route B4, B6, A1, B2) and Officer Ellis Park (route R1, A2, C2, S1), walk their beats in the city view. The city reports three leak signals: `locked-door` (a resident tries the staff door at B4 on a timer), `visitor` (the camera stays far outside the city for more than 2 s) and `questions` (API call, ready for an agent that asks about tests). The nearest free officer walks to the spot, says one plain public-safety line and the conversation ends. Lines never mention sandbox, mission, tiers or verifiers.
  - **Founding law-makers.** A new `Council` button in the city navigation opens a side sheet headed "City governance" (the only place the word appears in the product). It shows five founding seats, all marked Open and "Reserved for a human founder", and a notice board of five current city laws. Seats are plain list items with no button, input, link or click handler, and the rule `isHumanFounder` accepts only `{ kind: "human", founder: true }`, so a resident or an agent cannot take a seat in the UI or in the rule.
  - **Existing behaviour.** The avatar, its intro, the name button, the follow camera and the stats work as before. Residents and officers stay live in the free city view and in the follow camera. The city, houses, buildings, interiors and real-estate code were not changed.
- **Branch:** `build/sandbox-1b-3`, created from `build/sandbox-1b-4` at `748ae067ec5fd782f55fbfa75a534d464b0e1198`.
- **Base:** `748ae067ec5fd782f55fbfa75a534d464b0e1198`.
- **Code and test commit:** `d0f4ba5da1972b0848f1c02cea0d4d4508831446` - "World roles: seed residents, police patrol and founding council".
- **Handoff commit:** this file and the 8 screenshots are added in the next commit on the same branch.
- **Untouched:** `main` stays at `8dfc8d0`; `build/sandbox-1b-4` stays at `748ae06`; nothing was deployed. `js/buildings.js`, `js/city-props.js`, `js/interior.js`, `js/market-sim.js`, `js/registry.js`, `js/registry-ui.js`, `js/aging.js`, `js/life.js`, `js/avatar-ui.js`, `js/avatar-3d.js` and the README were not edited.

## Changed paths (code commit `d0f4ba5da1972b0848f1c02cea0d4d4508831446`)

| Path | Change |
| --- | --- |
| `js/roles.js` | New pure ES module: frozen `RESIDENTS` (4), `OFFICERS` (2), `LEAKS` (3 plain closing lines), `SERVICE_DOOR`, `COUNCIL_SEATS` (5), `LAWS` (5), timing constants, and helpers `roleLines`, `isHumanFounder`, `seatStatus`, `councilState`. No DOM or storage. |
| `js/roles-ui.js` | New ES module: sends role data, lines and timing to `CityLife.setRoles`; renders the council seats and law notice board from `councilState()`; opens and closes `#council-sheet`; closes the timeline and market sheets first; keeps the `viewport.dataset.drawer` state in sync; Escape closes it only when no onboarding layer is open. |
| `js/city-life.js` | Adds the role simulation: role figures (recolored `CityInterior.createGuideFigure`, shadows off, shared materials), shared `advancePath` used by avatar, residents and officers, resident daily loop, officer patrol and leak response, door leak timer, visitor leak detector, leak queue, click picking (exact raycast plus a small screen-space pick because figures are about 3 px wide in wide view), role speech bubbles, `roles` in `getState()`, exports `setRoles`, `reportLeak`, `handleCanvasClick`. `positionAbove` now keeps the whole bubble on screen on narrow viewports (this also applies to the existing avatar bubble). |
| `index.html` | Adds `#council-btn` after `#timeline-btn`; `#council-sheet` with `#close-council-btn`, `#council-seats`, `#council-laws` and the kicker "City governance"; `#resident-speech` and `#officer-speech` bubbles; loads `js/roles-ui.js` after `js/avatar-ui.js`. |
| `app.js` | Canvas `pointerup` asks `CityLife.handleCanvasClick(raycaster)` first; the viewport click guard also ignores clicks inside `#council-sheet`. |
| `styles.css` | `.council-sheet` shares the `.timeline-sheet` rules and mobile rule; `.role-speech` shares the `.avatar-speech` rules with an officer border override and a `[hidden]` rule; council seat and law styles; mobile topbar gap 14 px and search width 96 px so the fourth nav button fits. |
| `package.json` | `npm test` also runs `tests/roles.test.mjs`. |
| `tests/roles.test.mjs` | New Node tests for resident, officer, leak, seat and law data; the word scan on every line plus roles modules; human-only seat rule; no interactive seats in the UI source; no duplicate rule text. |
| `tests/static.test.mjs` | New 1B-3 block: role element ids exist, script order, app wiring, `governance` appears exactly once in `index.html` and never in the JS/CSS files, one `advancePath` helper, council styles and no pointer cursor on seats. |
| `tests/browser_check.py` | New `world roles` group (19 checks per viewport): roles in scene, a role on screen, resident loop reaches home/toWork/work/toHome, resident click greeting and auto-hide, bad leak reports refused, officer reaction to each leak kind with movement, line, DOM bubble and return to patrol, council sheet content, seat cannot be taken in UI or rule, Escape and Close, the word scan on all lines and bubbles, city and follow frame budgets with roles active, roles live in follow camera, existing follow flow still leaves cleanly, no page errors. Screenshots use a 30 s timeout. |
| `docs/tasks/sandbox-1b-3/screenshots/` | 8 JPEG screenshots (desktop and mobile) in the follow-up commit. |
| `docs/tasks/sandbox-1b-3/handoff.md` | This handoff. |

## Decisions

- **Simulation lives with the scene, data lives in pure modules.** `js/roles.js` holds all text and rules so Node tests can scan it; `js/city-life.js` owns the figures and movement because it already has the scene, figure builder, route builder and speech bubble code. No new renderer and no new dependency.
- **Leak signals.** `reportLeak(kind, x, z)` refuses a bad kind or a non-finite position and returns `false`. It sends the nearest free officer (`patrol` or `return`); if both are busy it queues up to 4 leaks. The `locked-door` leak fires from a timer 20 s after the city view starts, then every 50 s; the tugger is Tomas if he is home, else any resident at home. The `visitor` leak fires when the camera stays more than 165 m from the centre for more than 2 s and then has an 8 s cooldown. The `questions` leak has no in-world trigger yet; it is the hook for a later agent that asks about tests.
- **The city never calls the `questions` leak on its own.** That keeps the test path simple and avoids a leak that fires without a cause. If Max wants a visible cause in pass 1B-3, an agent question event can call `CityLife.reportLeak("questions", x, z)` later.
- **Resident click pick.** Figures are only a few pixels wide in the wide city view, so a click that misses the mesh by a few pixels still picks the nearest resident or officer on screen within `max(16, min(32, innerWidth * 0.014))` px. Exact mesh hits take priority.
- **Bubble edges.** `positionAbove` now clamps the bubble by its own half-width, so the longer resident and officer lines stay fully on screen on a 390 px viewport. The desktop bubble position is unchanged.
- **The word "governance"** is in the council sheet kicker in `index.html` only. `tests/static.test.mjs` and `tests/browser_check.py` use the word in test code to check it, which is expected.
- **Seats are read-only in this pass.** The council has no fill or claim action in the UI. The seat rule is code-only (`isHumanFounder`, `councilState`), ready for a later human sign-in step. This follows the brief: seats are reserved for humans and a resident or agent must not be able to take one.
- **Budget.** Each role reuses the guide figure builder with cast shadows off and shared cached materials. No extra draw code beyond the six figures.

## Commands and results (on `build/sandbox-1b-3`, code commit `d0f4ba5da1972b0848f1c02cea0d4d4508831446`)

```text
npm test                                             -> exit 0
  all registry tests pass / deep model tests pass / audit regression tests pass
  worker C tests pass: 5395 checks, 0 known bugs marked xfail
  all avatar tests pass / all records tests pass / all aging tests pass
  all interest tests pass / all life tests pass / all roles checks pass / all static checks pass

node tests/roles.test.mjs                            -> exit 0 ("all roles checks pass")
node tests/static.test.mjs                           -> exit 0 ("all static checks pass")
```

Browser check (venv `/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe`, headless Chromium with `--use-angle=d3d11 --enable-gpu`, external requests blocked, run from the repo root):

```text
python tests/browser_check.py --shots C:/Users/imgay/Projects/agent-server/merge-sandbox-1a/docs/tasks/sandbox-1b-3/screenshots
  -> 228/229 checks passed, exit 1.
     FAIL mobile: flow checks complete :: Timeout 15000ms waiting for #avatar-modal to be hidden
  The same run's "world roles" group: 38/38 passed (19 desktop + 19 mobile), including all 4 frame budget checks.

python tests/browser_check.py --only "world roles" --shots <same dir>   (run alone)
  -> 38/38 checks passed, exit 0.

python tests/browser_check.py --only flow            (rerun alone after the timeout above)
  -> 82/82 checks passed, exit 0.
```

The timeout is in the existing `flow` group (before the new code is active in the city) and did not repeat when the group ran alone. I did not find a link to the 1B-3 changes. It should be treated as a timing flake on this machine and watched on the next full run.

### Measured frame cost (final full run, city render inside `WebGLRenderer.render` for the city canvas; 4 residents and 2 officers active)

| Viewport | Scenario | Frames / window | FPS | Mean render | Max render |
| --- | --- | --- | --- | --- | --- |
| 1440x900 | free city view with roles | 30 / 1.01 s | 29.6 | 8.39 ms | 11.5 ms |
| 1440x900 | follow camera with roles | 54 / 0.91 s | 59.5 | 4.456 ms | 6.6 ms |
| 390x844 | free city view with roles | 31 / 1.02 s | 30.4 | 5.99 ms | 7.4 ms |
| 390x844 | follow camera with roles | 55 / 0.92 s | 60.0 | 2.462 ms | 3.3 ms |

All four stay under the 16.7 ms mean frame budget. The free city view rendered 30 frames in the 1 s window on desktop and 31 on mobile, with mean render times 8.39 ms and 5.99 ms. I did not isolate why the free city view shows about 30 fps while the follow camera shows about 60 fps in the same run. For reference from the same run, the 1B-4 avatar intro and follow measured 3.0 ms desktop intro, 3.3 ms desktop follow, 3.6 ms mobile intro, 3.6 ms mobile follow. The free city view with roles is the heaviest new case, at about 8.4 ms mean on desktop.

### Before-tree evidence (base `748ae06` copy, new tests copied in)

```text
node tests/roles.test.mjs   -> exit 1 (ERR_MODULE_NOT_FOUND: js/roles.js)
node tests/static.test.mjs  -> exit 1 (ERR_MODULE_NOT_FOUND: js/roles.js)
python tests/browser_check.py --root <748ae06 copy> --only "world roles"  -> exit 1, 0/4 checks passed
  FAIL both viewports: residents and officers are in the city scene :: None
  FAIL both viewports: world roles checks complete (no js/roles.js to import)
```

### Deliberate break (copy of the worktree)

```text
js/roles.js: Nora Vale greeting changes to
  "Morning! The reading room is open till six, and our little experiment is going well. The quiet corner by the window is the best seat."

node tests/roles.test.mjs  -> exit 1
  AssertionError: line scans clean: Nora Vale: ...our little experiment...

python tests/browser_check.py --root <break copy> --only "world roles"  -> exit 1, 36/38 checks passed
  FAIL desktop: every resident and officer line is free of sandbox, experiment, mission, tier and verifier wording
       badLines: Nora Vale "...our little experiment..."; badBubbles: same text
  FAIL mobile:  every resident and officer line is free of sandbox, experiment, mission, tier and verifier wording
       badLines / badBubbles: same text
```

Only the two word-scan checks failed; the other 36 checks (loop, click, leaks, council, budgets, follow) kept passing.

## Screenshots (kept in `docs/tasks/sandbox-1b-3/screenshots/`, all 8 reviewed)

- `desktop-31-resident-greeting.jpg`, `mobile-31-resident-greeting.jpg`: free city view, Nora Vale's greeting bubble on screen with her name and full line; fits the 390 px width.
- `desktop-32-officer-leak.jpg`, `mobile-32-officer-leak.jpg`: Officer Dana Brooks with the plain locked-door line after the leak signal; bubble fully on screen on mobile.
- `desktop-33-council.jpg`, `mobile-33-council.jpg`: "City governance" council sheet with five Open seats, duties, "Reserved for a human founder" and the law notice board; fits viewport on both sizes.
- `desktop-34-follow-roles.jpg`, `mobile-34-follow-roles.jpg`: follow camera on avatar Mira with a resident figure live in the scene, name button and Leave button.

## Not run

- No real phone, Safari or Firefox run; headless Chromium only.
- No real screen-reader pass. The role bubbles have `role="status" aria-live="polite"` and were checked in the DOM only.
- No real-world frame-rate measurement on low-end hardware; numbers come from this machine's GPU in headless Chromium.
- No full browser rerun after the one mobile `flow` timeout beyond the `flow`-only rerun (82/82) and the `world roles` runs (38/38).
- No agent-side trigger for the `questions` leak was wired; only `CityLife.reportLeak("questions", x, z)` exists and is tested.
- No push to `main` and no deploy (not asked).

## Residual risks

- The `mobile: flow checks complete` timeout in the full run is unexplained and did not repeat alone; watch the next full browser run for it.
- Resident and officer figures are small on screen in the wide city view; the click pick uses a proximity radius, so a click near two figures picks the closer one.
- The council seats are display-only in this pass. There is no human sign-in or seat-fill flow yet; only the rule (`isHumanFounder`) decides who could hold a seat.
- `locked-door` and `visitor` leaks fire from timers and camera distance; the `questions` leak has no automatic cause yet.
- The officer response is a plain line and a short walk; there is no animation for opening or checking the door.
- Free city view frame rate is about 30 fps in the check (30 to 31 frames per second-long window) while the follow camera is about 60 fps; the render time is under the 16.7 ms budget, but the cause of the lower city frame count was not isolated.
- Headless frame numbers depend on the GPU flags in the test; on a machine without hardware GL the check falls back to software rendering and may be slow.
- The word `governance` appears in test files as a check target as well as once in `index.html`; it is not in any JS or CSS file.

## Next action with gate

One next step: get Max to open the city on this branch and (a) watch residents walk to work and home and click one for a greeting, (b) move the camera far out and try the staff door at B4 to see an officer answer, and (c) open the Council sheet and confirm the seats and law notice board read the way he wants. Gate: his yes on all three, plus a quick phone look at the bubble and council sheet layout. Only after that should this branch merge to `main` (not done here).
