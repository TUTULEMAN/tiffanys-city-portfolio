# Deploy record - sandbox-1a (merge and GitHub Pages deploy)

## Merge

- Fresh clone: `https://github.com/TUTULEMAN/tiffanys-city-portfolio` into `merge-sandbox-1a`, all branches fetched.
- `fix/sandbox-1a` was at `c6f9aaadf5a91d655a889361ca9f1646dfa1dd0b` (matches `c6f9aaa`).
- `main` before merge was `ed6fac9db9e00cf1e333bd2ebac9e7f3d621ba7b` and was an ancestor of `fix/sandbox-1a` (merge base = `ed6fac9`).
- Merge method: fast-forward, no squash (`git merge --ff-only origin/fix/sandbox-1a`), `ed6fac9..c6f9aaa`.
- Merge commit (main after merge): `c6f9aaadf5a91d655a889361ca9f1646dfa1dd0b`.
- Push: `ed6fac9..c6f9aaa  main -> main` succeeded.
- Remote main hash (GitHub API `commits/main` at check time): `c6f9aaadf5a91d655a889361ca9f1646dfa1dd0b`.
- This deploy record is added on `main` as a docs-only commit after the deploy check. It does not touch game, city, or frontend files.

## Deploy

- GitHub Pages config: `build_type: workflow`, source `main` `/`, URL `https://tutuleman.github.io/tiffanys-city-portfolio/`.
- Two workflows run on a push to `main` (both share the `pages` concurrency group):
  - Deploy static content to Pages - run `52226405250` - status `completed`, conclusion `success` - head SHA `c6f9aaa` - created `2026-12-28T04:44:55Z`, updated `2026-12-28T04:46:08Z` - https://github.com/TUTULEMAN/tiffanys-city-portfolio/actions/runs/52226405250
  - Deploy Jekyll with GitHub Pages dependencies preinstalled - run `52226405185` - status `completed`, conclusion `success` - head SHA `c6f9aaa` - created `2026-12-28T04:44:55Z`, updated `2026-12-28T04:45:47Z` - https://github.com/TUTULEMAN/tiffanys-city-portfolio/actions/runs/52226405185
- Live URL: https://tutuleman.github.io/tiffanys-city-portfolio/
- Live response at check time: HTTP 200, `Last-Modified: Mon, 28 Dec 2026 04:46:02 GMT`, `ETag: "6b31e98a-74bd"`.
- The Pages builds endpoint returned no entries because Pages deploys through Actions (workflow build type). The deploy commit is taken from the successful workflow run `headSha`, which matches the pushed main hash.

## Deploy build check (live files vs pushed main `c6f9aaa`)

Live files were downloaded with curl and compared by SHA-256 with the git blobs of `main` at `c6f9aaa`. All match byte-for-byte (the local worktree has CRLF line endings from `core.autocrlf=true`; the git blobs and live files are LF).

| File | SHA-256 (live = git blob at c6f9aaa) |
| --- | --- |
| `index.html` | `b50bac46de7431f76993cf69bd3b3d8a77e8ff5014d783630830efe70b82da0f` |
| `README.md` | `7ab00be21f04e5c1b57b879382c4e6a026468f337c9afea47b29eba772f2314a` |
| `js/avatar-ui.js` | `143852e228be82ecf090abb072b12c3973e58d5f9c0704f16be9b5ab9433a6d2` |
| `js/avatar.js` | `e2748f2b9cec0e2d066a7136cb11b922f0a12cb777cda1d139662921943db939` |
| `styles.css` | `9167120dce84bec545055f9e5a26fed1e31f165b1660443b9aa68b8f3b353f1d` |
| `app.js` | `435c245d6e1db305bf815629126f4c0a7133f1cf529c8311631c3a2a6aff2b8a` |

- Live `<title>` is `Tiffany's City, a public AI sandbox` (the new build).
- Live `index.html` contains `#onboarding-bar`, "Create your avatar", "Connect your agent", `#avatar-modal`, and `#connect-modal`.
- Live `README.md` has `# Tiffany's City`, the new lead ("A public sandbox to discover breakthroughs in non-generative AI and toward AGI."), and `## Avatar and onboarding prototype (pass 1A)`.
- The live build is the right build. No old build was served; no extra build cycle was needed.

## Live browser checks

- Tool: headless Chromium (Playwright 1.66.1, Python) against the live URL. Fresh browser context (empty storage) per flow and per viewport.
- Viewports: `1440x900` and `390x844`.
- Result: **31/31 checks passed, 0 failed**.
- Console errors and page errors: none recorded at either viewport (flows and city contexts).
- Full machine-readable results: `docs/tasks/sandbox-1a/deploy-live-results.json`.

| Check | Desktop 1440x900 | Mobile 390x844 |
| --- | --- | --- |
| Fresh load returns 200 | PASS | PASS |
| "Create your avatar" visible top-left on fresh load | PASS | PASS |
| "Connect your agent" visible top-left on fresh load | PASS | PASS |
| Fresh storage empty | PASS | PASS |
| Creator opens with adult/baby SVG previews, name field, 5 sliders | PASS | PASS |
| Disclaimer blocks Continue until "I understand" is checked | PASS | PASS |
| Continue enables after the check | PASS | PASS |
| Demo providers GitHub and Google show | PASS | PASS |
| Save works; top-left button becomes "Marina"; stored | PASS | PASS |
| "Connect your agent" stays visible after save | PASS | PASS |
| City loads (enters city phase) | PASS | PASS |
| Building click opens the field notebook | PASS (Terraced Stone Villa at 850,450) | PASS (Atrium Commons Tower at 95,260) |
| No page errors | PASS | PASS |
| No console errors | PASS | PASS |
| Recorded console/page errors | none | none |

Note: the first mobile run tried three points that did not hit a building (the notebook stayed closed, no page or console error). A grid scan found building hits on the mobile camera; the mobile click point `(95,260)` opens the notebook (`Atrium Commons Tower`) and is used in the passing run.

## Screenshots

All screenshots are live captures from the deployed site at https://tutuleman.github.io/tiffanys-city-portfolio/ with fresh storage. Files are in `docs/tasks/sandbox-1a/deploy-screenshots/`. Manifest: `docs/tasks/sandbox-1a/deploy-screenshots.json`.

| File | Viewport | UTC time | URL | SHA-256 |
| --- | --- | --- | --- | --- |
| `desktop-1440-900-01-fresh.png` | 1440x900 | 2026-12-28T05:08:00Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `931bc6fad26e34774c26ded245a8cdc166a0e11bfe10cbbc81dc243d5833a8c2` |
| `desktop-1440-900-02-creator.png` | 1440x900 | 2026-12-28T05:08:10Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `6312552e1f0cef52533af7e56b78bfafd7d28b8ad64f33e1b00ee30b31412850` |
| `desktop-1440-900-03-city.png` | 1440x900 | 2026-12-28T05:09:42Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `8efd81f07e9b0574efeb47d617b975c8ec37064f92b9d790a6b61533c8ab09a4` |
| `mobile-390-844-01-fresh.png` | 390x844 | 2026-12-28T05:09:47Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `1986e44ec1390b4c0349bf8eef738a4baf2917ff1c49e26f9a56638fcf2159c8` |
| `mobile-390-844-02-creator.png` | 390x844 | 2026-12-28T05:09:50Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `3d28c25d2a6d28bbc582df087537120301537e4872ab03a1eef4ed4fb9f93b60` |
| `mobile-390-844-03-city.png` | 390x844 | 2026-12-28T05:10:27Z | https://tutuleman.github.io/tiffanys-city-portfolio/ | `f75d173bce1275e42c439e052c413a661bbc439e717368b631624a13c4eb2997` |

## What was not checked

- No real sign-in with GitHub or Google (the providers are demo choices by design).
- No blocked-storage run, focus-trap sweep, or performance timing in this deploy pass (covered earlier on the same commit by the branch checks).
- No real touch-screen gestures on mobile; mobile used mouse events at the 390x844 viewport.
- No browsers other than Chromium.
- No accessibility audit and no load-time measurement of the live site.
- No check of GitHub Pages CDN propagation beyond the single live response and file hashes above.

## Next action

Watch the next push to `main` (this deploy record commit) finish its Pages run, then confirm the live `<title>` and `README.md` still match the new `main` head.
