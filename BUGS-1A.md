# Correctness audit — build/sandbox-1a (commit ed99ceb)

Auditor: correctness worker, Max's sandbox swarm.
Repo cloned into `audit-sandbox-1a/correctness` (branch `build/sandbox-1a`, commit `ed99ceb`).
No source file was changed. Only this report, screenshots and raw result JSON were added.

## Summary

The branch matches the brief on the main flows. A fresh browser shows both top-left buttons. The
avatar creator has all eight design controls, two live SVG previews, five personality sliders, baby
derivation in code and in storage, fail-closed storage and XSS-safe name rendering. The disclaimer
blocks Continue until the checkbox is checked. GitHub and Google are clearly marked demo controls
and no password or token field exists. The README is repositioned, existing city features still
load, and no in-world JS file mentions AGI, sandbox or the mission.
The defects below are in modal keyboard/accessibility behavior, avatar switching state, blocked
localStorage handling, and one keyboard shortcut.

## Defects

### BUG-1 — Modal focus is not trapped; Tab moves into the background page
- **File:line:** `js/avatar-ui.js:77-89` (`showModal` / `closeModal`), `js/avatar-ui.js:500-511` (keydown wiring); `index.html:361` (`#avatar-modal`), `index.html:449` (`#connect-modal`).
- **Severity:** Medium (accessibility).
- **Evidence:** With the avatar modal open at 1440x900, 70 Tab presses put focus outside the dialog 20 times. Focus reached `BODY`, `#avatar-open-btn`, `#avatar-new-btn`, `#property-search`, `#search-results`, `#market-btn`, `#timeline-btn` and `#back-to-sky-btn`. The connect modal lost focus after 1 Tab (focus on `BODY`). Background is not `inert` (`backgroundInert: false`). No focus-trap code exists in `js/avatar-ui.js`.
- **Reproduce:** Open `index.html` fresh, click "Create your avatar", press Tab repeatedly. Focus leaves the modal and lands on top-bar and search controls. Same with "Connect your agent".

### BUG-2 — Escape does not close the modal when focus has left it
- **File:line:** `js/avatar-ui.js:502-507` (Escape handler attached to each `.onboarding-layer` element, not to `document`/`window`).
- **Severity:** Medium (accessibility/keyboard).
- **Evidence:** Focus inside the modal: Escape closes the dialog and restores focus (`esc.avatarInsideCloses: true`). After tabbing out of the modal (focus on `BODY`): Escape leaves the modal open (`esc.afterTabOutEscapeModalStillVisible: true`). Because `app.js:1607-1608` returns early only when the key target is inside `.onboarding-layer`/`.onboarding-bar`, Escape from background focus can also act on city UI behind the open modal.
- **Reproduce:** Open the avatar modal, press Tab until focus leaves the dialog, then press Escape. The modal stays open.

### BUG-3 — "Your avatars" switcher changes the chip but not the active avatar until Save changes
- **File:line:** `js/avatar-ui.js:301-321` (`loadExistingIntoPanel` does not update `store.activeId` or call `saveStore`); rendered by `js/avatar-ui.js:281-299`.
- **Severity:** Low/Medium (requirement 7: avatars can be switched).
- **Evidence:** With avatars Marina and Pico (active Pico), clicking the Marina chip changed the form name to "Marina" and set Marina `aria-pressed="true"`, but the top-left button still read "Pico" and stored `activeId` stayed Pico. Closing the panel kept topbar "Pico" and stored `activeId` Pico. Only clicking "Save changes" switched the top-left button and stored `activeId` to Marina.
- **Reproduce:** Save two avatars. Click the top-left name button, click the other avatar chip, then click "Close". The active avatar did not change. Click the chip again and press "Save changes" to make the switch stick.

### BUG-4 — Blocked localStorage throws at module load and leaves onboarding buttons dead
- **File:line:** `js/avatar-ui.js:56` (`let store = loadStore(window.localStorage);`).
- **Severity:** Low/Medium (fail-closed handling of unavailable storage).
- **Evidence:** With `window.localStorage` getter throwing `SecurityError` (site data blocked), the page threw `pageerror: blocked`. The "Create your avatar" button did nothing when clicked (`modalOpened: false`). `loadStore`/`saveStore` handle `getItem`/`setItem` failures, but the `window.localStorage` property access itself is not guarded.
- **Reproduce:** Block localStorage (browser setting or override the getter), load the page, click "Create your avatar". Nothing opens and the console shows an uncaught error. Tests in `tests/avatar.test.mjs` only pass a storage object and do not cover this path.

### BUG-5 — Enter in the connect "Avatar name" field does nothing
- **File:line:** `index.html:477-497` (`#connect-step-account` is a `div`, not a form; `#connect-next-btn` has only a click listener at `js/avatar-ui.js:488`).
- **Severity:** Low (keyboard behavior).
- **Evidence:** On the account step, selecting GitHub and pressing Enter in `#connect-name` left the account step open (`avatarModalVisible: false`, `accountStillVisible: true`) compared with clicking "Continue to avatar creator".
- **Reproduce:** Fresh page -> "Connect your agent" -> check "I understand" -> Continue -> pick GitHub -> type a name -> press Enter. Nothing happens. The avatar creator opens only with the button.

### BUG-6 — Focus is lost to `BODY` after leaving the creator opened from the connect flow
- **File:line:** `js/avatar-ui.js:428-447` (`continueFromAccountStep` closes the connect modal with `restoreFocus: false`, then `openCreator` at `js/avatar-ui.js:323-354` calls `showModal`, which stores the then-current `<body>` as `lastFocus` at line 78); `js/avatar-ui.js:85-89`.
- **Severity:** Low (accessibility).
- **Evidence:** After Cancel from the creator opened via connect, `document.activeElement` was `BODY` (`activeTag: "BODY"`). After saving via the connect flow, `document.activeElement` was also `BODY` even though `#avatar-open-btn` was now visible with the new name. Closing the creator opened directly from the top-left button does restore focus to `#avatar-open-btn`.
- **Reproduce:** Fresh page -> "Connect your agent" -> disclaimer -> provider -> name -> "Continue to avatar creator" -> Cancel (or save). Focus goes to `BODY`, not back to a top-bar control.

### BUG-7 — "Connect your agent" is unreachable after the first avatar is saved
- **File:line:** `js/avatar-ui.js:381-395` (`renderTopbar` sets `connectBtn.hidden = true` whenever an active avatar exists); `index.html:27-29`.
- **Severity:** Low (observation against requirement 1/7; the brief only requires the connect flow on a fresh browser).
- **Evidence:** After saving Marina, `#agent-connect-btn` has `hidden` and is not visible. "+ New avatar" opens the creator directly with no disclaimer or provider choice. There is no other entry point to the disclaimer/connect flow.
- **Reproduce:** Save any avatar. The "Connect your agent" button disappears and cannot be opened again without clearing localStorage or saving in another browser profile.

## Requirements checked with no defect found

1. **Fresh top-left buttons:** At 1440x900, "Create your avatar" at x=44..221,y=32..66 and "Connect your agent" at x=229..414,y=32..66 are both visible and do not overlap. At 390x844 they sit at x=22..162 and x=168..317, y=20..50, no overlap and no horizontal overflow. See `screenshots/01-fresh-desktop.png`, `screenshots/12-mobile-fresh.png`.
2. **Avatar creator:** Name, hair style (6), hair color (5), body type (3), clothes (4), glasses (4), skin color (5), height (3) and five 0..100 sliders are present and labelled. Changing controls updates both SVG previews live. See `screenshots/05-creator-desktop.png`, `06-creator-baby-preview.png`, `06b-baby-preview-only.png`, `06c-adult-preview-only.png`.
3. **Baby rule and storage:** Stored avatar has `stage: "baby"`, `baby.stage: "baby"`, `proportions: {headScale:1.55, bodyScale:0.62, eyeScale:1.35, limbScale:0.7}`, and keeps the adult's skin, hair style, hair color, clothes, glasses, body type and height. After reload the stored stage is still baby. Preview baby shares adult palette hexes and only adds cheek color. Corrupt JSON, `"null"`, invalid design rows and stored `stage: "adult"` fail closed or are re-derived as baby (tests and `hostile.*` browser checks).
4. **Persistence, fail-closed input, XSS:** localStorage round trip works with key `tiffanys-city.avatars.v1`. Invalid name `<img src=x onerror=window.__xss=1>` shows "Name must not contain <, >, or control characters.", keeps the modal open and does not run script. Valid names containing `&` and quotes render as text (`A&amp;B "Q" 'z'`) with no injected elements. Hostile stored name with `<x>` is dropped. No XSS found.
5. **Disclaimer and demo connect:** Continue starts disabled, stays disabled until "I understand" is checked, and Space toggles the checkbox and the disabled state. Then GitHub and Google buttons both show a "demo" tag and the note "both buttons below are simulated". No password, token, secret or credential input exists (`pw: 0`, `named: 0`). Continue without provider shows an error and blocks. See `screenshots/02-disclaimer.png`, `03-disclaimer-checked.png`, `04-connect-account.png`.
6. **Personality:** Values 82/25/70/90/15 were saved with the avatar and restored on reload and in the edit panel; out-of-range and bad stored values clamp (999->100, -5->0, bad->50, 12.7->13).
7. **After save and multiple avatars:** Topbar becomes the avatar name, reopens the edit panel, `+ New avatar` appears, the extra-cost note is shown before adding an extra avatar, two avatars are stored, and both stay baby. See defects BUG-3 and BUG-7 for switch/save and connect reachability. Screenshots `07-saved-state.png`, `08-reloaded-saved.png`, `10-new-avatar-cost-note.png`, `11-switcher.png`.
8. **README and unchanged frontend:** README first sentence is "A public sandbox to discover breakthroughs in non-generative AI and toward AGI." Diff shows only the title/meta line replaced and additive onboarding markup/styles; no existing styles removed and no hide flag. `tests/static.test.mjs` passes the hide-flag assertions.
9. **In-world agent files:** `js/*.js`, `app.js`, `blueprints.js`, `data/city-plots.json` contain no `AGI`, `sandbox` or `mission` wording. `index.html` title/meta and the visitor-facing disclaimer mention the public mission, and `AI_HARNESS_SANDBOX_IDEA.md` is a design doc; both are visitor-facing/design material, not in-world agent files.
10. **Accessibility basics:** Dialog has `role="dialog"`, `aria-modal="true"`, `aria-labelledby` pointing to an existing title. All 13 creator controls and the disclaimer checkbox have labels. Initial focus goes to `av-name` (creator) or `connect-understand` (disclaimer). Escape closes when focus is inside and restores focus (creator from topbar, connect button). Backdrop click closes. Mobile 390x844: no horizontal scroll; disclaimer card fits (366x528); creator card 366x776 with internal scroll (scroll height 1305), all fields and buttons reachable; saved topbar fits. Defects BUG-1, BUG-2, BUG-5, BUG-6 remain. See `12-mobile-fresh.png` to `16b-mobile-new-avatar.png`.
11. **Existing city:** Entered the city (phase `diving` -> `city`), canvas visible. A building click on the canvas at (850,450) opened the field notebook for "Terraced Stone Villa". Property search "A1" + Enter opened "Cedar Lakehouse Study". "Open Architectural Blueprint" opened with SVG; Timeline opened with 11 items; top bar and district nav stayed visible. No console or page errors. See `screenshots/17-city-sky.png`, `18-city-entered.png`, `19-city-notebook-from-click.png`, `20-city-notebook-from-search.png`, `21-city-blueprint.png`.

## Could not verify

- Interior tour loop and resident registry phone interactions (outside the allowed "city scene, top bar, building click, notebook" scope; not driven).
- Real mobile device touch behavior: mobile checks used Chromium viewport emulation 390x844, not a physical device.
- Safari/Firefox rendering and focus behavior.
- Google Fonts loaded in the desktop/mobile runs; the one `ERR_FAILED` console entry in earlier runs came from my request-blocking test profile, and a clean run with no blocking gave `mobile2.errors: []` and `city2.errors: []`.
- A full forced failure of `saveStore` in the real browser (covered by unit test with a throwing `setItem` only).

## Commands run

```
git clone --branch build/sandbox-1a --single-branch https://github.com/TUTULEMAN/tiffanys-city-portfolio .
# HEAD: ed99ceb Add avatar and agent onboarding flow; reposition README as public AI sandbox

node tests/avatar.test.mjs       -> all avatar tests pass (exit 0)
node tests/registry.test.mjs     -> all registry tests pass / worker C tests pass: 5395 checks, 0 known bugs marked xfail (exit 0)
node tests/static.test.mjs       -> all static checks pass (exit 0)
node --check js/avatar.js        -> ok (exit 0)
node --check js/avatar-ui.js     -> ok (exit 0)
node --check app.js              -> ok (exit 0)

python -m http.server 8123 --bind 127.0.0.1   (static server for the page)
Playwright (chromium-1248 headless) drives fresh, disclaimer, creator, baby preview,
saved, reload, switcher, corrupt/hostile storage, blocked storage, a11y keyboard,
mobile 390x844, city entry / building click / notebook / blueprint / timeline.
Raw results: screenshots/audit-results*.json
```

## Verdict

**PASS WITH FIXES**

Worst defects:
1. BUG-1 Modal focus is not trapped; Tab reaches background controls (Medium).
2. BUG-2 Escape fails to close the modal once focus has left it (Medium).
3. BUG-3 Avatar switcher does not change the active avatar until "Save changes" (Low/Medium).
4. BUG-4 Blocked localStorage crashes onboarding init and leaves buttons dead (Low/Medium).
5. BUG-5 Enter in the connect name field does nothing; BUG-6 focus lost to BODY after connect->creator (Low).
