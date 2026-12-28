# Handoff - sandbox-1b-2 creator redesign

## Outcome and state

- **State:** complete. Node tests and the browser check are green on the branch. The code commit is on `build/sandbox-1b-2`; this handoff is the next commit on the same branch.
- **Outcome:** one combined top-left onboarding button opens one panel that holds both avatar creation and agent connect. The sky control moved into the timeline drawer and still returns to the sky. The creator has a live blocky 3D preview of an adult and baby that matches the property guide look, with a static blocky fallback when WebGL is absent. The personality sliders are gone. Twelve hobby and interest toggle buttons replace them, with a hard cap of 6, a live "N of 6 chosen" counter, plain id storage as `interests`, and picks shown on the ID card and birth certificate.
- **Branch:** `build/sandbox-1b-2`, created from `origin/build/sandbox-1b-1`.
- **Base:** `2f0bc4f050f48dbec5fb3df24010c5ea9d05ccd5` (pass 1B-1 handoff; 1B-1 code was `57185d4`).
- **Code and test commit:** `a50a0ba3894be3c8cb61128f6d2602cfa956849e` - "Redesign avatar creator: one panel, 3D preview, interest picks".
- **Handoff commit:** this file is added in the next commit on the same branch.
- **Untouched:** `main` was not changed or pushed; nothing was deployed. The city, houses, buildings, interiors, real-estate sections, `js/interior.js`, `js/registry.js`, `js/registry-ui.js`, `js/aging.js` and the README were not edited. In `app.js` only the sky button lookup id changed (`back-to-sky-btn` -> `sky-return-btn`); the existing `triggerAscend()` path does the work. Pass 1B-1 behaviour (D-1 focus fix, ID card drawer, birth certificate, relationship tree, aging data, cost copy) is kept and re-checked.

## What was built

1. **One combined button, one panel.**
   - `#onboarding-bar` holds one button, `#avatar-open-btn`. On fresh load it reads "Create avatar & connect agent"; after a save it shows the active avatar name (pass 1A behaviour). It keeps the existing onboarding pill style and top-left place. `#agent-connect-btn` and the bar copy of `#avatar-new-btn` are removed from the bar.
   - `#avatar-modal` is the one panel. A small switch (`#panel-avatar-btn` / `#panel-connect-btn`, `aria-pressed`) shows `#avatar-panel` (creator, cost note, switcher, `+ New avatar`, record buttons, form) or `#connect-panel` (disclaimer step and account step). `#connect-modal` and `#connect-close-btn` are gone. `modalLayers` now ends at `avatarModal`.
   - The sky control `#sky-return-btn` ("Return to sky") sits in the top bar of `#timeline-sheet`, next to Close, always on screen at both viewports. `#back-to-sky-btn` is removed from `#city-nav`.
2. **Blocky 3D preview (`js/avatar-3d.js`, new).**
   - `createAvatarPreview(mount)` reuses the page's global `THREE` (r147) and builds one `WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })` on the first panel open. The canvas id is `avatar-3d-canvas`.
   - Figures are built from cached boxes, low-poly spheres, cylinder, torus and half-torus geometry with `MeshStandardMaterial({ flatShading: true })`. Two figures stand on the stage: adult at x -0.74 and baby at x +0.78 using `BABY_PROPORTIONS`. Look matches `createGuideFigure`: jacket with lapels, collar, shirt, buttons, belt, brass buckle, shoes, lanyard badge, rolled plan in the bent right arm, hair styles (short, bob, long, bun, curly, bald), glasses (round, square, half-moon). Fixed guide shades: belt `0x211914`, brass `0xb09665`, shoe `0x38281c`, feature `0x2b2420`, mouth `0x9c6e5c`, lanyard `0x3f4c44`, roll `0xeae4d6`.
   - Lights copy the interior recipe (hemisphere `0xdce4ea`/`0x3b352d`, warm key `0xfff0d4`, cool fill `0xc2d0dc`). Motion is one gentle idle turn (`sin(t * 0.0008) * 0.28`).
   - `update(design)` rebuilds figures only when a design field changes; geometry and material caches are shared. The rAF loop runs only while the panel is open and on the avatar view; `stop()` cancels it on close, on Escape, on backdrop click, and on switching to the connect view. Closing and reopening reuses the same renderer. A small WebGL probe runs before `new THREE.WebGLRenderer`, so a browser without WebGL does not get a renderer error from the creator.
   - `createBlockyAvatarSvg(design, stage)` is a DOM-free blocky `<rect>` SVG in the same palette. It is used for the no-WebGL fallback (two figures plus the note "3D preview is not available in this browser. Showing a flat preview.") and for the ID card portrait. The old smooth SVG builder (`buildAvatarSvg`, `hairLayers`, `glassesLayer`) is deleted from `js/avatar-ui.js`.
3. **Sliders removed.** `PERSONALITY_TRAITS`, `clampPersonality`, `PERSONALITY_*`, `personality` record field, `.avatar-traits`/`.avatar-trait`/`.trait-help` markup and CSS, slider handlers, and trait tests are all gone. Old stored `personality` values are ignored on read.
4. **Hobby and interest toggles (`js/interests.js`, new).**
   - One frozen data list `INTERESTS` with 12 entries: building, repair, growing-food, care, teaching, research, music, art, trade, exploring, governing, sailing. `INTEREST_LIMIT = 6`.
   - `normalizeInterests` drops unknown ids, duplicates and non-strings, and cuts to 6; non-array input gives `[]`. `toggleInterest` returns `{ interests, changed, limitReached }`; the seventh pick does nothing and sets `limitReached`.
   - UI: `#interest-list` holds 12 `<button type="button">` toggles with `aria-pressed`, pastel fill when pressed, visible focus ring, Space/Enter toggle. `#interest-status` is a `role="status" aria-live="polite"` line that reads "N of 6 chosen"; on a full list it reads "Limit reached: 6 of 6 chosen." in a stronger colour. Removing a pick frees a slot.
   - One short line: "These picks decide what your avatar learns to do. Choose up to 6."
   - Saved on the record as `interests: ["music", "art", ...]`, validated on read and write through `createAvatar` / `normalizeStoredAvatar`. Old records without `interests` load with `[]` and show "None chosen", with no migration error.
   - Shown as an "Interests" row on the ID card and on the birth certificate (between Provider and Record ID).
5. **Keyboard and focus:** full Tab order inside the single panel and its two views, Tab trap and focus restore unchanged, Escape closes the top layer and returns focus to `#avatar-open-btn`; the interest toggles keep focus after Space or Enter.

## Changed paths (code commit `a50a0ba`)

| Path | Change |
| --- | --- |
| `js/interests.js` | New pure module: `INTEREST_LIMIT`, frozen `INTERESTS` (12), `isInterestId`, `normalizeInterests`, `toggleInterest`, `interestLabels`. No DOM, storage or clock. |
| `js/avatar-3d.js` | New module: `createAvatarPreview` (one WebGL renderer, guide look, start/stop/update), `createBlockyAvatarSvg` fallback and portrait, WebGL probe. |
| `js/avatar.js` | Personality removed; `interests` added to `createAvatar` and `normalizeStoredAvatar`; old records and old `personality` values ignored. |
| `js/records.js` | `NO_INTERESTS`, `interestsSummary`; `buildIdCard().interests`; certificate row "Interests". |
| `js/avatar-ui.js` | Single panel with view switch, combined button text, lazily created preview with start/stop lifecycle, interest toggle list and counter, blocky ID card portrait, old SVG builder and slider code removed. |
| `index.html` | One button in `#onboarding-bar`; `+ New avatar` moved inside the panel; panel switch and both views in `#avatar-modal`; `#connect-modal` removed; sky nav button removed and `#sky-return-btn` added to the timeline top bar; 3D stage with fallback and note; interests fieldset; disclaimer copy now says "interests". |
| `styles.css` | Slider and old preview CSS removed; panel switch, 3D stage, fallback, captions, interest buttons/status, `.timeline-top-actions`, focus rules; `[hidden]` rules extended. |
| `app.js` | One line: `getElementById('sky-return-btn')` instead of `back-to-sky-btn`. |
| `package.json` | `npm test` also runs `tests/interests.test.mjs`. |
| `tests/interests.test.mjs` | New Node tests: data list, cap 6, validation, toggling, labels, blocky SVG fallback and no-THREE path. |
| `tests/avatar.test.mjs` | Personality tests removed; interests cap/validation, round trip, hostile and old-record tests added. |
| `tests/records.test.mjs` | `personality` args replaced with `interests`; summary, ID card and certificate picks tests added; old record shows "None chosen". |
| `tests/static.test.mjs` | New checks for combined button, old buttons and slider leftovers gone, sky control in timeline and `app.js` wiring, interest data file and copy, 3D module shape and palette, no new libraries/dependencies, no console or mission wording. |
| `docs/tasks/sandbox-1b-2/screenshots/` | 23 JPEG screenshots at 1440x900 and 390x844 (kept in this commit). |
| `docs/tasks/sandbox-1b-2/handoff.md` | This handoff (next commit). |

## Decisions

- **Sky button conflict in the brief:** the only "Sky" control in the before tree was `#back-to-sky-btn`, a top-right city-nav link (visible only in the city phase), not a top-left fresh-load button. The combined onboarding button takes the top-left place and style of the existing onboarding pill, which is visible on fresh load. The sky control keeps its job ("Return to sky") in the existing timeline drawer top bar, at both viewports in view without scrolling. If Max meant a different top-left sky button, that control was not in this tree.
- **`+ New avatar` moved inside the panel** so the bar holds exactly one button.
- **Interests are plain ids from one data file**, with labels only in `js/interests.js`; the page does not duplicate the labels. The module rejects non-string, unknown, duplicate and over-cap values on both write and read.
- **3D cost control:** one renderer per page, created lazily and once; geometry and materials cached and shared; figures rebuilt only when a design field changes; rendering stops on close, Escape, backdrop click and connect view; no new libraries or assets; preview shading reuses guide colour values and light recipe.
- **No-WebGL path:** a probe checks `webgl2`/`webgl` and releases the probe context before `THREE.WebGLRenderer` is touched; when absent the stage swaps to two blocky SVGs and a one-line note. The creator, saving, ID card and certificate still work.
- **Old records:** no migration step. `normalizeInterests(undefined)` gives `[]`; old `personality` fields are dropped on read.
- **Test environment:** the browser check now launches headless Chromium with `--use-angle=d3d11 --enable-gpu`. Without it, software GL on this machine throttled the city scene to about 3 fps and made unrelated city timings flaky. City notebook waits were raised to 90 s for the same reason. No city code changed.
- **Forced no-WebGL run:** the city scene itself logs its missing-context errors when WebGL is forced off. The fallback check ignores only errors containing "WebGL context" and still fails on any other page error.

## Commands and results (on `build/sandbox-1b-2`, code commit `a50a0ba`)

```text
node --check js/interests.js    -> exit 0
node --check js/avatar-3d.js    -> exit 0
node --check js/avatar.js       -> exit 0
node --check js/records.js      -> exit 0
node --check js/avatar-ui.js    -> exit 0
npm test                        -> exit 0
  all registry tests pass / deep model tests pass / audit regression tests pass
  worker C tests pass: 5395 checks, 0 known bugs marked xfail
  all avatar tests pass
  all records tests pass
  all aging tests pass
  all interest tests pass
  all static checks pass
```

Browser check (venv `/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe`, headless Chromium with GPU flags, external requests blocked, one run at a time, run from the repo root):

```text
python tests/browser_check.py --shots C:/Users/imgay/Projects/agent-server/merge-sandbox-1a/docs/tasks/sandbox-1b-2/screenshots
  -> 155/155 checks passed, exit 0, no page errors at 1440x900 and 390x844.
```

New coverage in the check (both viewports unless noted):
- fresh load: one combined top-left button with the plain text; old `#agent-connect-btn`, `#back-to-sky-btn`, `#connect-modal`, `#connect-close-btn` absent; `+ New avatar` hidden and outside the bar; no overflow;
- focus trap, inert background and Escape focus restore on the single panel for the avatar view and the connect view; Cancel and Save both return focus to `#avatar-open-btn`;
- connect -> avatar view still pre-fills the name and provider; cost note appears once, only for an extra avatar, in the panel and in the connect account step; chip switch (click and Enter) still focuses the chosen chip (D-1); 10 open/close cycles add 0 click listeners; blocked storage still opens the panel and its connect view;
- 3D preview: canvas present and sized (desktop 760x278, mobile 330x185), one extra WebGL context, fallback hidden, note hidden; the page keeps rendering while open; closing stops all preview renders (0 after close); reopening reuses the same renderer (still 1 context); two design changes trigger new renders with 0 SVG writes; 100 interest taps and 100 name events write 0 SVGs;
- frame cost: measured over 1 s each run. Final run: desktop 57 frames in 1.01 s (56.5 fps), mean preview render 0.600 ms, max 27.6 ms; mobile 61 frames in 1.01 s (60.2 fps), mean 0.539 ms, max 16.0 ms. Earlier runs of the same check: desktop 56.0-58.7 fps, mean 0.571-0.600 ms, max 18.8-27.6 ms; mobile 59.5-60.2 fps, mean 0.498-0.539 ms, max 16.0-20.3 ms. "Mean" is the time inside `WebGLRenderer.render` for the preview canvas; the single max outlier is the first frame (shader compile);
- interests: 12 toggle buttons, none pressed, "0 of 6 chosen", 0 range inputs and 0 slider elements; the one short line mentions learning and 6; Space and Enter toggle the focused button and keep focus; 6 picks give "6 of 6 chosen", the 7th tap does nothing and shows "Limit reached: 6 of 6 chosen."; removing a pick frees a slot; saved record has 6 plain string ids and no `personality` key; ID card and certificate both show the picks;
- no WebGL (init script returns null for webgl/webgl2): no 3D canvas, `#avatar-3d` hidden, fallback visible with 2 blocky SVGs, 68 rects and 2 ellipses (one shadow each), clear note shown; changing hair rebuilds the fallback; saving still works and stores `["growing-food"]`;
- old record without `interests` (with old `personality` values): opens "0 of 6 chosen", no error, ID card shows "Interests: None chosen";
- records group still passes: ID card, birth certificate (labels now Name, Date of birth, Stage, Proportions, Provider, Interests, Record ID), relationship tree, no aging/tier text in page, DOM, console, network or storage;
- city group still passes: entry, field notebook (desktop), property search A1, and "Return to sky" in the timeline drawer is on screen, closes the drawer and returns phase to sky/intro.

### Before-tree evidence (base `2f0bc4f`, new tests copied in)

```text
node tests/interests.test.mjs   -> exit 1 (js/interests.js not found)
node tests/avatar.test.mjs      -> exit 1 (AssertionError: interests are validated, deduplicated and capped at 6)
node tests/records.test.mjs     -> exit 1 (records.js has no export NO_INTERESTS)
node tests/static.test.mjs      -> exit 1 (js/interests.js not found)
python tests/browser_check.py --root <2f0bc4f copy>  -> exit 1, 45 PASS, FAIL list includes:
  both viewports: combined button (barButtons 3, text "Create your avatar", old controls present);
  records: picks stored (marina/pico have no interests), ID card and certificate missing the Interests row;
  city: sky control in the timeline drawer absent;
  fallback and old-record groups: no #interest-list / #avatar-fallback elements.
```

### Deliberate breaks (copies of the worktree)

```text
INTERESTS cap changed 6 -> 7:
  node tests/interests.test.mjs -> AssertionError: 7 == 6
  node tests/static.test.mjs    -> AssertionError: cap is 6
cancelAnimationFrame removed from preview stop():
  node tests/interests.test.mjs -> pass
  node tests/static.test.mjs    -> AssertionError: render loop is cancelled on stop
```

## Screenshots (kept in `docs/tasks/sandbox-1b-2/screenshots/`, reviewed)

- `desktop-01-fresh.jpg`, `mobile-01-fresh.jpg`: fresh sky scene, one top-left pill "CREATE AVATAR & CONNECT AGENT".
- `desktop-02-creator-from-connect.jpg`: combined panel after connect -> name pre-filled, panel switch on Avatar.
- `desktop-03-connect-account.jpg`: connect view in the same panel with the single cost note.
- `desktop-04-creator-3d.jpg`, `mobile-04-creator-3d.jpg`: blocky 3D adult and baby with rolled plan on the stage.
- `desktop-04b-creator-interests.jpg`, `mobile-04b-creator-interests.jpg`: 12 pastel interest toggles, 6 pressed, "6 of 6 chosen", the one short line.
- `desktop-10-creator-flat-fallback.jpg`, `mobile-10-creator-flat-fallback.jpg`: flat blocky fallback with curly hair and the note.
- `desktop-05-blocked-storage.jpg`, `mobile-05-blocked-storage.jpg`: clear save message when storage is blocked.
- `desktop-07-id-card.jpg`, `mobile-07-id-card.jpg`: ID card with blocky portrait and "Interests: Teaching, Research".
- `desktop-08-birth-certificate.jpg`, `mobile-08-birth-certificate.jpg`: certificate with the Interests row.
- `desktop-09-relationships.jpg`, `mobile-09-relationships.jpg`: relationship tree unchanged.
- `desktop-06-city-notebook.jpg`: city notebook (desktop only, as before).
- `desktop-11-timeline-sky.jpg`, `mobile-11-timeline-sky.jpg`: timeline drawer with "RETURN TO SKY" and "Close" at the top.

## Not run

- No real GPU-less phone, Safari or Firefox run; fallback was tested in headless Chromium with WebGL forced off.
- No real-world frame-rate measurement on low-end hardware; numbers come from this machine's GPU in headless Chromium.
- No screen-reader pass; `aria-pressed`, `role="status"` and live-region wiring are in place and checked in the DOM only.
- No push to `main` and no deploy (not asked).

## Residual risks

- The sky control is in the timeline drawer, not a top-left button, because the before tree had no top-left sky button (see Decisions). If Max expected the sky control to keep a top-left spot, that needs a new instruction.
- Max's brief says the combined button takes the exact place, size and style of the sky button. This build keeps the existing onboarding pill place and style instead; the two coordinates only differ if the sky button is meant to be the old `#back-to-sky-btn` (top-right, city only).
- Headless frame numbers depend on the GPU flags in the test. On a machine without hardware GL the check falls back to software rendering and may be slow.
- The creator card scrolls on mobile; the interests section sits below the form and needs a scroll.
- `js/avatar-3d.js` relies on `THREE` r147 behaviour (sphere/box/torus geometry names and `Object3D.clear`); a future THREE upgrade needs a re-run of the preview checks.
- The 3D figure is an approximation of `createGuideFigure`, not pixel-identical: proportions, shades, light recipe and parts match, but the baby reuses the same parts with `BABY_PROPORTIONS`.

## Next action with gate

One next step: get Max to look at `desktop-04-creator-3d.jpg`, `desktop-04b-creator-interests.jpg` and `desktop-11-timeline-sky.jpg` and confirm (a) the blocky 3D figures read as the property guide style, and (b) "Return to sky" in the timeline drawer is the right home for the sky control. Gate: his yes on both, plus a quick check on a phone if he wants the drawer position confirmed there. Only after that should this branch merge to `main` (not done here).
