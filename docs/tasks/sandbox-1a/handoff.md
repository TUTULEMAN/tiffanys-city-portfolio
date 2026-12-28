# Handoff - sandbox-1a fix and slop clean (pass 1A)

## Outcome and state

- **State:** fixes complete, tests and browser checks green, branch pushed.
- **Outcome:** All 11 requested fixes are in. No defects are known open inside this pass.
- **Base:** `ed99ceb` on `build/sandbox-1a` (commit "Add avatar and agent onboarding flow; reposition README as public AI sandbox"), parent `ed6fac9`.
- **Branch:** `fix/sandbox-1a` (created from `build/sandbox-1a`).
- **Fix commit:** `1cb8965` - "Fix sandbox-1a audit bugs and remove onboarding slop".
- **Handoff commit:** this file is added in a follow-up commit on the same branch, so the branch tip is one commit after `1cb8965`.
- **Untouched:** `main` and `build/sandbox-1a` were not changed. `app.js`, the city, houses, buildings, interiors, README and the existing frontend were not edited.

## Changed files

| File | Change |
| --- | --- |
| `js/avatar-ui.js` | Focus trap, background `inert`, document-level Escape, focus restore through connect -> creator, Connect button always visible, chip switches active avatar immediately, guarded `localStorage` getter with a clear save message, Enter in connect name continues, SVG rebuild only on design selects, merged `loadExistingIntoPanel` / `openCreator` path, `setProviderLine` helper, one delegated click listener on switcher, switcher render cache, single cost-note element moved to the active modal, trait help rendered from `PERSONALITY_TRAITS`. |
| `js/avatar.js` | Stored records keep only baby essentials `{ stage, proportions }`; full baby is re-derived on read; old full-baby records still load and normalize; added `setActiveAvatar`; trimmed repeated rule comments. |
| `index.html` | Removed both modal kickers, baby-rule paragraph, filler personality hint, five hardcoded `trait-help` paragraphs, three repeated demo-tag chips, disclaimer cost bullet and duplicate `#connect-cost-note`; one `#cost-note`; provider note keeps one "demo" label. |
| `styles.css` | Combined hide rule keeps `.onboarding-layer[hidden]` and `.avatar-switcher[hidden]`; removed unused `.demo-tag`, `.onboarding-kicker`, `.onboarding-rule` rules. |
| `tests/avatar.test.mjs` | Regression checks: stored baby has only essentials, older full-baby rows normalize, hostile stored baby is ignored, `setActiveAvatar` switches active id without mutating input. |
| `tests/static.test.mjs` | Regression static checks for one cost note, removed kickers/rule/hint/duplicate trait help, trait help rendered from data, no demo tags, document keydown + `inert` + Tab trap, delegated switcher, Connect reachable, Enter handler, guarded `localStorage`. |
| `tests/browser_check.py` | New headless Chromium regression check (Python Playwright), runs all fixed flows at 1440x900 and 390x844. |
| `docs/tasks/sandbox-1a/*` | This handoff, before/after results and summaries, screenshots. |

## Fixed items (request numbering)

1. **Focus trap + inert + Escape + focus restore:** Tab and Shift+Tab stay in the open dialog. Background siblings of the dialog layer are `inert`. Escape is handled by one document-level capture listener and closes the top open modal even after focus leaves the dialog. Focus returns to the opener, including connect -> creator -> Cancel and connect -> creator -> Save.
2. **Connect reachable:** `Connect your agent` stays visible after the first avatar (`renderTopbar` no longer hides it).
3. **Chip switch:** Clicking an avatar chip updates `store.activeId`, saves, updates the top-left button and loads that avatar into the panel immediately.
4. **Blocked storage:** `window.localStorage` getter is guarded (`getStorage()`); blocked storage no longer throws at load. Buttons open their dialogs and Save shows "Local storage is unavailable in this browser, so this avatar cannot be saved." Chip switch also works in memory and shows the same storage message if saving fails.
5. **Enter in connect name:** Pressing Enter in `#connect-name` runs `continueFromAccountStep` (same as the button).
6. **SVG rebuild scope:** Only the 7 design selects call `renderPreviews()`; name input and the 5 personality sliders update state/text only. Both previews still change correctly on design changes.
7. **Merged paths:** Existing-avatar path uses one `loadExistingIntoPanel` helper; `openCreator` calls it. Provider text uses `setProviderLine`. New-avatar branch remains separate by design.
8. **Text and dead data:** One cost-note element (`#cost-note`, 3 -> 1 copy in the page), demo-tag chips removed and demo wording reduced, kickers and filler hint removed, baby-rule paragraph removed (figcaptions still say "Adult design" / "Enters as a baby"), `PERSONALITY_TRAITS[].help` is now rendered from JS and the 5 duplicate HTML paragraphs are deleted.
9. **Stored baby:** `saveStore` stores only `{ stage: "baby", proportions }`. Record size measured 517 bytes with baby 98 bytes (before: 692 bytes with baby 247 bytes per audit). Older records with a full `baby` copy and `stage: "adult"` still load and normalize to a re-derived baby.
10. **Delegated switcher:** One click listener on `#avatar-switcher`; chips use `data-avatar-id`. 10 open/close cycles add 0 click listeners (before: 20).
11. **Hide rules and comments:** Redundant `.onboarding-layer [hidden]` rule removed (only `.avatar-switcher[hidden]` needed it); unused CSS deleted; repeated rule comments trimmed in `js/avatar.js` and `js/avatar-ui.js`.

Kept intentionally: the wide export surface of `js/avatar.js` (low finding 10; tests import those names), static modal HTML (except dedupe), and the existing visual style.

## Slider numbers (100 input events on one personality slider)

| | Writes to preview `innerHTML` | SVG chars rewritten | Time |
| --- | ---: | ---: | ---: |
| Before (audit on `ed99ceb`) | 200 | 389,900 | 41.9 ms |
| Before (our run against `ed99ceb`) | 200 | 379,500 | 54.7 ms |
| **After (desktop 1440x900)** | **0** | **0** | **4.8 ms** |
| **After (mobile 390x844)** | **0** | **0** | **3.4 ms** |

Char total differs from the audit because our loop set slider values 0..99 instead of the audit's value sequence. Writes (200 -> 0) and the removal of SVG work are the same result. 10 name events: before 20 writes / 37,950 chars, after 0 / 0. Two design-select changes: 4 writes / 8,648 chars, both previews changed.

## Commands and results

```text
git clone --branch build/sandbox-1a --single-branch https://github.com/TUTULEMAN/tiffanys-city-portfolio fix-sandbox-1a
git checkout -b fix/sandbox-1a
# base HEAD ed99ceb

node --check js/avatar.js        -> exit 0
node --check js/avatar-ui.js     -> exit 0
node tests/avatar.test.mjs       -> "all avatar tests pass" (exit 0)
node tests/static.test.mjs       -> "all static checks pass" (exit 0)
node tests/registry.test.mjs     -> "audit regression tests pass"; "worker C tests pass: 5395 checks, 0 known bugs marked xfail" (exit 0)
npm test                         -> exit 0 (all three suites above)

# Browser check (headless Chromium 156, Python Playwright 1.x in deal-crawler venv, external requests blocked):
python tests/browser_check.py --root . --shots docs/tasks/sandbox-1a/screenshots
  -> 79/79 checks passed (exit 0), desktop 1440x900 + mobile 390x844.
  Covers: fresh buttons/no overflow, Tab/Shift+Tab trap on both modals, background inert, Escape after blur,
  focus restore for avatar and connect and connect->creator cancel/save, Connect reachable after save,
  single cost note in avatar and connect account step, second avatar saved, chip switch immediate + persisted,
  10 open/close cycles add 0 click listeners, Enter in connect name, blocked localStorage (no pageerror,
  clear message, both buttons work), slider/name/select SVG write counts, trait help rendered,
  city entry, building click -> notebook "Terraced Stone Villa", Escape closes notebook,
  property search A1 -> notebook "Cedar Lakehouse Study" (both viewports), no page errors.

python tests/browser_check.py --root ../audit-sandbox-1a/correctness --shots /tmp/before-shots
  -> 77 checks, 46 failed (exit 1). Failures include Tab trap, inert, Escape after blur, focus restore,
  Enter in connect name, Connect reachable, cost note count, chip switch not active, 20 chip click listeners,
  slider writes 200, name writes 20, blocked storage pageerror "blocked" and dead buttons.
  (Before run used the same check file just before the city-wait adjustment; city checks on the before tree
  are not part of the fix and are excluded from this result.)

# New unit/static tests against the before source copy in temp:
node tests/avatar.test.mjs  (before source) -> exit 1 (missing setActiveAvatar export / compact-baby assertions)
node tests/static.test.mjs  (before source) -> exit 1 (cost note count 3, expected 1)
```

Raw logs: `after-results.json`, `after-summary.txt`, `before-results.json`, `before-summary.txt`.

Screenshots viewed: `desktop-01-fresh.png`, `desktop-02-creator-from-connect.png`, `desktop-03-connect-account.png`, `desktop-04-creator.png`, `desktop-05-blocked-storage.png`, `desktop-06-city-notebook.png` (Terraced Stone Villa notebook open), `mobile-01-fresh.png`, `mobile-02-creator-from-connect.png`, `mobile-04-creator.png`, `mobile-05-blocked-storage.png`. Mobile and desktop cards fit, no horizontal overflow; topbar shows name + Connect + New avatar without overlap.

## What was not run

- No physical mobile device test; mobile checks use Chromium viewport emulation at 390x844.
- No Safari or Firefox run; headless Chromium only.
- No screen-reader or contrast (axe/WCAG) pass.
- No performance trace / paint isolation for the modal; only handler write counts and time were measured.
- No memory/GC measurement after repeated open/close; listener count was measured.
- No separate browser test of a throwing `setItem` with a working getter (unit test covers it); browser test covers a blocked `localStorage` getter.
- Did not test `main` or `build/sandbox-1a` beyond reading; did not touch them.

## Residual risks

- Focus restore only works when the opener had focus before the modal opened (real mouse/keyboard clicks focus buttons; programmatic `.click()` without focus does not).
- The single cost-note node is moved in the DOM between the avatar modal and the connect account step by `placeCostNote`; if new modal markup is added later, its anchor must exist or the note stays in the previous modal.
- Keeping Connect visible adds a third topbar chip; at 390px it wraps and was checked without overflow, but longer avatar names (up to 24 chars) may wrap further on very narrow screens.
- Trait help is rendered by JS from `PERSONALITY_TRAITS`; without JS the modals do not work anyway, but the help text would be absent.
- The full headless city check was slow on desktop software WebGL (~18s spiral); `tests/browser_check.py` allows 30s for notebook open on desktop. On a real GPU it is faster.
- If a storage write fails during chip switching, the active avatar changes in memory and an error is shown, but the switch is not persisted.

## One next action and its gate

**Next action:** Ask Max to review `fix/sandbox-1a` and open a pull request from `fix/sandbox-1a` to `main` (do not merge without his approval).

**Gate:** all of `npm test` passes, `tests/browser_check.py --root .` reports 0 failed checks at desktop and mobile, and Max approves the diff. Only then merge to `main`; do not touch `build/sandbox-1a`.
