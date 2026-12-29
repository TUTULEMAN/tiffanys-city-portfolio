# Second focused re-audit of `build/sandbox-1b-3` at `4b6b48f`

- **Branch:** `build/sandbox-1b-3` = `4b6b48ff0b4bba5d807fb42ed7f97f75377fd2ab` ("Handoff: 1B-3 third fix pass on the re-audit").
- **New commits since the last re-audit (`3bc84821aa11187818088e3e0888e9b182156178`):**
  - `5e7277456fc9757d9d3fee279659213966017f61` — "Fix pass 3 on the 1B-3 re-audit: council sheet slide wait and shared inert helper" (code + tests)
  - `4b6b48ff0b4bba5d807fb42ed7f97f75377fd2ab` — handoff only
- **`origin/main`:** `8dfc8d0d09160483b8084c4e74d9c6b164d61d78` (unchanged).
- **Fresh clone:** `reaudit2-sandbox-1b-3/`; `git status --short` there shows only `?? docs/tasks/sandbox-1b-3-audit/`. The branch was not changed, merged or pushed.
- **Machine:** Windows 11, AMD Ryzen 7 PRO 6850U, 16 GB RAM, headless Chromium at 1440x900 and 390x844. The host was busy for the whole session (other user apps, CPU 28-90 %, free RAM 1.1-3.4 GB); no idle or low-end machine was available.

## Scope of the change: exactly the two items, nothing else

`git diff --stat 3bc8482..4b6b48f` = **6 files, +121 / -40**. No other commit or file is between the two tips.

| Path | Change | Part of |
|---|---|---|
| `js/inert.js` (new, 19 lines) | One helper, `createInertLock()`, with `set(layer)` and `clear()` | NEW-2 |
| `js/avatar-ui.js` (+4 / -17) | Uses the helper; removes its copied inert functions/variable | NEW-2 |
| `js/roles-ui.js` (+4 / -17) | Uses the helper; removes its copied inert functions/variable | NEW-2 |
| `tests/browser_check.py` (+22 / -3) | `wait_council_in_view()` replaces the fixed 750 ms sleep; check reports `sheetWait` | NEW-1 |
| `tests/static.test.mjs` (+10 / -3) | Guards moved inert code, the new import, and the condition wait | NEW-1 + NEW-2 |
| `docs/tasks/sandbox-1b-3/handoff.md` (+62) | Third-pass section only | docs |

**Product paths are unchanged.** `git diff --stat 3bc8482..4b6b48f -- data/ js/roles.js js/buildings.js js/interior.js js/city-life.js blueprints.js js/city-props.js js/market-sim.js app.js styles.css index.html vendor/` is **empty**. The city, houses, buildings, interiors, residents, officers, laws (`js/roles.js`, `data/`), CSS and page markup are byte-identical to `3bc8482`. The only shipped-code edits are the inert extraction in `js/avatar-ui.js` and `js/roles-ui.js` plus the new `js/inert.js`. **Nothing else slipped in.**

## NEW-1 — council slide wait: fixed and verified

**Code.** `tests/browser_check.py:1281-1296` adds `wait_council_in_view(page, timeout_s=6)`: it polls `#council-sheet`'s bounding rect every 60 ms until `left >= -1`, `right <= innerWidth + 1` and `width > 100`, and returns `(ready, rect, tries)`; the deadline is 6 s. Line 2030 replaces `page.wait_for_timeout(750)` with that call. The sheet check (lines 2037-2053) now requires `sheet_ready and council["inView"]` and includes `sheetWait: {ready, tries, rect}` in its detail. `tests/static.test.mjs:362-364` asserts that `wait_council_in_view` exists, is called with `page`, and that the old `click(...council-btn)` + `wait_for_timeout(750)` pattern is gone.

**My runs: the check passes on every run, including loaded ones.** It passed on both viewports in all five full runs and in the extra busy group run; no council check ever failed. `sheetWait` for the sheet-open check:

| Run | Desktop tries / rect | Mobile tries / rect |
|---|---|---|
| run1 normal (loaded host) | 7; left 960.90, right 1440.90, width 480 | 7; left 0.44, right 390.44, width 390 |
| run2 normal | 7; left 960.89, right 1440.89, width 480 | 7; left 0.24, right 390.24, width 390 |
| run3 busy, 8 loops, CPU 60→85 % | 5; left 960, right 1440, width 480 | 7; left 0.12, right 390.12, width 390 |
| run4 normal | 8; left 960.15, right 1440.15, width 480 | 7; left 0.44, right 390.44, width 390 |
| run5 busy, 6 loops, host 77→90 % mid-run | 10; left 960, right 1440, width 480 | 8; left 0.12, right 390.12, width 390 |

So the wait costs 0.3-0.6 s normally and about 0.6-1.1 s at worst, well under the 6 s deadline. The trailing 271/271 runs (run 2 and run 4) and the busy group run (`busy-world-roles-new.log`, tries 6/6) all report `ready: True`.

**Proof that the old fixed wait was real and fails when the slide is slower than 750 ms.** A fixed wall-clock sleep cannot be made to fail by the 60 ms wait itself, so I used two independent proofs:

1. **Prior re-audit, real 0.55 s slide under load:** `reaudit-sandbox-1b-3/docs/tasks/sandbox-1b-3-audit/logs/browser-full-run3-busy.log:1797` — the old check with 8 CPU-burn loops (CPU 66 %) failed: `desktop: council sheet opens with open seats and a law notice board :: ... 'inView': False`, 270/271, exit 1. That is the NEW-1 finding.
2. **Copy with the slide slowed to 1.6 s** (temp copy of `4b6b48f`; only `styles.css` changed in the copy: `.council-sheet` and `.council-sheet.is-open` transition 0.55 s → 1.6 s):
   - Old test (`3bc8482:tests/browser_check.py`, run from inside the copy) → **42/44, exit 1**; both viewports fail the same check with `inView: False` while `open`, `aria`, `drawer`, kicker, seats, laws, focusables and overflowX are all correct (`oldwait-750-owntest-slow-slide.log`).
   - New test on the same slowed copy → **44/44, exit 0**, `sheetWait` ready True with 18-19 tries desktop and 17 mobile (~1.0-1.1 s), because the wait polls until the rect is in view (`slow-oldwait-750.log`, `slow-newwait.log`).
   - For completeness, the old test on the normal 0.55 s copy at normal load passes 44/44 (`oldwait-750-owntest-plain.log`); the old check was a load-dependent race, not always broken.

Note: `--root` changes only the static server root, not which `tests/browser_check.py` runs. My first "old wait" attempt (`busy-break-oldwait-750.log`) therefore ran the clone's new test against the old-wait copy and is not a break proof; the proper runs above invoked the copy's own old test from inside the copy.

**Static guard:** passes (`npm test`, exit 0) and fails only if the wait is removed/changed (the assertion checks both the function and its call, and forbids the fixed sleep). **NEW-1 is closed.**

## NEW-2 — shared inert helper: behavior-preserving, verified

**`js/inert.js` (19 lines).** `createInertLock()` returns `{ set(layer), clear() }`. `set(layer)` clears the lock's recorded elements, then walks `layer.parentElement.children`, skips `layer` and elements already `inert`, sets `el.inert = true` and records them. `clear()` resets the recorded elements and the list. This is character-for-character the logic of the two removed blocks:

- `avatar-ui.js`: old `let inerted`, `clearBackgroundInert()`, `setBackgroundInert(layer)` → `const backgroundInert = createInertLock()`; `showModal()` calls `backgroundInert.set(layer)` at the same point (after `layer.hidden = false`), `closeModal()` calls `backgroundInert.clear()` at the same point (after `layer.hidden = true`, before focus restore).
- `roles-ui.js`: old `let councilInerted`, `clearCouncilInert()`, `setCouncilInert(layer)` → `const councilInert = createInertLock()`; `openCouncil()` calls `councilInert.set(councilSheet)` at the same point (after `aria-expanded`, before focusing Close), `closeCouncil()` calls `councilInert.clear()` at the same point (after `aria-hidden`/`aria-expanded`, before `syncDrawer()` and focus restore).
- Both consumers keep their own lock instance, as they had their own list before; focus stack, focus target, Escape handling, Tab trap, `syncDrawer()` order and opener restore are untouched (`git diff` shows only the inert lines).

**Same behavior, checked in a real browser** (`probe-load-order.json`, probe `audit_load_order.py`, exit 0; 1440x900):

- Council open: all **23/23 siblings inert**, focus on `close-council-btn`, sheet `is-open`.
- Council Escape: **23 → 0 inert**, focus back on `council-btn`, sheet closed.
- Avatar modal open: all **23/23 siblings inert**, focus on `av-name`, 25 focusables in the modal.
- Modal close: **23 → 0 inert**, focus back on `avatar-open-btn`, modal hidden.
- 0 page errors; roles present (4 residents, 2 officers). The suite's own trap/inert/Tab/Escape/restore checks pass on both viewports in every full run.

**Load order.** `index.html` is unchanged (`3bc8482..4b6b48f` has no `index.html` diff): classic scripts, then module scripts `registry-ui.js`, `avatar-ui.js`, `roles-ui.js` in that order. Both consumers use static `import { createInertLock } from "./inert.js"`, so the browser loads and evaluates `inert.js` once, before either consumer module body runs; no new `<script>` tag is needed. The probe records **one** fetch of `inert.js` in the resource list, with the consumer modules evaluated after their imports and no errors. The module-import resolver in `tests/static.test.mjs:34-43` now includes `js/roles-ui.js` and `js/inert.js`, so a missing `./inert.js` target fails the node test.

**Static tests still guard the behavior (and got stricter).**

- `tests/static.test.mjs:85-88`: `js/inert.js` contains `.inert = true`, `avatar-ui.js` contains `backgroundInert.set(layer)`, and `roles-ui.js` contains `councilInert.set(councilSheet)`. Before, it only checked `.inert = true` somewhere in `avatar-ui.js`.
- `tests/static.test.mjs:338-340`: `roles-ui.js` contains `createInertLock(`, `councilInert.set(councilSheet)` and `councilInert.clear()`. Before, it checked the old `councilInerted` variable.
- `tests/static.test.mjs:362-364`: new guard for the condition wait (NEW-1).
- `npm test` → exit 0 (`logs/npm-test.log`), all eight node test files pass.

**Break proofs show both consumers use the helper and the suite fails when it does nothing** (temp copy of `4b6b48f` with `js/inert.js` `set()` looping over `[]` instead of `layer.parentElement.children`; branch untouched):

- `--only "world roles"` (run under the 8-loop load): **37/44, exit 1**; both viewports fail `the council sheet traps focus and makes the page behind it inert :: inertSiblings False, topbarInert False` (focus was still on Close). The other 5 failures in that log are the same load-noise failures seen without any break (daily loop, greeting bubble, frame budgets); the inert failure is present on both viewports and is the only break-related one.
- `--only "flow"`: **78/82, exit 1**; both viewports fail `background is inert while #avatar-modal is open :: {count: 23, inert: 0, topbarInert: False}` twice per viewport — exactly the 4 expected failures, no other failure (`busy-break-helper-flow.log`).

These match the builder's reported 42/44 and 78/82 for the inert failures (their world-roles run was on a quieter host, so it did not have my extra load-noise failures). **The helper part of NEW-2 is closed.**

**Dead code / duplication / slop (rule v126 counts, `audit_slop.py` → `slop-counts-reaudit.json`, exit 0).**

- **No dead code:** a repo-wide search finds no remaining `inerted`, `clearBackgroundInert`, `setBackgroundInert`, `councilInerted`, `clearCouncilInert` or `setCouncilInert`. `js/inert.js` exports only `createInertLock`, used in both consumers (and mentioned in the static test); no new dead export. `window.CityLife` still has only the same two unused members (`enterFollow`, `leaveFollow`) as before.
- **No new duplication:** shipped-JS 8-line duplicate windows stay at the same **6** as at `3bc8482`; the inert copies are gone. The two windows from the Tab-trap block remain (`js/roles-ui.js:127-128` ↔ `js/avatar-ui.js:153-154`), and `councilFocusables()` / `focusableIn()` are still the same helper with two names. That is **pre-existing from `3bc8482`, not new** and not changed by this pass. If Max reads NEW-2's old evidence as covering the whole "focus-trap/inert" duplication, that focus-trap half is a **Low slop residue**; the inert half named in this pass's scope is fully closed.
- **God files:** still the same 5 (`styles.css` 2389, `tests/browser_check.py` 2238 → 2257, `app.js` 1879, `js/buildings.js` 1129, `js/city-life.js` 1072); `browser_check.py` was already over 1000, `js/inert.js` is 19 lines, no new god file.
- **Design slop in added product lines:** 27 added lines in `js/` / `styles.css` / `index.html` / `app.js`; 0 hits for the DESLOP list, 0 new hex or `0x` colours, no new dependency.

## Product regression check

- **Diff:** only the six files in the table above; all product files outside the two inert consumers are unchanged (`data/`, `app.js`, `styles.css`, `index.html`, `js/roles.js`, `js/buildings.js`, `js/interior.js`, `js/city-life.js`, `blueprints.js`, `js/city-props.js`, `js/market-sim.js`, `vendor/` all show an empty diff).
- **Check inventory:** the check-name set is identical to the last re-audit's 271/271 run — **0 added, 0 removed**, 136 desktop + 135 mobile. The static test file gained the assertions listed above.

## My runs of the full suite (all on the same busy host)

`PY tests/browser_check.py --shots <temp>`; logs in `docs/tasks/sandbox-1b-3-audit/logs/`.

| Run | Host load (CPU before→after; free MB; procs) | Result | Exit | Failed checks (all desktop unless noted) |
|---|---|---|---|---|
| run1 normal | 35→54 %; 1172→2776; 449→441 | **270/271** | **1** | `follow camera stays within the frame budget with roles active` — p95 50 ms > 40 ms (40 frames, p50 33.3, 984 draw calls, 133,085 tris) |
| run2 normal | 45→56 %; 2714→2533; 441→444 | **271/271** | **0** | none |
| run3 busy (8 loops) | 60→85 %; 3001→3444; 468→465 | **268/271** | **1** | `the resident greeting bubble clears on its own` (False); `city stays within the frame budget with residents and officers active` (p95 83.4 ms > 50, 31 frames, 1666 calls); `follow camera stays within the frame budget with roles active` (p95 83.3 ms > 40, 21 frames, 978 calls) |
| run4 normal | 28→35 %; 2703→2775; 444→431 | **271/271** | **0** | none |
| run5 busy (6 loops) | 77→67 % (77 % before the loops; ~90 % mid-run); 2912→2397; 443→450 | **260/271** | **1** | 11 failures: intro JS p95 23.2 > 20; avatar-follow JS p95 24.5 > 20; task records/stats/per-avatar stats under JS starvation; daily loop 110 s (3 missing phases); greeting bubble; officer locked-door leak ("no officer spoke"); desktop city budget p95 50.1 > 50; desktop follow-roles budget (12 frames < 20); mobile city budget JS p95 28.4 > 20 |

**Reading of the results.**

- The two changed areas passed in **every** run: council sheet open/trap/Tab/Escape/restore and inert on both viewports, all avatar flow inert checks, all node tests. `sheetWait` reported ready True each time. No check added or changed by this pass ever failed.
- The failures are **pre-existing, untouched timing/performance checks** that go marginal when this host has little CPU or RAM: rule-v127 frame budgets (the accepted thresholds from LOW-3), the 8 s resident-greeting clear, the 110 s daily-loop wait, and JS-starvation task counters. They happen on the unmodified check code and are not caused by `js/inert.js` (which never runs inside the frame loop) or by the council wait (no product effect; the failing follow-budget run also occurs in the high-draw-call random avatar-home state seen before this pass, e.g. the prior re-audit run2 passed at p95 33.4 ms with 982 draw calls).
- **I could not confirm 271/271 under CPU load this session.** The builder's 6-loop busy run (CPU 49→57 % on their run) passed; my 6-loop attempt started at 77 % host CPU and ended 260/271 with load-noise failures, and my 8-loop run ended 268/271; one of three no-extra-loop runs (run1, host at 54 % CPU and 1.17 GB free) also lost one pre-existing budget check. Two normal runs did reach **271/271, exit 0**. The previous re-audit's merge condition ("the full check must be deterministic under load") is therefore **not met on my runs**, even though the specific NEW-1 race is fixed and the failures are outside the two items.

## Not verified / limits

- No real phone, touch device, Safari, Firefox or screen reader; headless Chromium only.
- No idle or low-end host; the busy runs add 8 or 6 Python CPU-burn loops on an already busy laptop. The results above describe this host's load, not a controlled benchmark.
- No cold-load loop repetition; the startup retry checks passed in all runs.
- The 8-line duplicate-window metric does not count the removed inert blocks directly (the old function names differed); the removal was confirmed by diff and repo search, not by the window counter.

## Exact commands and exit codes (from `reaudit2-sandbox-1b-3/`; `PY` = `/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe`)

| # | Command | Exit | Result / log |
|---|---|---|---|
| 1 | `npm test` | **0** | all node tests pass; `logs/npm-test.log` |
| 2 | `PY tests/browser_check.py --shots <temp>` (run1 normal) | **1** | 270/271; `logs/browser-full-run1-normal.log` |
| 3 | same (run2 normal) | **0** | 271/271; `logs/browser-full-run2-normal.log` |
| 4 | same (run3 busy, 8 CPU loops) | **1** | 268/271; `logs/browser-full-run3-busy.log` |
| 5 | same (run4 normal, after the busy runs) | **0** | 271/271; `logs/browser-full-run4-normal.log` |
| 6 | same (run5 busy, 6 CPU loops, host at 77 %) | **1** | 260/271; `logs/browser-full-run5-busy6.log` |
| 7 | `PY tests/browser_check.py --only "world roles"` (8 loops still running) | **1** | 41/44, 3 desktop load-noise failures, council checks pass; `logs/busy-world-roles-new.log` |
| 8 | helper break copy (`js/inert.js` `set()` over `[]`), `--root <copy> --only "world roles"` (8 loops) | **1** | 37/44; council inert check fails both viewports; `logs/busy-break-helper-world-roles.log` |
| 9 | same helper break copy, `--root <copy> --only "flow"` (8 loops) | **1** | 78/82; 4 `background is inert while #avatar-modal is open` failures; `logs/busy-break-helper-flow.log` |
| 10 | old test (`3bc8482` browser_check) from inside slow-slide copy (1.6 s CSS), `--only "world roles"` | **1** | 42/44; council check `inView: False` both viewports; `logs/oldwait-750-owntest-slow-slide.log` |
| 11 | new test against slow-slide copy, `--only "world roles"` (two copies) | **0** | 44/44 each; `sheetWait` 17-19 tries; `logs/slow-oldwait-750.log`, `logs/slow-newwait.log` |
| 12 | old test from inside normal (0.55 s) copy, `--only "world roles"` | **0** | 44/44; `logs/oldwait-750-owntest-plain.log` |
| 13 | `cd docs/tasks/sandbox-1b-3-audit && PY audit_load_order.py` | **0** | `probe-load-order.json`, `logs/probe-load-order2.log`: 1 fetch of `inert.js`, 23/23 siblings inert for both layers, focus enters/returns, 0 errors |
| 14 | `PY audit_slop.py` | **0** | `slop-counts-reaudit.json`, `logs/slop.log` |
| 15 | `git diff --stat 3bc8482..4b6b48f -- data/ js/roles.js js/buildings.js js/interior.js js/city-life.js blueprints.js js/city-props.js js/market-sim.js app.js styles.css index.html vendor/` | **0** | empty output (product unchanged) |
| 16 | `git diff --name-status 3bc8482..4b6b48f` | **0** | 6 files: handoff.md, avatar-ui.js, inert.js (A), roles-ui.js, browser_check.py, static.test.mjs |
| 17 | `git rev-parse HEAD origin/build/sandbox-1b-3 origin/main` | **0** | `4b6b48f…`, `4b6b48f…`, `8dfc8d0…` |

## What Max must decide before merge

1. **The full-suite determinism gate.** Both requested items are done and the product did not change, but my full runs did not reproduce "271/271 under CPU load": run1 270/271 (loaded host, one pre-existing follow-budget check), run3 268/271 (8 loops), run5 260/271 (6 loops, host at 77-90 % CPU), while run2 and run4 were 271/271. All failures are pre-existing load-sensitive timing/perf checks, not the two fixed items and not new code. Decide: waive the "271/271 under load on this host" gate and merge, or ask for test hardening (longer deadlines / CPU-load guard for the pre-existing checks) as a follow-up before merge. I am **not** reopening LOW-3's product thresholds (1666 draw calls / 30 fps idle cap) or the excluded NEW-3/MED-1 items; this is only about whether the suite's load behaviour blocks the merge.
2. Accept `js/inert.js` as the one new file for the shared helper (no other file was added, no dependency).
3. Accept the Low slop residue left untouched from `3bc8482`: the Tab-trap 8-line duplicate and the `focusableIn`/`councilFocusables` helper pair are still copied; the inert duplication itself is gone. If he wants the whole of NEW-2's evidence closed, that is a small follow-up, not a regression.
4. The merge decision for `build/sandbox-1b-3` (`4b6b48f`); nothing was merged, pushed or deployed by this re-audit.

## Bottom line

**What I found:** the diff is exactly the two requested items plus the handoff. NEW-1 is real and fixed: a condition wait replaces the 750 ms sleep; it passes in every run (tries 5-10, both viewports) and the old check fails 42/44 when the slide is slowed in a copy while the new wait passes 44/44 on the same copy. NEW-2's inert helper is behavior-identical, used by both consumers, loaded once as an ES-module dependency, guarded by stronger static assertions and reproduced failures in both consumers when broken; no dead code and no new duplication. The city, houses, buildings, interiors, residents, officers, laws, CSS and page markup are unchanged. The only problem is outside the two fixes: the full suite is still load-sensitive on this host (2 of 5 full runs were 271/271; the failures are pre-existing timing/perf checks, never the changed checks), so I cannot certify the prior "271/271 under load" condition without Max waiving it.

**NOT READY**
