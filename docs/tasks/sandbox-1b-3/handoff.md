# Handoff - sandbox-1b-3 world roles

## Outcome and state

- **Fix pass:** a follow-up commit on this branch (`80a1d1e`) fixes H1 (follow exit), M1 (intro replay on reload), the three audit lows, and adds checks for each. The full browser check then passed 263/263 in one run. See the last section.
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

## Fix pass on top of `43f5f31`

- **State:** complete. One new commit on `build/sandbox-1b-3`; full browser check green in one run (263/263).
- **Code and test commit:** `80a1d1e452f6ec0736b43fe87edb432e7de4a592` - "Fix pass on the 1B-4 audit items: follow exit, intro replay, overlays".
- **Handoff commit:** this section is added in the next commit on the same branch.
- **Untouched:** `main` stays at `8dfc8d0`; `build/sandbox-1b-4` stays at `748ae06`; nothing was deployed or merged. Screenshots are unchanged. The city, houses, buildings, interiors, residents, officers, laws and CSS were not edited.

### What changed

| Item | Change |
| --- | --- |
| H1 follow exit | `leaveFollow()` in `js/city-life.js`: the saved camera position, target and `lookAt` stay inside `if (restore)`, but `ctx.controls.enabled = true` and `ctx.setPhase(savedPhase === 'focused' ? 'focused' : 'city')` now always run. The failing path is: follow on, pick the local-only avatar in the creator, `syncWorld` -> `CityLife.sync` -> `removeAvatar` -> `cancelCamera` -> `leaveFollow({restore:false})`. |
| M1 intro replay | `startIntro()` sets `state.introSeen = true` and dispatches `citylife:introstart` before the spiral starts. `js/avatar-ui.js` has one listener `markSeenFromEvent` that stores intro-seen for `citylife:introstart` and keeps `citylife:introdone`. A reload during the intro no longer replays it. |
| Low (a) name button behind camera | `projectToScreen` now sets `projected.behind = v.z > 1`; `updateOverlays` hides the name button when `p.behind`. Edge pinning for an avatar off to a side is kept. |
| Low (b) per-frame work | `enterFollow` preallocates `follow.desired` and `follow.lookAt`, so `updateFollow` allocates nothing. One module-level `screenVec` (created in `attach()`, because `three` is not available at module load) is reused by `projectToScreen` and `roleScreen`. The name button is written through `setNameBtn` only when hidden, text or transform changes. The Leave button is toggled in `enterFollow`, `leaveFollow` and `hideOverlays`, not every frame. |
| Low (c) activity counter | `removeAvatar()` sets `activityCount = 0`. |
| Test-only hooks | `getState()` adds `controlsEnabled` and `avatarScreen` (`x, y, visible, behind`). The flow step-5 save wait, on timeout only, reports the avatar error text, name value, panel state, stored avatars and last page errors; the group runner prints the traceback. |
| New tests | `tests/browser_check.py` avatar world group: 4 new checks per viewport (35 per viewport, 70 for the group): activity counter reset, intro cut by a reload, name button behind the camera, removing the followed avatar. `tests/static.test.mjs`: 7 new assertions for the same items (always-on control restore, intro seen at start, counter reset, `behind` hide, allocation-free follow, no per-frame Leave write, name button cache). Flow check count is unchanged. |

Changed paths: `js/city-life.js`, `js/avatar-ui.js`, `tests/browser_check.py`, `tests/static.test.mjs`, `docs/tasks/sandbox-1b-3/handoff.md`.

### Commands and results (on `build/sandbox-1b-3`, code commit `80a1d1e`, working tree with `43f5f31` handoff restored)

```text
npm test                                             -> exit 0
  all registry / deep model / audit regression tests pass; worker C 5395 checks, 0 xfail
  all avatar / records / aging / interest / life / roles checks pass; all static checks pass

python tests/browser_check.py --shots C:/Users/imgay/Projects/agent-server/merge-sandbox-1a/docs/tasks/sandbox-1b-3/screenshots
  -> 263/263 checks passed, exit 0, no FAIL lines.
     desktop 132, mobile 131: flow 41 each, avatar world 35 each, world roles 19 each, other groups unchanged.
     All 8 new checks pass on both viewports.
```

### Base-tree proof (copy of `43f5f31` at `%TEMP%/1b3-repro` from `git archive`, new tests copied in, old JS kept)

```text
node tests/static.test.mjs                           -> exit 1
  AssertionError [ERR_ASSERTION]: leaveFollow always turns the city controls and phase back on

python tests/browser_check.py --root <copy> --only "avatar world"  -> exit 1, 62/70 checks passed
  FAIL desktop: the activity counter resets for each avatar        (mira 2, nia activities 2)
  FAIL mobile:  the activity counter resets for each avatar        (mira 2, nia activities 2)
  FAIL desktop: an intro cut by a reload never plays again         (stored null, intro replays after reload)
  FAIL mobile:  an intro cut by a reload never plays again         (stored null, intro replays after reload)
  FAIL desktop: the name button hides when the avatar is behind the camera   (no avatarScreen in old getState, button shown on all 10 plots)
  FAIL mobile:  the name button hides when the avatar is behind the camera
  FAIL desktop: removing the followed avatar brings the city controls and Escape back
  FAIL mobile:  removing the followed avatar brings the city controls and Escape back
  The other 31 avatar world checks per viewport still pass (62 total).
```

### Item 4: the mobile `flow` timeout

- **What failed.** The earlier full run (228/229) showed `FAIL mobile: flow checks complete :: Timeout 15000ms waiting for #avatar-modal to be hidden` after 14 flow checks passed. In `run_flow_checks` the only wait with that selector and message is step 5: connect the demo google provider to "Marina", then click `#avatar-save-btn` and wait for the creator modal to hide (the next check is "Save after connect->avatar returns focus to the combined button").
- **What I tried.** Mobile `flow` alone: 41/41, eight times in a row, on the worktree copy. Desktop+mobile flow inside the earlier full run and two later full runs: green. I could not reproduce the timeout.
- **Cause.** Not found. I could not show it is unrelated to 1B-3 or to the fix pass; the evidence is only that it sits in the existing flow group before any city code acts, fails on an existing check, and did not repeat in 8 isolated mobile runs, the earlier isolated flow run, or the two green full runs after it (263/263 each). The save path is synchronous, so a timeout means `saveFromCreator` returned before closing (validation or storage error shown in `#avatar-error`) or threw in `renderTopbar`. I did not find a code path that does either in the sky phase.
- **Test change.** The step-5 wait now reports the avatar error text, name value, panel state, stored avatars and the last page errors if it times out, and the group runner prints the traceback, so a repeat names the cause in the log.
- **Result.** The full run on the final tree passed 263/263 in one run.

### Not verified

- Headless Chromium only (desktop 1440x900, mobile 390x844); no real phone or other browser.
- H1: the check shows `controlsEnabled` true, phase `city`, and the timeline opening and closing with Escape after the followed avatar is removed. I did not drag or zoom with a real pointer after the removal; that part rests on the controls flag.
- M1: the reload is proven during the spiral. The speech stage uses the same stored flag set at intro start, so it is covered by the same rule but was not reloaded in the test.
- Low (b) is checked by static assertions (no `new three.Vector3` in `updateFollow` or `projectToScreen`, no Leave write in `updateOverlays`, name button cache) and by the existing follow checks; frame cost was not re-measured in this pass.
- Behind-camera: the check focuses built residential plots in order (A1, B4, S1, C2, S2, B2, A2, B6, R1, M1) until `avatarScreen.behind` is true, then asserts the button is hidden. In the city view the avatar is never behind the camera (orbit target is the city centre), so only the focused view reaches it.
- One repeat `avatar world` run during this pass flaked on the existing `intro camera sweeps around the avatar` check (angleBuckets=5, needs 6) under load; it passed in both final full runs.
- Screenshots were not retaken; the 8 kept images are from `43f5f31`.

### Needs from Max

- The same review as before on residents, officers and the Council sheet, then the merge decision for `build/sandbox-1b-3`.
- A quick manual look at the fixed paths: follow camera -> open creator -> pick the saved local-only avatar -> drag/zoom the city and press Escape; reload the page during an intro; focus a far house so the avatar is behind the camera and confirm the name button is gone.
- Say if he accepts the `flow` timeout as an unexplained timing flake with the new diagnostics, or wants it investigated further before merge.
