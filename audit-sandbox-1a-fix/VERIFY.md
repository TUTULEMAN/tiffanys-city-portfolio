# VERIFY-1A — independent verification of `fix/sandbox-1a`

Verifier: independent verifier for Max's sandbox swarm.
Repo under test: `https://github.com/TUTULEMAN/tiffanys-city-portfolio`, branch `fix/sandbox-1a`, commit **`c6f9aaa`** (fix commit `1cb8965`, base `ed99ceb` on `build/sandbox-1a`).
Work folder: `C:\Users\imgay\Projects\agent-server\verify-sandbox-1a` (fresh clone). Before tree: `verify-sandbox-1a/before` (git worktree at `ed99ceb`). No source file in either tree was changed. Only this report folder, screenshots and raw JSON were added.
Environment: Windows, Git Bash, Node v21.7.1, npm 10.5.0, Python 3.12.2, Playwright Python 1.64.1 (venv at `C:\Users\imgay\Projects\deal-crawler\.venv`), Chromium 156.0.8078.4 headless. All browser runs block external requests (Google Fonts), serve on `127.0.0.1`, and run at 1440x900 and 390x844.

## Verdict

**PASS WITH FIXES** — all 11 requested items are fixed and verified; tests and browser checks are green; no regression found. One real **Low** accessibility defect remains in the reworked avatar switcher (focus drops to `BODY` when a chip is activated, `js/avatar-ui.js:414 -> 381 -> 358-364`). It is pre-existing (same behavior in `ed99ceb`) and non-blocking. **Safe to merge to main: yes.** Recommended to fix the Low item in a small follow-up or before merge.

## Test counts (own runs)

| Check | Fix tree (`c6f9aaa`) | Before tree (`ed99ceb`) | Claim vs my run |
| --- | --- | --- | --- |
| `node --check js/avatar.js` | exit 0 | exit 0 | matches |
| `node --check js/avatar-ui.js` | exit 0 | exit 0 | matches |
| `node --check app.js` | exit 0 | exit 0 | matches |
| `node tests/avatar.test.mjs` | `all avatar tests pass`, exit 0 | own tests pass, exit 0 | fix tests against before source fail (exit 1, missing `setActiveAvatar` export) |
| `node tests/static.test.mjs` | `all static checks pass`, exit 0 | own tests pass, exit 0 | fix tests against before source fail (exit 1, cost note text count 3 != 1) |
| `node tests/registry.test.mjs` | all pass; `worker C tests pass: 5395 checks, 0 known bugs marked xfail`, exit 0 | same code untouched | matches |
| `npm test` | exit 0 (all three suites) | n/a | matches |
| `tests/browser_check.py` | **79/79 passed, 0 failed**, exit 0 | **33/79 passed, 46 failed**, exit 1 | Claim said 79/79 (matches) and "before fails 46 of 77" -> my run: **46 of 79** fail. The 2-check difference is the two city checks, which pass on both branches. |
| `audit-sandbox-1a-fix/verify_browser.py` (my own script) | **62/62 passed**, exit 0 | core run: 43 checks, **29 failed** (2 groups aborted early on before-only errors) | independent confirmation |
| `check_focus_paths.py` (extra results) | **5/5 passed** | n/a | direct Cancel/Save/edit Save/connect->creator Close/Escape all restore focus |
| `check_chip_focus.py` (defect repro) | focus `BODY` after chip activation | same (pre-existing) | defect D-1 |

Raw files: `after-results.json`, `before-results.json`, `after-summary.txt`, `before-summary.txt`, `verify-after.json`, `verify-before.json`, `verify-after.stdout/.stderr`, `verify-before.stdout/.stderr`, `focus-paths.json`, `chip-focus.json`. Screenshots in `screenshots/after/` and `screenshots/before/`.

### Before/after proof for each fixed check

`tests/browser_check.py` run with the same script on both trees (`--root .` and `--root before`). Checks that fail on before and pass on after (the fix is real):

- Focus trap: `focus stays in #avatar-modal ... outside=3` and `focus stays in #connect-modal ... outside=11` (before) -> outside 0 (after), desktop and mobile.
- Background inert: `inert: 0, topbarInert: False` (before) -> 14/14 siblings inert, `topbarInert: True` (after).
- Escape after focus left: `hidden=False` (before) -> closes and restores focus (after), both modals, desktop and mobile.
- Enter in connect name: before `avatarOpen: True, connectOpen: True, name: ''` (creator only opened by the button; run detail) -> after opens creator with name `Pico`, provider `Connected with GitHub (simulated). No real login.`
- Focus restore on connect->creator Save: before active `BODY` -> after `agent-connect-btn`. (The shared "Cancel after connect->creator restores focus" check passes on before for the wrong reason: the connect flow aborted earlier and the hidden Cancel button's click restored the connect opener; my `verify_browser.py` checks `connectHidden` too and fails on before, passes on after.)
- Connect reachable after save: before `hidden: True, visible: False` -> after `hidden: False, w: 178, h: 35`.
- Chip switch: before `topbar: 'Pico', storedActive: 'Pico', formName: 'Marina'` -> after `topbar: 'Marina', storedActive: 'Marina', pressed: 'true', formName: 'Marina'`; after reload Marina stays active.
- Switcher listener churn over 10 open/close cycles: before `clickListenersAdded=20` -> after `0`.
- Slider SVG writes: before 100 events -> `writes: 200, chars: 379500` -> after `writes: 0, chars: 0`; name 10 events before `20 / 37950` -> after `0 / 0`.
- Cost note: before no `#cost-note` element (`notes: 0`) and 3 cost sentences in page -> after 1 element, 1 sentence, shown for extra avatar and in connect account step.
- Blocked localStorage: before `pageerror: blocked`, creator/connect do not open (4 failures per viewport) -> after no page error, both modals open, clear message.
- Stored record: before baby keys `bodyType, clothes, glasses, hairColor, hairStyle, height, name, proportions, skin, stage` -> after `proportions, stage` only.

Checks that pass on both branches (33 of 79), i.e. not discriminating for a fix on their own: fresh buttons/no overlap/no overflow (2), direct cancel/close/backdrop focus restore where applicable, "background not inert after closing creator", saved name on top-left, saved state overflow, second avatar saved, slider output text, design select rebuilds previews (2 SVGs per field), previews valid/changed, 5 trait help paragraphs (before had static HTML), no page errors in clean onboarding flows, and all 6 city checks per applicable viewport. My independent checks cover the discriminating side of these areas (trait help source is covered by `static.test.mjs`; the render itself looks identical on both).

## The 11 items with own evidence (fix tree)

1. **Focus trap + inert + document Escape + focus restore — PASS.**
   - Avatar modal: 16 focusables, 20 forward + 4 backward Tabs, 0 left the modal; Tab wraps last `avatar-save-btn` -> first `avatar-close-btn`; Shift+Tab wraps first -> last. Connect modal: 2 focusables (close, checkbox), 10 forward + 4 backward, 0 outside; wraps both ways.
   - Background: 14/14 siblings inert, topbar inert while each modal is open; cleared on close. Trying to focus `#property-search` leaves focus inside the modal (`avatar-save-btn`; before it moved to `property-search`).
   - Escape: closes inside, after 40 Tabs, after blur, and when background focus was attempted; restores `#avatar-open-btn` / `#agent-connect-btn`.
   - Restore paths verified: direct Cancel, direct Save, edit Save (5/5 `focus-paths.json`), Close button, backdrop click, Escape, connect->creator Enter->Cancel (focus `agent-connect-btn`, connect stays closed, inert cleared), connect->creator button->Save (focus `agent-connect-btn`), connect->creator Close and Escape (`focus-paths.json`).
2. **Connect reachable after a saved avatar — PASS.** After saving Marina, `#agent-connect-btn` is not hidden, 178x35, enabled; opens the connect modal; also visible at 390 with a 23-char avatar name (no overlap/overflow).
3. **Chip switches active avatar immediately and survives reload — PASS.** With Marina and Pico (active Pico), clicking Marina immediately sets topbar `Marina`, stored `activeId` to Marina, `aria-pressed="true"`, form name `Marina`, provider line Google. After `page.reload()`: topbar Marina, stored active Marina, panel opens with Marina and Marina chip pressed. Chip works again after 10 open/close cycles.
4. **Blocked localStorage — PASS (desktop and mobile).** With a throwing `window.localStorage` getter: no page/console error at load; both buttons visible; creator opens; Save shows visible `Local storage is unavailable in this browser, so this avatar cannot be saved.` (no "before"); connect opens and the account step works after continue.
5. **Enter in connect name — PASS.** Without provider: stays in connect, error `Choose GitHub or Google first. Both are demo choices only.` With `<bad>`: stays, error `Name must not contain <, >, or control characters.` With `Pico` + GitHub: creator opens, name `Pico`, connect hidden, provider line `Connected with GitHub (simulated). No real login.`, focus on `av-name`.
6. **Zero SVG writes for slider/name, previews correct — PASS.** Preview `innerHTML` instrumented: 100 curiosity events + 20 events on each of the other 4 sliders -> `writes: 0, chars: 0`; outputs update to 99/100/100/100/100; adult and baby preview HTML byte-identical before/after. 10 name events -> 0/0. 7 design selects -> 14 writes (2 per select, 2,590 adult + 2,833 baby chars); both previews change, are valid `<svg>`, contain the new palette hexes (`#6b4229` skin, `#8a3b24` hair, `#4f6d7a` clothes), and adult != baby.
7. **Merged creator paths — PASS (code + behavior).** `openCreator` existing branch calls `loadExistingIntoPanel` (`js/avatar-ui.js:396-412`, `381-394`); one provider-line helper `setProviderLine` (`354-356`); no leftover `applyExistingHeader`/`avatarCostNote`/`connectCostNote` references in source. Existing-edit and new-avatar flows both tested above.
8. **Text dedupe and dead data — PASS.** One `#cost-note` element and one `Each extra avatar costs more` sentence in page HTML; hidden on existing edit, visible on new extra avatar, visible in connect account step when avatars exist. 5 `.trait-help` paragraphs rendered once each, unique, non-empty, appended from `PERSONALITY_TRAITS` (`js/avatar-ui.js:519-524`). No `onboarding-kicker`, `onboarding-rule`, filler hint, `demo-tag`, or duplicate cost note in HTML/CSS; connect prose has one "demo" label (`demo controls`) and the provider line says `(simulated)`.
9. **Stored record compact; old records normalize — PASS.** New saved record: top-level keys `baby, createdAt, design, id, personality, provider, stage`; `baby` keys exactly `proportions, stage`; proportions keys `bodyScale, eyeScale, headScale, limbScale`; record 537 bytes (Python `json.dumps` with spaces), baby 108 bytes. Injected old full-baby record with `stage: "adult"` and hostile baby (`skin: "green"`, `proportions.headScale: 1`, baby stage adult): page reloads with topbar `OldTimer`, 2 avatars, no errors; `loadStore` normalizes it to `stage: "baby"`, `baby.stage: "baby"`, `baby.skin: "sand"`, `baby.hairStyle: "bun"`, `baby.proportions.headScale: 1.55` (full re-derived baby); panel opens with `OldTimer`.
10. **Delegated switcher listener count — PASS.** 10 open/close cycles with 2 avatars: 0 click listeners added in total and 0 on `#avatar-switcher` (before: 20 chip listeners); chips still work after the cycles.
11. **Hide rules / CSS cleanup / comments — PASS.** Removed selectors (`demo-tag`, `onboarding-kicker`, `onboarding-rule`, `.onboarding-layer [hidden]`) have 0 uses in current HTML/JS/CSS. Hidden descendants inside the modals (`onboarding-note`, `onboarding-error`, `onboarding-hint`, `#connect-step-account`) set no CSS `display`, so the UA `[hidden]` rule hides them; `.avatar-switcher` has its own `.avatar-switcher[hidden]` rule. Evidence: with the connect modal open, only 2 controls are focusable (close + checkbox); hidden account step is not visible. Repeated rule comments trimmed.

## Regression results

- **City (untouched by diff):** Enter -> `intro -> city`; building click at (850,450) opens notebook `Terraced Stone Villa`; `Open Architectural Blueprint` opens overlay (`aria-hidden=false`, has `<svg>`) and closes; Escape closes notebook; property search `A1` opens `Cedar Lakehouse Study` in search results + notebook; Timeline opens with 11 items and closes. `app.js`, registry, buildings, interior, market-sim, blueprints, data, README unchanged (`git diff --stat ed99ceb..c6f9aaa` for those paths is empty).
- **Mobile 390x844:** fresh buttons visible, no overlap, `scrollWidth <= innerWidth`; creator card x=12..378, all 13 fields + Save/Cancel reachable (`unreachable: []`), internal scroll 1147 vs 774; connect card x=12..378, account controls and both provider buttons reachable; avatar trap + Escape pass; saved topbar with 23-char name `Maximiliana Alexandrina`: avatar button x=22..201, Connect x=207..355 (same row, no overlap), New avatar wraps to next row; no horizontal overflow; blocked storage works with no overflow.
- **Console/page errors:** none in clean desktop, mobile, blocked-storage and city runs (`real_errors: []`; only intentionally blocked external font requests ignored).

## Diff review (read the code, not the summary)

Changed files vs `ed99ceb`: `index.html`, `js/avatar-ui.js`, `js/avatar.js`, `styles.css`, `tests/avatar.test.mjs`, `tests/static.test.mjs`, plus new `tests/browser_check.py` and `docs/tasks/sandbox-1a/*`. `app.js` and all city code untouched.

- No dead code found in changed source: no leftover cost-note/header/provider references; `setActiveAvatar` exported and used; `switcherKey` cache used; no unused CSS class from the removed rules.
- Removed `.onboarding-layer [hidden] !important` does not expose hidden elements (checked all currently hidden descendants, see item 11).
- Accessibility: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, close `aria-label`s, labels for all controls, `focus-visible` outlines and checkbox label kept; inert + trap + document Escape add behavior. Provider buttons lose the extra "demo" text in their accessible name, but the step text says `demo controls` and status text remains.
- Behavior changes outside the 11 items: cost sentence removed from the disclaimer bullet list (now shown only in the account step/new-avatar when `avatars.length > 0`); provider line text changed to `Connected with <Provider> (simulated). No real login.`; trait help is inserted at init by JS (absent if JS fails, but modals need JS anyway). All are within the requested slop cleanup; no negative behavior found.
- Focus-trap `keydown` is a capture listener on `document`; Escape calls `stopPropagation`, so `app.js`'s window Escape handler does not fire behind an open modal. Tab does not call `stopPropagation` but `app.js` returns for targets inside `.onboarding-layer` or `INPUT`; a body-target Tab only adds `tab` to the app's key set (no action).

## Defect found in the changed area (not fixed)

**D-1 (Low, accessibility; pre-existing) — Activating an avatar chip drops keyboard focus to `BODY`.**
- **File:line:** `js/avatar-ui.js:414` (`selectAvatar`) -> `js/avatar-ui.js:381` (`loadExistingIntoPanel`) -> `js/avatar-ui.js:358-364` (`renderSwitcher` calls `avatarSwitcher.replaceChildren()` because the cache key includes `activeId`). Click wiring at `js/avatar-ui.js:556-559`. Same pattern exists before the fix at `before/js/avatar-ui.js:281-297/301`, so it is not introduced by `1cb8969`.
- **Reproduction:** save two avatars (Marina, Pico). Open the edit panel, focus the Marina chip, press Enter (or click it). The top-left button changes to Marina as required, but `document.activeElement` becomes `BODY` (`chip-focus.json`: `{"focusedBefore": true, "after": "BODY", "inside": false, "topbar": "Marina"}`). A keyboard user must press Tab again to return to the dialog (the trap sends the next Tab to the first control in the modal).
- **Severity:** Low. Switching itself is correct and persisted; focus stays recoverable inside the modal; not one of the 11 items.
- **Suggested fix (for a follow-up):** when only `activeId` changed and the set of chips is unchanged, update `aria-pressed` in place instead of `replaceChildren()`; or after re-render move focus to the chip with the new active id.

No other real defect found. Two apparent failures during my first runs (`connect->creator` not opening in `check_chip_focus/check_focus_paths` and Playwright timeouts) were test bugs on my side (missing connect name, CPU overload from two parallel browser runs with leaked contexts) and were corrected; final runs above are clean and serial.

## What I could not verify

- Physical mobile device touch behavior; mobile checks are Chromium viewport emulation at 390x844.
- Safari and Firefox rendering/focus behavior (Chromium 156 headless only).
- Screen-reader output and WCAG contrast (no axe/AT pass); a11y checks are DOM/focus/visibility measurements only.
- Memory/GC after repeated open/close (listener counts measured only).
- Paint/style-recalc timing for the modal; only SVG write counts and preview equality were measured.
- Real network load of Google Fonts (blocked in all runs to keep runs stable/offline).
- Full run of my own `verify_browser.py` on the before tree aborted at the single-cost-note check on edit (before has no `#cost-note`, so the script's `null.hidden` threw) and at blocked storage on before (page error / context destroyed). Items 6 (SVG writes), cost note and trait-help source before/after proof come from the shared `tests/browser_check.py` before run and from running the new unit/static tests against the before source copy (`/tmp/before-src`), which both fail as expected.
- Interior tour loop and resident registry phone interactions (outside the requested city regression scope; that code is unchanged).

## Exact commands

```bash
# Clone and set up
cd /c/Users/imgay/Projects/agent-server
git clone https://github.com/TUTULEMAN/tiffanys-city-portfolio verify-sandbox-1a
cd verify-sandbox-1a
git checkout fix/sandbox-1a
git reset --hard c6f9aaa
git worktree add before ed99ceb        # unfixed build/sandbox-1a tip; no branch changed

# 1. Static and unit checks on fix tree
node --check js/avatar.js; echo $?
node --check js/avatar-ui.js; echo $?
node --check app.js; echo $?
node tests/avatar.test.mjs; echo $?
node tests/static.test.mjs; echo $?
node tests/registry.test.mjs; echo $?
npm test; echo $?

# Same checks on before tree (own tests + checks)
node --check before/js/avatar.js; node --check before/js/avatar-ui.js; node --check before/app.js
node before/tests/avatar.test.mjs      # all avatar tests pass
node before/tests/static.test.mjs      # all static checks pass

# Fix tests against before source copy (no source change)
mkdir -p /tmp/before-src && cp -r before/assets before/data before/designs before/js before/vendor before/tests /tmp/before-src/
cp before/index.html before/styles.css before/app.js before/package.json before/blueprints.js /tmp/before-src/
cp tests/avatar.test.mjs tests/static.test.mjs /tmp/before-src/tests/
cd /tmp/before-src && node tests/avatar.test.mjs; echo $?   # exit 1, missing setActiveAvatar
node tests/static.test.mjs; echo $?                          # exit 1, cost note 3 != 1
cd /c/Users/imgay/Projects/agent-server/verify-sandbox-1a

# 2. Shared browser check script (fix then before)
PY=/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe
"$PY" tests/browser_check.py --root . --shots audit-sandbox-1a-fix/screenshots/after \
  > audit-sandbox-1a-fix/after-results.json 2> audit-sandbox-1a-fix/after-summary.txt       # 79/79, exit 0
cp tests/browser_check.py /tmp/browser_check_same.py
"$PY" /tmp/browser_check_same.py --root before --shots audit-sandbox-1a-fix/screenshots/before \
  > audit-sandbox-1a-fix/before-results.json 2> audit-sandbox-1a-fix/before-summary.txt     # 33/79, 46 failed, exit 1

# 3. Independent verifier browser script (fix, all groups; then before core)
"$PY" audit-sandbox-1a-fix/verify_browser.py --root . --tag after --only all \
  --shots audit-sandbox-1a-fix/screenshots/after --json audit-sandbox-1a-fix/verify-after.json \
  > audit-sandbox-1a-fix/verify-after.stdout 2> audit-sandbox-1a-fix/verify-after.stderr   # 62/62, exit 0
"$PY" audit-sandbox-1a-fix/verify_browser.py --root before --tag before --only core \
  --shots audit-sandbox-1a-fix/screenshots/before --json audit-sandbox-1a-fix/verify-before.json \
  > audit-sandbox-1a-fix/verify-before.stdout 2> audit-sandbox-1a-fix/verify-before.stderr # 43 checks, 29 failed

# 4. Extra focus and chip checks
"$PY" audit-sandbox-1a-fix/check_focus_paths.py . audit-sandbox-1a-fix/focus-paths.json   # 5/5
"$PY" audit-sandbox-1a-fix/check_chip_focus.py . > audit-sandbox-1a-fix/chip-focus.json    # D-1 repro

# 5. Report commit and push
git checkout -b verify/sandbox-1a
git add audit-sandbox-1a-fix
git commit -m "Add independent verification report for fix/sandbox-1a"
git push -u origin verify/sandbox-1a
```

Branch `verify/sandbox-1a` is based on `fix/sandbox-1a` @ `c6f9aaa` and adds only `audit-sandbox-1a-fix/`. `main`, `build/sandbox-1a` and `fix/sandbox-1a` were not modified or pushed.
