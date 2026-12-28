# Handoff - sandbox-1b-1 identity and records

## Outcome and state

- **State:** complete; Node tests and browser checks are green on the branch; branch pushed.
- **Outcome:** defect D-1 is fixed; the ID card drawer, birth certificate scroll, relationship tree and multi-avatar copy are in; the 8-tier aging ladder is stored as unshipped data with a task-only agent gate input. No tier progression was built, by design.
- **Branch:** `build/sandbox-1b-1`, created from `main` (`8dfc8d0`, the merged sandbox-1a fix work).
- **Base:** `8dfc8d0d09160483b8084c4e74d9c6b164d61d78`.
- **Code and test commit:** `57185d430293abaf5fad7f459c6a180e22a96fbd` - "Add avatar records, ID card, birth certificate, relationship tree and aging data".
- **Handoff commit:** this file is added in the next commit on the same branch, so the branch tip is one commit after `57185d4`.
- **Untouched:** `main` was not changed or pushed; nothing was deployed. The city, houses, buildings, interiors, real-estate sections, `app.js`, `js/registry.js`, `js/registry-ui.js`, README and the pass-1A creator layout and previews were not edited or hidden. `tests/avatar.test.mjs` has no content change.

## What was built

1. **D-1 (chip switch focus):** `renderSwitcher` now rebuilds the chips only when the avatar set changes. When only the active id changes it updates `aria-pressed` in place, so the focused chip stays in the DOM. `selectAvatar` then focuses the chosen chip (or the name field if the chip is not there). Verified that a click and the Enter key both land focus on the chosen chip and that 10 Tabs stay inside `#avatar-modal`.
2. **ID card drawer:** shown from an existing avatar via "ID card". Shows name, date of birth, provider, design summary, issued-in city (`Tiffany's City`) and record id, with the baby SVG portrait. DOB is derived only from the stored `createdAt` in UTC; missing or bad values show "Not recorded"; there is no second clock. Right-side drawer at 1440x900, full-width drawer at 390x844.
3. **Birth certificate scroll:** same stored record rendered as a pastel paper scroll with two rolls and a breakdown of name, DOB, stage (`Baby`, or `Unknown stage` when invalid), proportions (`Head ×1.55 · Body ×0.62 · Eyes ×1.35 · Limbs ×0.70`), provider and record id. No images, fonts or libraries added.
4. **Aging ladder data:** `js/aging.js` holds the 8 criteria tiers (infant to elder) as frozen text and milestone definitions, load-time completeness checks, `getAgingTier(id)` (throws on missing/unknown tier, no fallback) and `getAgentGateInput(id, { task, verifierFeedback })`, which returns only `{ task, verifierFeedback }`. The file is not loaded by `index.html` and is not imported by any browser module. No progression code.
5. **Relationship tree:** built from stored records only. Each avatar card shows Creator, Parent and Caregiver; any relation that is not stored shows "Not known". Current avatars store no relations, so two saved avatars show 6 "Not known" rows and 0 links. Optional stored `relations: { parentId, caregiverId }` is kept only when it points at another avatar kept in the same store; self links, unknown targets, junk fields and parent cycles are dropped. Links are drawn as nested HTML/CSS branches.
6. **Multi-avatar copy:** the single `#cost-note` now reads: "Each extra avatar costs more compute and care time that could go to another agent; surplus capacity is donated to other agents. This prototype charges nothing and has no billing." It appears once in the page and is shown in the creator (new extra avatar) and in the connect account step.

## Changed paths

| Path | Change |
| --- | --- |
| `js/records.js` | New pure module: DOB from `createdAt`, provider/design summaries, ID card, certificate rows, proportions summary, relationship tree. |
| `js/aging.js` | New data-only module: 8 tiers, rule text, frozen ladder checks, `getAgingTier`, `getAgentGateInput`. Not loaded by the page. |
| `js/avatar.js` | Optional stored `relations` (`parentId`, `caregiverId`) validated and pruned against the kept avatars; records without relations keep the pass-1A shape. |
| `js/avatar-ui.js` | D-1 fix, focus stack for nested record dialogs, record action buttons, ID card/certificate/tree rendering and wiring, shared `el` helper, `providerLabel` moved to `records.js`. |
| `index.html` | New cost-note copy (still one element); record action buttons; three record dialogs after the connect modal. |
| `styles.css` | `.record-actions[hidden]` hide rule; drawer, ID card, certificate scroll, relationship tree styles; mobile tweaks. No unused classes added (checked each new class against HTML/JS). |
| `package.json` | `npm test` also runs `tests/records.test.mjs` and `tests/aging.test.mjs`. |
| `tests/records.test.mjs` | New Node tests for DOB, summaries, ID card, certificate, relations and tree, stored shape, no ladder data in records. |
| `tests/aging.test.mjs` | New Node tests for the 8 tiers in order, rule, fail-closed lookup, task-only agent input, data-only module. |
| `tests/static.test.mjs` | New checks for record markup, D-1 code shape, cost copy, no aging module in the page or its imports, no tier strings in shipped page files, no console output. |
| `tests/browser_check.py` | D-1 focus checks, new `run_records_checks` group for ID card, certificate, tree, copy, tier-leak checks, console/request capture; runs at 1440x900 and 390x844. |
| `docs/tasks/sandbox-1b-1/handoff.md` | This handoff. |

## Decisions

- **DOB formatting:** manual UTC month names (no `Intl`, no locale, no current clock) so Node and browsers show the same date. `buildIdCard`, `buildCertificate`, `dateOfBirth` and the tree builder take no clock or `now` argument.
- **Fail closed:** invalid stage (including prototype keys like `constructor`) shows `Unknown stage`; bad proportions/provider/design show `Not recorded`; missing DOB shows `Not recorded`; tree lookups reject unknown ids, self links, duplicate ids and cycles.
- **Relations stay honest:** the UI has no control that writes a parent or caregiver, so saved avatars never get an invented link. `relations` exists in the data layer only so a later pass can store real links and the tree can show them. Creator is never stored and always shows "Not known".
- **Record views reuse pass-1A modal behaviour:** each record view is an `.onboarding-layer` dialog; `modalLayers` is ordered topmost first for Escape; a focus stack keeps nested close returning focus to the opener (record view -> record button -> avatar panel -> topbar opener). Background siblings are made `inert` as before.
- **Aging ladder stays out of the page:** no script tag, no import, no DOM, no console, no network request, no stored record fields. This is enforced by static and browser checks.
- **Copy:** the old cost note was replaced in place; no second note was added. Agent cost is stated as compute and care time; surplus capacity is donated to other agents; still no billing.

## Commands and results (on `build/sandbox-1b-1`, commit `57185d4`)

```text
node --check js/avatar.js             -> exit 0
node --check js/avatar-ui.js          -> exit 0
node --check js/records.js            -> exit 0
node --check js/aging.js              -> exit 0
node tests/registry.test.mjs          -> "audit regression tests pass"; "worker C tests pass: 5395 checks, 0 known bugs marked xfail"; exit 0
node tests/avatar.test.mjs            -> "all avatar tests pass"; exit 0
node tests/records.test.mjs           -> "all records tests pass"; exit 0
node tests/aging.test.mjs             -> "all aging tests pass"; exit 0
node tests/static.test.mjs            -> "all static checks pass"; exit 0
npm test                              -> exit 0 (all five suites above)
```

Browser check (Python Playwright venv at `C:/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe`, headless Chromium, external requests blocked, one run at a time):

```text
python tests/browser_check.py --root . --shots <temp>/tc-1b1-shots
  -> 117/117 checks passed, exit 0, no page errors.
     1440x900 and 390x844, including:
     - pass-1A flows: focus traps, inert, Escape after blur, focus restore, Connect reachable,
       chip switch persisted, 10 open/close cycles add 0 click listeners, blocked localStorage,
       100 slider events write 0 SVGs, 10 name events write 0 SVGs, design selects rebuild 2 SVGs,
       5 trait help paragraphs, city entry, notebook, property search A1, Escape closes notebook.
     - D-1: click switch focus on chosen chip; Tab after switch stays in #avatar-modal;
       Enter on a chip switches and focus lands on that chip (both viewports).
     - Record buttons visible for an existing avatar; ID card drawer opens, fits viewport, shows name,
       derived DOB (matches stored createdAt UTC), provider, design, "Issued in" city; Tab/Shift+Tab trapped;
       Escape closes and returns focus to its button while avatar modal stays open and non-inert.
     - Birth certificate scroll: 2 rolls, labels Name/Date of birth/Stage/Proportions/Provider/Record ID,
       values Baby, times 1.55/0.62/1.35/0.70, record id; fits both viewports; Tab trapped; Escape restores focus.
     - Relationship tree: 2 cards (Marina, Pico), 6 "Not known" rows, 0 .rel-children links, note says links
       are not stored; fits both viewports; Tab trapped; Escape restores focus.
     - Creator and connect account step show the single cost note with the donated-capacity copy.
     - No tier marker strings in rendered page text, DOM, console output, network requests or localStorage;
       no aging/tier globals on window.

Screenshots viewed (17 written under the temp shots folder; not committed):
  desktop-07-id-card.png, desktop-08-birth-certificate.png, desktop-09-relationships.png,
  mobile-07-id-card.png, mobile-08-birth-certificate.png, mobile-09-relationships.png.
  All readable at both viewports; no horizontal overflow; the three record buttons wrap cleanly on mobile.
```

Before-tree evidence (`git archive main` = `8dfc8d0` copied to temp, new tests copied in):

```text
node tests/records.test.mjs  (before) -> exit 1 (js/records.js does not exist)
node tests/aging.test.mjs    (before) -> exit 1 (js/aging.js does not exist)
node tests/static.test.mjs   (before) -> exit 1 (js/records.js missing)
node tests/avatar.test.mjs   (before) -> "all avatar tests pass"; exit 0 (no behaviour change to old rules)
python tests/browser_check.py --root <before> --shots <temp>/tc-1b1-before-shots
  -> 75/94 checks passed, 19 failed, exit 1.
     New-check failures: D-1 chip focus (BODY after click) on desktop and mobile; Enter on chip focus (D-1)
     on both; record buttons missing; ID card open/text/Tab/Escape checks on both.
     The records group stops at the first missing modal on the before tree, so total is 94 not 117.
     Two city checks also failed/timed out on the before copy under software WebGL load; the same city
     checks pass on the branch, so that is an environment effect, not a pass-1B-1 result.
```

Deliberate-break evidence (temp copies of the branch):

```text
A: records.js dateOfBirth uses `new Date()` instead of createdAt
   node tests/records.test.mjs -> exit 1, "AssertionError: DOB uses UTC, not local time"
B: records.js tree injects a parent link when none is stored
   node tests/records.test.mjs -> exit 1, "AssertionError: no links are invented between avatars in the same browser"
C: aging.js getAgingTier falls back to tier 1 and getAgentGateInput adds the tier name
   node tests/aging.test.mjs -> exit 1, "AssertionError: Missing expected exception: missing tier fails closed"
D: index.html loads js/aging.js
   node tests/static.test.mjs -> exit 1, "AssertionError: index.html does not load or mention the aging ladder"
```

Performance: the pass-1A slider check is unchanged and passed again on both viewports (100 slider events -> 0 preview SVG writes, 0 chars; 10 name events -> 0 writes). Exact milliseconds were not re-measured in this pass.

## What was not run

- No Firefox or Safari run; headless Chromium only.
- No physical phone; mobile checks use Chromium viewport emulation at 390x844.
- No screen-reader, axe or contrast audit.
- No timing benchmark beyond the 0-SVG-writes slider check; no memory measurement.
- Did not seed stored relations through the browser UI (the UI never writes relations); that path is covered by Node tests only.
- Did not re-run the pass-1A before/after comparison; only the new checks were run on the before tree.

## Residual risks

- The relationship tree shows all "Not known" for UI-created avatars until a later pass stores real links. The `relations` field is dormant in normal use; the data layer and tests already support it.
- The before-tree records group aborts at the first missing modal, so its total check count (94) is lower than the branch count (117).
- The focus stack assumes dialogs close topmost first. All wired paths do (record view, avatar panel, connect), but a future non-nested path that closes a lower layer would pop the wrong opener.
- The ID card portrait builds one SVG when the drawer opens; it is not on the slider or name input path, so per-input cost is unchanged.
- A record with hand-seeded `relations` keeps them through an edit in the avatar panel, but there is no UI to remove or set them yet.
- At 390px the avatar panel is taller with the record button row; it scrolls inside the dialog and no horizontal overflow was measured.

## One next action and its gate

**Next action:** Max (or the next agent) reviews `build/sandbox-1b-1` and opens a pull request from `build/sandbox-1b-1` to `main`. Do not push `main` or deploy without approval. Tier progression is intentionally not implemented; that is the next pass after review.

**Gate:** `npm test` exits 0, `tests/browser_check.py --root .` reports 117/117 at 1440x900 and 390x844 with 0 page errors on the branch tip, and Max approves the diff. Only then merge to `main`.
