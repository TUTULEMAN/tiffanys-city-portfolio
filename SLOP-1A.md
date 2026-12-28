# SLOP-1A — Performance and slop audit of `build/sandbox-1a` (commit `ed99ceb`)

Auditor: performance/slop auditor, sandbox-1a swarm.
Base: `ed6fac9` (parent). Branch under audit: `build/sandbox-1a` @ `ed99ceb`.
Method: source read, `git show --numstat`, `git cat-file`, `gzip`, `wc`, Node tests, and headless Chromium (Playwright-core 1.66.1 + cached headless shell) against a local static server with external requests blocked. Before/after pages served from separate static servers. No project files were changed. No fixes applied.

## Measured numbers

### Size added by this branch (git blobs, LF, gzip -c)

| File | Before raw | After raw | Delta raw | Delta gzip | Lines added |
| --- | ---: | ---: | ---: | ---: | ---: |
| `index.html` | 21,494 | 31,393 | **+9,899** | +2,042 | 150 |
| `styles.css` | 39,144 | 47,135 | **+7,991** | +1,321 | 282 (61 rules) |
| `js/avatar-ui.js` | 0 | 20,963 | **+20,963** | +5,763 | 515 |
| `js/avatar.js` | 0 | 10,206 | **+10,206** | +3,564 | 275 |
| `app.js` | 84,066 | 84,223 | +157 | +30 | 2 |
| `package.json` | 0 | 320 | +320 | +219 | 9 |
| **Production total** (excl. `package.json`) | | | **+49,216** | **+12,720** | |
| `tests/avatar.test.mjs` + `tests/static.test.mjs` | 0 | 15,356 | +15,356 | — | 297 (not shipped) |

Local page load in headless Chromium (static server sends no compression):

- Resource decoded bytes: 991,115 → 1,031,505 (**+40,390**). With the HTML document: 1,012,609 → 1,062,898 (**+50,289**, ~+5.0%).
- DOM nodes after load: 335 → **487** (+152, +45%). The hidden modals are parsed and in the DOM on first paint.
- No new assets, no new fonts, no new network requests at load (only 2 new module scripts).

### Load timing, before vs after (headless, external blocked, fresh context, 5 runs)

| Metric | Before median (range) | After median (range) |
| --- | --- | --- |
| DCL | 2,286 ms (1,925–4,093) | 2,065 ms (1,958–4,512) |
| load | 2,286 ms (1,925–4,095) | 2,066 ms (1,959–4,515) |
| FCP | 736 ms (536–1,272) | 276 ms (188–692) |

Variance is larger than any branch effect. This does **not** show a page-load regression and does not show a branch speedup. Page-load impact is the added parse/eval of 31 KB of JS and 10 KB of HTML; not isolated in a trace (see Not measured).

### Input handler cost (headless, measured in page)

Opening the avatar modal: first click-to-render 60.7 ms; median 1.6 ms over 20 warm opens (min 1, max 6.2).
Each preview SVG is ~4,165 chars total: adult 1,984, baby 2,181.

| Input batch | Time | `innerHTML` writes | SVG chars rewritten |
| --- | ---: | ---: | ---: |
| 10 `input` events on name field | 6.2 ms | 20 | 37,950 |
| 10 `input` events on hair select | 4.8 ms | 20 | 39,092 |
| 51 `input` events on one personality slider | 19.7 ms | 102 | 193,545 |
| 100 `input` events on one personality slider | 41.9 ms | 200 | 389,900 |

- `nameChangesSvg: false`, `sliderChangesSvg: false`: verified in the page that name and personality do not change the SVG output. 6 of 13 form controls (name + 5 sliders) still rebuild both SVGs on every input event.
- No render-triggering loop or `setInterval` was added by this branch; the only new work is on open and on form input.

### Flow and storage checks (measured)

- Saving one avatar writes **692 bytes** to `localStorage`. `design` is 150 bytes; `baby` is 247 bytes (36% of the record) and repeats all 8 design fields.
- Connect flow: 0 network requests on open, 0 on demo provider click; no `type="password"`, `name="password"`, or `name="token"` fields. Checkbox "I understand" gates Continue; panel opens focused on `#connect-understand`.
- After the first avatar is saved, `#agent-connect-btn` is `hidden` and has no other entry point. The connect flow becomes unreachable.

### Modal text volume (from DOM innerText)

- Avatar modal: 1,160 chars, 32 labeled controls, 5 `trait-help` paragraphs, 2 `onboarding-hint` lines.
- Connect modal: 1,073 chars; cost-note sentence appears **3x** in the DOM; word "demo" appears **14x** in the page.

## Findings

### High

1. **`js/avatar-ui.js:465-470`, `js/avatar-ui.js:233-236` — Full SVG rebuild on every input event, including fields that cannot change the SVG.**
   Evidence: one `input` listener on the whole form calls `renderPreviews()`; `renderPreviews()` replaces `innerHTML` of both previews. 100 slider events = 200 writes and 389,900 chars of SVG rebuilt in 41.9 ms; 10 name keystrokes = 20 writes, 37,950 chars, 6.2 ms. Measured `nameChangesSvg: false` and `sliderChangesSvg: false`. Dragging one slider triggers this ~60x/s on a normal drag, for zero visual change.
   Suggested removal/simplification: only call `renderPreviews()` when a design field that affects the SVG changes (the 7 selects; or a whitelist of `[data-design-field]`). Update trait `<output>` text-only on slider input. Move the listener to the existing `data-trait` slider inputs or check `event.target.id`/tag before calling `renderPreviews()`.

2. **`index.html:362-450`, `js/avatar-ui.js:500-512` — Modal focus is not trapped, and Escape only works while focus is inside the layer.**
   Evidence: `aria-modal="true"` is set, but background is not `inert`/`aria-hidden` and there are **33 focusable elements outside** the open modal. Measured Tab sequence from the last modal button: `avatar-save-btn` → `BODY` → `avatar-open-btn` (background). With focus moved to `avatar-open-btn`, Escape left the modal open (`hidden: false`, active `avatar-open-btn`); the `keydown` listener is on the layer, so it never receives the event. Escape while focus is inside does close it (`hidden: true`).
   Suggested removal/simplification: add a keydown listener, trap Tab within the open card, set `inert` on the underlying topbar/main while a layer is open, and listen for Escape on `document` (or on the previously focused element) while open.

3. **`js/avatar-ui.js:377-397` — "Connect your agent" becomes unreachable after the first avatar.**
   Evidence: `renderTopbar()` sets `connectBtn.hidden = true` whenever an active avatar exists. Verified after saving one avatar: `#agent-connect-btn` hidden, `+ New avatar` is the only new entry. The onboarding disclaimer and demo provider flow can only be reached on a fresh browser.
   Suggested simplification: keep a way to reopen the connect flow (e.g. keep the Connect button, or add it to the switcher), or remove the separate entry point and fold the disclaimer into the creator.

### Medium

4. **`js/avatar-ui.js:301-341` — `openCreator()` copies `loadExistingIntoPanel()`, and the provider line is duplicated.**
   Evidence: `loadExistingIntoPanel` (301-311) and the existing branch of `openCreator` (325-330) repeat the same 5 assignments. `providerLine.textContent` template appears twice (318-321 and 338-341). `avatarTitle`/`avatarSaveBtn` strings are set in the same two branches.
   Suggested simplification: have `openCreator` call one `loadExistingIntoPanel(id)`-style helper; extract `setProviderLine(provider)`.

5. **`js/avatar.js:75-79` vs `index.html:414-434` — Dead `help` data duplicated in static HTML.**
   Evidence: `PERSONALITY_TRAITS[].help` is never read by UI or tests (`grep ".help"` finds no consumer in the avatar code); the same 5 sentences are hardcoded in `index.html` as `.trait-help`. That is 5 duplicate strings (~300 bytes) across JS and HTML.
   Suggested removal: delete the `help` field from `PERSONALITY_TRAITS`, or render the help text from it and delete the 5 HTML `<p>` elements. The UI already renders labels from the same array via select/`PERSONALITY_TRAITS`.

6. **`index.html:372, 466, 482` — The cost note is repeated 3 times, and the connect flow labels "demo" 14 times.**
   Evidence: cost-note sentence appears 3x in the DOM (`#avatar-cost-note`, disclaimer bullet 5, `#connect-cost-note`); template in `avatar-ui.js:319/340` adds a 4th "Demo sign-in" line; plus two `.demo-tag` chips (`index.html:485-486`), the "Prototype only" note (479), and the provider status text (`avatar-ui.js:496`). Connect modal is 1,073 chars and avatar modal 1,160 chars for a prototype that has no billing and no sign-in.
   Suggested simplification: keep the cost note in one place (one note string, shown when `avatars.length > 0`), drop the repeated `.demo-tag` chips or the repeated sentences. Remove the `onboarding-hint` filler "No two agents start the same..." (`index.html:410`) and the `onboarding-kicker` labels (`365`, `453`). Remove the `onboarding-rule` paragraph (`388-390`): the two `figcaption`s ("Adult design" / "Enters as a baby") already state it.

7. **`index.html:361-505` — 151 lines of static modal HTML parsed on every load, hidden until clicked.**
   Evidence: DOM nodes +152 (335 → 487) at load; avatar modal HTML alone is ~7 KB. Both modals are always in the DOM, with 3 `[hidden]` rules in CSS to hide them.
   Suggested simplification (optional): this is small in bytes, but the 5 repeated trait blocks (`index.html:413-435`) are 5 near-identical copies that `avatar-ui.js` could render from `PERSONALITY_TRAITS` in ~10 lines, cutting ~40 lines of HTML and removing the JS/HTML text duplication (finding 5). Keep the modals static if it costs too much JS; either way remove the duplicated trait markup.

8. **`js/avatar.js:145-161, 194-212` — Stored avatar keeps a full duplicate of the design inside `baby`.**
   Evidence: one saved avatar is 692 bytes; `baby` is 247 bytes and repeats the 8 `design` fields plus `proportions`. `normalizeStoredAvatar` re-derives `baby` on every load anyway, so the stored copy is never trusted.
   Suggested simplification: store only `{ stage: "baby", proportions }` or omit the stored baby and call `deriveBaby(design)` on read. Saves ~200 bytes per avatar in `localStorage`.

9. **`js/avatar-ui.js:281-298` — Avatar switcher rebuilds chip DOM and adds listeners on every open.**
   Evidence: 30 open/close cycles with 2 avatars caused +60 `addEventListener` calls (2 chip listeners per open); `replaceChildren()` detaches old chips, so this is churn, not a retained leak (old nodes are GC-eligible). No leak found: all other listeners are attached once in `init()`.
   Suggested simplification: use one delegated `click` listener on `#avatar-switcher` and set chip text/content only when the list changes. Also skip re-rendering the switcher when the avatar set has not changed.

### Low

10. **`js/avatar.js:6-12, 145-215` — Over-exported internals.** `AVATAR_NAME_MAX`, `STORE_VERSION`, `PERSONALITY_MIN`, `PERSONALITY_MAX`, `PERSONALITY_DEFAULT`, `DEMO_PROVIDERS`, `deriveBaby`, `normalizeProvider`, `normalizeStoredAvatar`, `emptyStore` are exported but only used inside `avatar.js` (some also by tests). Not dead (all referenced internally), but the exported surface is wider than needed. Remove `export` from internals not used by tests/UI, or accept the test surface.

11. **`styles.css:1710-1711` and `styles.css:1756` — Redundant hide rules.** `.onboarding-layer [hidden]` with `!important` overlaps `.onboarding-layer[hidden]`. Keep one `.onboarding-layer[hidden]` rule; the `.onboarding-bar [hidden]` rule is needed because `.onboarding-bar` sets `display: flex`.

12. **Style consistency (`styles.css:1700-1980`, `index.html:25-31`, `js/avatar-ui.js`).** New CSS adds BEM `--` modifiers (`onboarding-btn--ghost`, `avatar-field--name`, ...) that did not exist in `styles.css` before; existing compact selectors use plain kebab (`reg-*`, `interior-*`). New CSS adds 61 rules in 282 lines (avg line 27 chars vs 22 in the old file). New JS uses `getElementById` while `js/registry-ui.js` uses `querySelector`. All 33 new CSS class names are used (none unused). New transitions (`styles.css:1733`) have no `prefers-reduced-motion` guard (the existing file also has none; the branch follows that pattern). Low priority, but the BEM naming and expanded rule layout drift from the registry CSS beside it.

13. **Comment noise (`js/avatar.js:1-4, 109-111, 141-143, 164-165, 190-193`).** The same rules (fail closed, baby is always derived) are restated in 5 comment blocks and again in function names and tests. Trim to one comment per rule.

### Checked and clean (no finding)

- No dead files: the only new files are `js/avatar.js`, `js/avatar-ui.js`, `tests/avatar.test.mjs`, `tests/static.test.mjs`, `package.json`; all are used by the page or `npm test`.
- No unused CSS selectors in the new block: all 33 new classes (and `#connect-step-account`) are present in `index.html` or created in `js/avatar-ui.js`.
- No unused assets added; no new images or fonts.
- No unused DOM refs in `js/avatar-ui.js`: all 35 top-level refs are referenced more than once.
- No event listener leak found; switcher chip listeners are detached with their nodes (see finding 9 for churn).
- No forced synchronous layout in the new handlers: no `offsetHeight`/`getBoundingClientRect`/`clientWidth` reads after DOM writes; only `card.scrollTop = 0` in `showModal` (`avatar-ui.js:81`). Measured layout after input batches was 1.4–1.8 ms. No layout thrash found.
- Modal a11y basics are good: both dialogs have `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; close buttons have `aria-label`; sliders have labels and `<output>`; checkbox has a label; provider buttons use `aria-pressed` and a polite live status; focus returns to the opener on close when focus is inside (verified); no password/token fields; demo provider click sends 0 requests.
- `tests`: `npm test` passes (registry, avatar, static; 0 failures).

## Not measured

- No CDP/Playwright performance trace was captured for style recalc/paint during slider drag; only handler time and SVG bytes are measured. The handler does no layout reads, so no layout thrash is expected, but paint cost of 2 full SVG replacements per event was not isolated.
- Mobile/low-end device timings not measured (headless desktop Chromium only).
- Real network/font load timing not measured (external requests blocked for stable runs); Google Fonts load was not part of the before/after comparison.
- Screen-reader testing and color-contrast (axe/WCAG) were not run; a11y findings are DOM/focus measurements only.
- Visual review/screenshots of the two new modals were not done; the "noise" judgment is from DOM text counts and source.
- Memory/GC after repeated open/close was not measured; listener counts were.
- The `gzip -c` numbers are local approximations, not host/CDN compression.

## Top 5 to remove or simplify

1. Rebuild SVGs only when a design field changes; drop the work for name and the 5 sliders (`avatar-ui.js:465-470, 233-236`). Measured waste: 102 writes / 193,545 chars per 51 slider events.
2. Add a focus trap + document-level Escape + background `inert` for the two modals (`avatar-ui.js:500-512`, `index.html:361-450`). 33 background focusables and Escape breaks after focus leaves.
3. Merge the duplicated `openCreator` / `loadExistingIntoPanel` paths and provider-line template (`avatar-ui.js:301-341`).
4. Delete duplicated UI text: cost note 3x -> 1x, demo labels, filler hints/kickers, baby-rule paragraph; and delete the unused `PERSONALITY_TRAITS[].help` or render it from JS (`index.html:365, 388-390, 410, 414-434, 466, 482`; `avatar.js:75-79`).
5. Stop storing the duplicated `baby` design copy in `localStorage` (36% of each 692-byte record) and restore a path to the connect flow after the first avatar (`avatar.js:145-161, 194-212`; `avatar-ui.js:377-397`).
