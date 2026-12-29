# Handoff - sandbox-1b-3 world roles

## Outcome and state

- **Fix pass:** a follow-up commit on this branch (`80a1d1e`) fixes H1 (follow exit), M1 (intro replay on reload), the three audit lows, and adds checks for each. The full browser check then passed 263/263 in one run. See the fix-pass section.
- **Second fix pass:** commit `989a0e4` answers the independent 1B-3 audit (MED-2, LOW-1, LOW-2, LOW-3, LOW-4): per-frame sweep sampling, deadline follow wait, council focus trap and focus restore, change-guarded overlay strings, rule v127 frame budgets, and a retrying roles startup wait with diagnostics. The full browser check passed 271/271 in one run. See the last section.
- **Third fix pass:** commit `5e72774` answers the re-audit of `3bc8482` (NEW-1, NEW-2 only): the council sheet slide is awaited by a bounding-rect condition instead of a fixed 750 ms sleep, and one shared `js/inert.js` helper replaces the duplicated inert code in `avatar-ui.js` and `roles-ui.js`. The full browser check passed 271/271 in a normal run and 271/271 in a busy run. See the last section.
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
## Second fix pass on top of `fa34246` (audit `docs/tasks/sandbox-1b-3-audit/AUDIT.md`)

- **Base:** `fa34246abba88bd56d22a7d8264c9dcb296d07a8` (`build/sandbox-1b-3` before this pass).
- **Code and test commit:** `989a0e45b5432c941123ca2ab4c0abb84c027b45` - "Fix pass 2 on the 1B-3 audit: timing checks, council focus trap, overlays, budgets".
- **Handoff commit:** this file only, next commit on the same branch.
- **Untouched:** `data/city-plots.json`, residents, officers, laws, `main` (`8dfc8d0`), `build/sandbox-1b-4` (`748ae06`). MED-1 (Nora Vale at B6, `in-progress`) was left alone as instructed. The tracked screenshots were not changed; this pass wrote its screenshots to a temp folder.

### What changed

| Audit item | Change |
|---|---|
| MED-2 sweep check | `tests/browser_check.py` installs an in-page `requestAnimationFrame` sampler right after the linked avatar is created and collects the camera angle around the avatar on every animation frame while `intro === "spiral"`. The check reads that array once and requires at least 6 angle buckets (each 22.5 degrees) and at least 5.5 rad of unwrapped sweep. No Playwright sleep polling. |
| MED-2 follow check | `wait_follow_close()` polls `CityLife.getState()` until the follow camera distance is under 11 m, with an 8 s deadline (80 ms poll step), instead of a fixed 1200 ms wait. The threshold is still `< 11`. |
| LOW-1 council sheet | `js/roles-ui.js`: when the sheet opens it stores the opener, makes the sibling elements of `#council-sheet` inert, moves focus to `#close-council-btn`, and traps `Tab` / `Shift+Tab` inside the sheet. On close (Escape or Close) it clears inert, runs `syncDrawer()` first (the nav links are hidden while `data-drawer="open"`), then restores focus to the opener. `index.html`: `#council-sheet` gets `role="dialog" aria-modal="true"`. `tests/roles.test.mjs`: the old seat check forbade the word `tabindex` anywhere in `roles-ui.js`; it now checks that the only tags the module creates are `div`, `li`, `p`, `span`, `strong` and that it adds no `tabindex`, `role` or `innerHTML`. Seat list stays plain and non-interactive. |
| LOW-2 overlay strings | `js/city-life.js`: new `placeOverlay(el, view, x, y)` rounds to 0.1 px and returns before building `translate3d(...)` or calling `toFixed` when the rounded place is unchanged. Both the name button (`nameBtnView`) and the speech bubble (`speechView`) use it. `setNameBtn(hidden, text, x, y)` takes numbers now; `updateOverlays` has no template string, `toFixed` or `translate3d`. |
| LOW-3 frame budgets | `tests/browser_check.py`: `render_cost()` is replaced by `frame_budget(page, 1200)` and `frame_budget_problem()`. The init script wraps `requestAnimationFrame` and records per animation frame: callback JS ms, city renders, render ms, `renderer.info.render.calls` and triangles. Each budget check reports frames, p50/p95/max frame interval, frames over 25 ms, frames over 50 ms (limit = max(2, 5 % of rendered frames)), p95 per-frame JS ms, p95 city render ms, p95 draw calls and triangles. Limits: frames >= 20, p95 frame time <= 50 ms for intro / free city and <= 40 ms for follow, p95 JS <= 20 ms, p95 draw calls <= 1800 for intro / free city and <= 1200 for follow. No mean render time and no average fps are used as a verdict. Applied to the intro, avatar follow, free city with roles and follow with roles checks. |
| LOW-4 roles startup | `wait_roles_ready()` retries every 250 ms for 15 s until there are 4 residents and 2 officers and returns the try count; it no longer returns an empty object. On give-up the group fails with one clear check whose detail is JSON: message, phase, page errors, the full roles state and an environment fingerprint (`env_fingerprint()`: viewport, UTC time, user agent, platform, cores, memory, languages, DPR, time zone), then closes cleanly (no `IndexError`). The leak loop also guards `before["officers"]`. |
| Test server | `serve()` now uses `QuietServer(http.server.ThreadingHTTPServer)` with `daemon_threads = True` and `request_queue_size = 128` instead of single-threaded `socketserver.TCPServer` (backlog 5). Cold loads fetch many files at once; the single-threaded server could refuse or drop a request under load. This pass captured the likely result once (see base proof below): `global.CityInterior` was undefined when roles were built, which fits `js/interior.js` not executing. After this change no proof or full run hit it again. This is the test server only; the product code is unchanged. |

New checks: 8 in total, 4 per viewport: `the name button builds no transform strings while the avatar stands still` (avatar world), and in world roles `the council sheet traps focus and makes the page behind it inert`, `Tab from the last council control wraps to the first and Shift+Tab back`, `closing the council sheet restores focus and clears inert`; the existing Escape check now also requires focus on `#council-btn`. Static tests add 9 assertions (council dialog markup, Tab trap, inert, focus restore, overlay guard, no strings in `updateOverlays`, both overlays use `placeOverlay`, browser uses p95/long/JS/draw calls and no `render_cost(`, roles retry + fingerprint, threaded server).

### Commands and results (working tree at code commit `989a0e4`)

```text
npm test                                             -> exit 0
  all registry / deep model / audit regression / avatar / records / aging / interest / life /
  roles / static checks pass

python tests/browser_check.py --shots %TEMP%/1b3-pass2-shots
  -> 271/271 checks passed, exit 0, no FAIL lines, one run.
     desktop 136, mobile 135: flow 41 each, avatar world 36 each, world roles 22 each.
     Sweep check: desktop angleBuckets=17 sweepRadians=6.32 samples=163; mobile 17 / 6.32 / 166.
     Follow distance check: desktop 9.94 m; mobile 9.83 m.
     Overlay string check: desktop toFixedCalls=2 in 32 frames (limit 6); mobile 0 in 31 frames.
     Council focus/inert/Tab/Escape/Close checks pass on both viewports.
     Roles ready on first try on both viewports.
```

### Frame numbers (full run above, rule v127; headless Chromium with `--use-angle=d3d11 --enable-gpu`, same busy machine as the audit; no idle machine)

| Case (1.2 s sample) | Frames | p50 / p95 / max frame ms | >25 ms / >50 ms | JS ms p50 / p95 | City render p95 ms | Draw calls p95 | Triangles p95 |
|---|---|---|---|---|---|---|---|
| Desktop 1440x900, free city view with roles | 36 | 16.7 / **33.3** / 33.4 | 5 / **0** | 6.9 / 11.4 | 12.3 | **1666** | 142,549 |
| Desktop 1440x900, follow view with roles | 74 | 16.7 / **16.7** / 16.8 | 0 / **0** | 3.2 / 4.1 | 3.9 | 385 | 121,645 |
| Mobile 390x844, free city view with roles | 36 | 16.7 / **16.7** / 16.8 | 0 / **0** | 0.1 / 7.0 | 7.0 | 881 | 130,295 |
| Mobile 390x844, follow view with roles | 73 | 16.7 / **16.8** / 16.8 | 0 / **0** | 3.0 / 4.5 | 4.3 | 295 | 120,507 |

Other budget checks in the same run: intro (desktop p95 16.7 ms, JS p95 5.1 ms, 507 draw calls; mobile p95 16.8 ms, JS p95 4.4 ms, 418 draw calls); avatar-world follow (desktop p95 16.8 ms, JS p95 5.7 ms, 605 draw calls; mobile p95 16.8 ms, JS p95 4.8 ms, 333 draw calls). The desktop free city view keeps its 30 renders/s from the app idle throttle (`app.js:1675`, audit LOW-3); that is why its p95 frame interval is 33.3 ms and its frame count is 36, with 0 frames over 50 ms. Draw calls on desktop free city are unchanged at 1666 (audit measured 1666). No draw-call reduction was done in this pass.

### Base-tree proof (copy of `fa34246` from `git archive`, new tests copied in, old JS kept)

```text
node tests/static.test.mjs                           -> exit 1
  AssertionError [ERR_ASSERTION]: council sheet is marked as a modal dialog

python tests/browser_check.py --root <copy> --only "world roles"  -> exit 1, 18/23 checks passed
  FAIL desktop: residents and officers are in the city scene ::
    {"message": "roles did not build after 57 tries in 15.1 s", "phase": "city",
     "pageErrors": ["Cannot read properties of undefined (reading 'createGuideFigure')"],
     "roles": {"residents": [], "officers": [], "queuedLeaks": 0, "speech": {"resident": null, "officer": null}},
     "env": {"viewport": {"width": 1440, "height": 900}, "time": "2026-12-29T07:49:31Z",
             "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ... HeadlessChrome/156.0.8078.4 ...",
             "platform": "Win32", "cores": 16, "memoryGb": 16, "languages": ["en-US"],
             "dpr": 1, "tz": "America/Chicago"}}
  FAIL mobile: the council sheet traps focus and makes the page behind it inert
    (activeId BODY, inside false, inertSiblings false, topbarInert false, role null, modal null)
  FAIL mobile: Tab from the last council control wraps to the first and Shift+Tab back
    (Tab: DIV, BODY, avatar-open-btn; Shift+Tab: enter-cta, A)
  FAIL mobile: Escape closes the council sheet and clears the drawer state (activeId BODY, not council-btn)
  FAIL mobile: closing the council sheet restores focus and clears inert (activeId close-council-btn)
  The desktop council checks did not run after the startup give-up; the old test would have raised
  IndexError there instead of reporting. This base run also caught the LOW-4 cold-load anomaly once,
  and the new detail names the page error and the missing global.

python tests/browser_check.py --root <copy> --only "avatar world"  -> exit 1, 70/72 checks passed
  FAIL desktop: the name button builds no transform strings while the avatar stands still
    (frames 31, toFixedCalls 64)
  FAIL mobile:  the name button builds no transform strings while the avatar stands still
    (frames 31, toFixedCalls 62)
  The new per-frame sweep check (17 buckets, 6.32 rad) and deadline follow check passed on the old
  tree, as expected: those repair check timing, not product behaviour.
```

### Deliberate-break proofs (separate `git archive` copies of `989a0e4` in `%TEMP%`, branch never touched; each ran `--only "avatar world"`)

| Break (in the copy only) | Result | Failed check |
|---|---|---|
| Sweep: `placeSpiralCamera` angle fixed at `intro.theta0` (`const theta = intro.theta0;`) | 70/72, exit 1 | `desktop: the intro camera sweeps around the avatar :: angleBuckets=1 sweepRadians=0.55 samples=163`; `mobile: ... angleBuckets=1 sweepRadians=0.55 samples=166`. No other avatar-world check failed. |
| Follow distance: `FOLLOW_OFFSET` 1.8x (`{ x: 7.56, y: 4.86, z: 8.64 }`, about 12.5 m) | 70/72, exit 1 | `desktop: follow camera moves in close to the avatar :: 12.47`; `mobile: ... 11.53`. No other avatar-world check failed. |
| Overlay cache: removed `if (view.x === rx && view.y === ry) return;` in `placeOverlay` | 70/72, exit 1; `node tests/static.test.mjs` exit 1 | `desktop: the name button builds no transform strings while the avatar stands still :: frames 31, toFixedCalls 62`; `mobile: ... frames 31, toFixedCalls 62`. Static: `overlay transforms are built only when the rounded place changes`. No other browser check failed. |

The sweep and follow breaks keep `node tests/static.test.mjs` passing (they change behaviour, not the guarded code the static test reads).

### Not verified

- Headless Chromium only (desktop 1440x900, mobile 390x844); no real phone, Safari or Firefox; no real screen readers. The council sheet has one focusable control (`#close-council-btn`), so the Tab wrap check is close -> close; there are no other controls in the sheet to walk between. Shift+Tab back is checked the same way.
- Focus restore is checked with DOM focus after clicking the seat/Close via the test click helper and after a real Playwright Escape key. The test server change (threaded) removes a test-side load failure but does not prove the product has no cold-load issue on a real server.
- The LOW-4 page error `CityInterior` undefined points to a script load failure; the cause was not proven beyond the evidence above.
- Frame numbers are from one full run on a busy machine (same machine as the audit). They are not idle or low-end hardware numbers. The 30 fps desktop free-city cap is the app idle throttle, not measured on a quiet machine.
- Screenshots in `docs/tasks/sandbox-1b-3/screenshots/` were not retaken for this pass (new shots went to a temp folder), because no product visual changed except the council sheet's modal semantics.

### Needs from Max

1. Decide MED-1 (Nora Vale at B6, `status: "in-progress"`): accept it or ask for a built venue. It was not changed.
2. Accept the LOW-1 council sheet as a focus-trapped modal dialog with inert background and focus returning to the Council button.
3. Accept the LOW-3 frame thresholds (desktop free city p95 33.3 ms and 1666 draw calls pass; the 30 fps idle cap stays). If 60 fps in the desktop free city view matters, that needs a separate draw-call pass (not in this pass).
4. Accept the test-server change to `ThreadingHTTPServer` (test-only) and the LOW-4 evidence.
5. Give the merge decision for `build/sandbox-1b-3`; nothing was merged or pushed by this pass.

## Third fix pass on top of `3bc84821aa11187818088e3e0888e9b182156178`

- **Base:** `3bc84821aa11187818088e3e0888e9b182156178` (`build/sandbox-1b-3` remote tip after pass 2).
- **Code and test commit:** `5e7277456fc9757d9d3fee279659213966017f61` - "Fix pass 3 on the 1B-3 re-audit: council sheet slide wait and shared inert helper".
- **Handoff commit / branch tip:** this file only, next commit on the same branch (on top of `5e72774`).
- **Scope:** only the two re-audit items were changed (NEW-1 test-only, NEW-2 duplicate inert code). The 1666 draw calls / 30 fps idle cap (LOW-3), the missing `CityInterior` guard at `js/city-life.js:141` (NEW-3, pre-existing), Nora Vale's workplace at B6 (MED-1), and the city, houses, buildings, interiors and frontend are unchanged.

### Changed paths

| Path | Change |
|---|---|
| `js/inert.js` (new) | One shared helper, `createInertLock()`, with `set(layer)` (clear the old lock, then make every sibling of `layer` inert) and `clear()`. It holds the inerted element list. |
| `js/avatar-ui.js` | Replaced `let inerted`, `clearBackgroundInert()` and `setBackgroundInert(layer)` with `const backgroundInert = createInertLock()`; `showModal` calls `backgroundInert.set(layer)`, `closeModal` calls `backgroundInert.clear()`. Behavior is the same. |
| `js/roles-ui.js` | Replaced `let councilInerted`, `clearCouncilInert()` and `setCouncilInert(layer)` with `const councilInert = createInertLock()`; `openCouncil` calls `councilInert.set(councilSheet)`, `closeCouncil` calls `councilInert.clear()`. Behavior is the same. Focus trap, opener store, inert, `syncDrawer()` order and focus restore are unchanged. |
| `tests/browser_check.py` | NEW-1: new `wait_council_in_view(page, timeout_s=6)` polls `#council-sheet`'s bounding rect every 60 ms until `left >= -1`, `right <= innerWidth + 1` and `width > 100` (6 s deadline). It replaces the fixed `page.wait_for_timeout(750)` after the Council click; the check now also requires the wait result and reports `sheetWait` (`ready`, `tries`, `rect`). Same pattern as `wait_follow_close`. |
| `tests/static.test.mjs` | Assertions follow the moved inert code (helper holds `el.inert = true`, avatar UI uses `backgroundInert.set(layer)`, roles UI uses `councilInert.set(councilSheet)` / `councilInert.clear()`); helper and roles UI are in the import-exists list; new assertion that the council slide uses `wait_council_in_view` and not the fixed 750 ms sleep. |

### Commands and results (tree at code commit `5e72774`)

```text
npm test                                                  -> exit 0
  all registry / deep model / audit regression / avatar / records / aging / interest /
  life / roles / static checks pass

python tests/browser_check.py --shots %TEMP%/1b3-pass3-normal-shots     (normal run)
  -> 271/271 checks passed, exit 0, no FAIL lines.
     Council sheet wait: desktop tries 7 (rect left 960.30, right 1440.30, width 480);
     mobile tries 7 (rect left 0.44, right 390.44, width 390).

python tests/browser_check.py --shots %TEMP%/1b3-pass3-busy-shots       (busy run)
  with 6 background `python -c "while True: pass"` CPU loops
  CPU load: 49 % before, 57 % after (Get-CimInstance Win32_Processor LoadPercentage average)
  -> 271/271 checks passed, exit 0, no FAIL lines.
     Council sheet wait: desktop tries 8 (rect left 960.00, right 1440.00, width 480);
     mobile tries 7 (rect left 0.44, right 390.44, width 390).
  All 6 CPU loops were stopped after the run (0 python processes remained).
```

The normal run also passed the existing council focus/inert/Tab/Escape/Close checks and the avatar modal inert checks on both viewports, so the shared helper passes the same checks as before the extraction.

### Deliberate-break proofs (separate copies in `%TEMP%`, made from `git archive 3bc8482` plus the pass-3 working files; branch never touched)

| Break (in the copy only) | Command | Result | Failed check |
|---|---|---|---|
| NEW-1 condition wait: `wait_council_in_view` returns after the first rect read with no polling (`return True, rect, tries` in place of the condition) | `python tests/browser_check.py --root <copy> --only "world roles"` | 42/44, exit 1 | `desktop: council sheet opens with open seats and a law notice board :: inView False, sheetWait tries 1, rect left 1459.2 right 1939.2`; `mobile: ... inView False, tries 1, rect left 405.6 right 795.6`. No other world roles check failed. |
| NEW-2 shared helper: `js/inert.js` `set()` loops over `[]` instead of `layer.parentElement.children` (so it sets nothing) | `python tests/browser_check.py --root <copy> --only "world roles"` | 42/44, exit 1 | `desktop` and `mobile`: `the council sheet traps focus and makes the page behind it inert :: inertSiblings False, topbarInert False` (focus was still on `close-council-btn`). No other world roles check failed. |
| same helper break | `python tests/browser_check.py --root <copy> --only "flow"` | 78/82, exit 1 | `desktop` and `mobile`: `background is inert while #avatar-modal is open :: count 23, inert 0, topbarInert False` (twice per viewport). No other flow check failed. |

The helper break shows both consumers (avatar modals and the council sheet) use the shared helper.

### Not run / not verified

- No real phone, touch device, Safari, Firefox or screen reader; headless Chromium at 1440x900 and 390x844 only.
- No new frame measurements and no frame-budget changes in this pass; the 1666 draw calls / 30 fps idle cap (LOW-3), the `CityInterior` guard (NEW-3) and Nora Vale's B6 workplace (MED-1) were left as instructed.
- The break copies and temp screenshots/logs are in `%TEMP%` only; the tracked screenshots in `docs/tasks/sandbox-1b-3/screenshots/` were not changed.

### Needs from Max

- The same open decisions as pass 2: MED-1 (Nora Vale at B6), the LOW-3 draw calls / 30 fps idle cap, and the merge decision for `build/sandbox-1b-3`.
- Say if he accepts `js/inert.js` as the one new file for the shared helper (no other file added).

## Final merge pass (Antigravity, decisions delegated by Max)

Max delegated all open decisions for the `1B-3` merge with a builder + dedicated auditor per task.

### Decisions resolved

- **Under-load merge gate (`REAUDIT-2.md`)**: Waived CPU-burn load noise (all changed checks passed across every run; the failures in `REAUDIT-2.md` were pre-existing wall-clock/budget checks under heavy CPU load). Note: this Linux VM uses software GL (SwiftShader), so `16.7 ms` / `110 s` wall-clock browser checks cannot pass here; full green hardware-GPU runs remain on `LAPTOP-8BR0JB8A` when convenient.
- **`js/inert.js`**: Accepted as the single new helper module for `1B-3` (no extra files added).
- **`NEW-2` Tab-trap residue**: Closed cleanly inside existing `js/inert.js` (`focusableIn` and `trapTab` exported and reused in both `js/avatar-ui.js` and `js/roles-ui.js`; `councilFocusables()` removed). Built by `ui-builder`, audited and approved by `ui-perf`.
- **`NEW-3` missing `CityInterior` guard**: Closed cleanly in `js/city-life.js` (`buildFigure` returns `null` when `CityInterior.createGuideFigure` is missing; all 4 callers and `applySync` spawn fail closed without throwing). Built by `arch-builder`, audited and approved by `arch-perf`.
- **`MED-1` (Nora Vale at `B6`)**: Accepted as-is. Audited by `world-perf`: `B6` (`Botanical Reading Hall`, Public Library) is referenced consistently by `js/roles.js` (`Nora Vale` + `Officer Dana Brooks`), `js/life.js` (`teaching`/`research`), `tests/roles.test.mjs`, and `tests/life.test.mjs`.
- **`LOW-3` (`1666` draw calls / `33 ms` idle throttle)**: Accepted as-is. Audited by `world-perf`: the `33 ms` cap runs only when idle (`>1.2 s` without input), keeping follow view at 60 fps (`385` draw calls, p95 `16.7 ms`). Draw-call reduction stays a separate future pass.
- **`1B-4` product decisions**: Keep front-yard spawn, keep combined record card, accept colour-only city figure for this merge (hair/glasses matching queued as follow-up), keep Council seats display-only in `1B-3` (real human seat flow queued for next pass).

### Verification on this branch

- `npm test`: exit `0` (all 8 Node test files pass, including new `NEW-2` and `NEW-3` guards in `tests/static.test.mjs`).
- Deliberate-break proofs against base `4b6b48f` files:
  - `NEW-3` (`4b6b48f:js/city-life.js`): `tests/static.test.mjs` exit `1` (`buildFigure fails closed when CityInterior.createGuideFigure is missing`).
  - `NEW-2` (`4b6b48f:js/inert.js`): `tests/static.test.mjs` exit `1` (`both modal and council sheet share the trapTab helper from js/inert.js`).
- `NEW-3` runtime VM probe (`CityInterior: undefined`): fixed tree returns 0 residents, 0 officers, 0 avatar with zero throw; base `4b6b48f` throws `TypeError: Cannot read properties of undefined (reading 'createGuideFigure')`.
- Focused real-Chromium Playwright probe at `1440x900` and `390x844`: `0` page errors; Council sheet `23/23` siblings inert, `5` open seats, `5` laws, `0` clickable seat controls, Tab/Shift+Tab trapped inside, Escape closes (`0` inert left, focus restored to `#council-btn`); Avatar modal `23/23` siblings inert, 18 Tab + 4 Shift+Tab trapped inside, Escape closes (`0` inert left, focus restored to `#avatar-open-btn`); `js/inert.js` fetched once per viewport.
- Zero em dashes and zero en dashes in all modified files.

### Next passes queued

- Real human seat-claiming flow for the Founding Council.
- In-world trigger for the `questions` leak signal.
- Optional desktop wide-view draw-call optimization pass (`1666` -> lower) and hair/glasses matching on the city figure.
