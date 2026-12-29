import assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { roleLines } from "../js/roles.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const html = read("index.html");

// --- Every local script and stylesheet in index.html exists ---
const assets = [];
for (const match of html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) assets.push(match[1]);
for (const match of html.matchAll(/<link[^>]*\bhref="([^"]+)"/g)) {
  const href = match[1];
  if (href.startsWith("http") || href.startsWith("data:")) continue;
  assets.push(href);
}
assert.ok(assets.length > 0, "index.html lists local assets");
for (const asset of assets) {
  assert.ok(!asset.startsWith("/"), `asset path is relative: ${asset}`);
  assert.ok(existsSync(path.join(root, asset)), `index.html asset exists: ${asset}`);
}

// --- Core scripts still load (city stays live) ---
for (const required of [
  "vendor/three.min.js", "vendor/OrbitControls.js", "app.js",
  "js/buildings.js", "js/interior.js", "js/market-sim.js", "js/city-life.js", "js/registry-ui.js", "js/avatar-ui.js",
]) {
  assert.ok(assets.includes(required), `index.html still loads ${required}`);
}

// --- Module imports resolve to real files ---
for (const mod of ["js/avatar-ui.js", "js/registry-ui.js", "js/avatar.js", "js/records.js", "js/aging.js",
  "js/interests.js", "js/avatar-3d.js", "js/life.js", "js/roles-ui.js", "js/inert.js"]) {
  const source = read(mod);
  for (const match of source.matchAll(/from\s+"(\.[^"]+)"/g)) {
    const target = path.resolve(path.join(root, path.dirname(mod)), match[1]);
    assert.ok(existsSync(target), `${mod} import exists: ${match[1]}`);
  }
}

// --- Every element id read by avatar-ui.js exists in index.html ---
const uiSource = read("js/avatar-ui.js");
for (const match of uiSource.matchAll(/getElementById\("([^"]+)"\)/g)) {
  assert.ok(html.includes(`id="${match[1]}"`), `index.html has id="${match[1]}" used by avatar-ui.js`);
}
for (const id of [
  "avatar-open-btn", "onboarding-bar", "panel-avatar-btn", "panel-connect-btn", "avatar-panel", "connect-panel",
  "avatar-3d", "avatar-fallback", "avatar-preview-note", "interest-list", "interest-status", "sky-return-btn",
]) {
  assert.equal((html.match(new RegExp(`id="${id}"`, "g")) || []).length, 1, `index.html has one id="${id}"`);
}

// --- City frontend is not hidden or disabled ---
assert.ok(!/SHELVED_REAL_ESTATE|is-shelved|display:\s*none[^}]*topbar-nav/.test(html + read("styles.css") + read("app.js")),
  "no real-estate hide flag in page, styles, or app");
assert.ok(!existsSync(path.join(root, "SHELVED.md")), "no SHELVED.md file");
assert.ok(!existsSync(path.join(root, "js/config.js")), "no hide-flag config file");

// --- Connect flow stays simulated and never asks for secrets ---
assert.ok(html.includes('id="connect-understand"'), "disclaimer checkbox present");
assert.ok(/id="connect-continue-btn"[^>]*disabled/.test(html), "Continue starts disabled");
assert.ok(!/type="password"|name="password"|name="token"/i.test(html), "no password or token field in the page");
assert.ok(uiSource.includes("demo only") || html.includes("demo"), "simulated sign-in is labeled");

// --- In-world logic files do not mention the sandbox or AGI mission ---
for (const file of ["js/registry.js", "js/avatar.js"]) {
  assert.ok(!/\bAGI\b|sandbox/i.test(read(file)), `${file} does not tell in-world agents about the mission`);
}

// --- Regression: slop and bug fixes for pass 1A ---
const css = read("styles.css");
assert.equal((html.match(/Each extra avatar costs more/g) || []).length, 1, "cost note text appears once in the page");
assert.equal((html.match(/surplus capacity is donated to other agents/g) || []).length, 1, "multi-avatar cost copy appears once");
assert.ok(html.includes("costs more compute and care time that could go to another agent"), "cost copy is in agent terms");
assert.equal((html.match(/id="cost-note"/g) || []).length, 1, "one cost note element");
assert.ok(!html.includes("onboarding-kicker"), "no modal kickers in the page");
assert.ok(!html.includes("onboarding-rule"), "no redundant baby-rule paragraph");
assert.ok(!html.includes("No two agents start the same"), "no filler personality hint");
assert.equal((html.match(/demo-tag/g) || []).length, 0, "no repeated demo tags");
assert.ok(!css.includes("demo-tag") && !css.includes("onboarding-kicker") && !css.includes("onboarding-rule"), "no CSS rules for removed markup");
assert.ok(!/\.onboarding-layer\s+\[hidden\]/.test(css), "no redundant hide rule for modal descendants");
assert.ok(/document\.addEventListener\("keydown"/.test(uiSource), "document-level keydown listener closes modals");
const inertSource = read("js/inert.js");
assert.ok(/\.inert\s*=\s*true/.test(inertSource) && uiSource.includes("backgroundInert.set(layer)")
  && read("js/roles-ui.js").includes("councilInert.set(councilSheet)"),
  "background is made inert while a modal is open");
assert.ok(/event\.key === "Tab"/.test(uiSource), "Tab is trapped inside the open modal");
assert.ok(/data-avatar-id/.test(uiSource), "avatar switcher uses delegated chips");
assert.ok(/id="panel-connect-btn"/.test(html), "the connect job stays reachable inside the one panel");
assert.ok(/event\.key === "Enter"/.test(uiSource), "Enter in the connect name field continues");
assert.ok(/try\s*\{\s*return window\.localStorage/.test(uiSource), "localStorage getter is guarded");

// --- Pass 1B-1: identity and records ---
const recordsSource = read("js/records.js");
const agingSource = read("js/aging.js");
for (const file of ["js/records.js", "js/avatar.js"]) {
  assert.ok(!/\bAGI\b|sandbox/i.test(read(file)), `${file} does not tell in-world agents about the mission`);
}

// Records markup: entry buttons and three dialogs.
for (const id of [
  "record-actions", "open-id-card-btn", "open-certificate-btn", "open-tree-btn",
  "id-card-modal", "id-card-close-btn", "id-card-body",
  "certificate-modal", "certificate-close-btn", "certificate-body",
  "relationship-modal", "relationship-close-btn", "relationship-note", "relationship-body",
]) {
  assert.equal((html.match(new RegExp(`id="${id}"`, "g")) || []).length, 1, `index.html has one id="${id}"`);
}
assert.equal((html.match(/class="onboarding-layer/g) || []).length, 5, "one combined panel plus the record dialogs reuse the onboarding layer");
assert.ok(uiSource.includes("const modalLayers = [cityRecordModal, idCardModal, certificateModal, relationshipModal, avatarModal]"),
  "record dialogs join the focus trap and Escape stack");
assert.ok(uiSource.includes("const target = keepFocus ? null : focusStack.pop()"),
  "focus restore uses a stack so nested record views return to their opener");

// D-1 fix: switcher rebuilds only when the avatar set changes, and focus lands on the chosen chip.
assert.ok(!/const key = show \? `\$\{activeId\}/.test(uiSource), "switcher cache key no longer includes activeId");
assert.ok(/chip\.setAttribute\("aria-pressed", String\(chip\.dataset\.avatarId === activeId\)\)/.test(uiSource),
  "active chip updates aria-pressed in place");
assert.ok(/const chip = Array\.from\(avatarSwitcher\.querySelectorAll\("\[data-avatar-id\]"\)\)/.test(uiSource),
  "selectAvatar finds the chosen chip");
assert.ok(/\(chip \|\| nameInput\)\.focus\(/.test(uiSource), "selectAvatar moves focus to the chosen chip");

// Records logic: DOB only from createdAt; relations only from stored records; no invented links.
assert.ok(/export function dateOfBirth\(createdAt\)/.test(recordsSource), "DOB reads createdAt only");
assert.ok(!/Date\.now\(|new Date\(\)/.test(recordsSource), "records.js has no second clock");
assert.ok(recordsSource.includes("export const UNKNOWN_RELATION = \"Not known\""), "unknown relations have one label");
assert.ok(/export function buildRelationshipTree\(store\)/.test(recordsSource), "relationship tree is built from the store");
assert.equal((html.match(/Not known/g) || []).length, 0, "unknown relation copy is rendered by JS, not duplicated in HTML");

// Aging ladder data is not shipped to the page: no load, no import, no tier strings, no console output.
assert.ok(!/aging/i.test(html), "index.html does not load or mention the aging ladder");
assert.ok(!/aging\.js/.test(uiSource) && !/aging\.js/.test(recordsSource) && !/aging\.js/.test(read("js/avatar.js")),
  "no browser module imports js/aging.js");
const shippedPage = [html, css, uiSource, recordsSource, read("js/avatar.js"), read("js/life.js"), read("js/city-life.js")].join("\n");
const tierMarkers = [
  "Infant", "Toddler", "Adolescent", "Young adult", "Elder", "Grounded reflex", "Verified tool-making",
  "Long-horizon planning", "Certified finite search", "Combinatorial construction", "Algorithm discovery",
  "Open formal proof", "Grounded lab campaign", "AGING_TIERS", "getAgingTier", "getAgentGateInput",
];
for (const marker of tierMarkers) {
  assert.ok(!shippedPage.includes(marker), `shipped page files do not contain aging ladder text: ${marker}`);
}
assert.ok(!/\bconsole\s*\./.test(agingSource), "aging.js has no console output");
assert.ok(!/\bconsole\s*\./.test(uiSource) && !/\bconsole\s*\./.test(recordsSource), "records UI has no console output");
assert.ok(/AGING_TIERS\s*=\s*Object\.freeze\(\[/.test(agingSource), "aging ladder is data");
assert.ok(agingSource.includes("getAgentGateInput"), "aging.js exposes the tiny agent input accessor");
assert.ok(!/export function (advance|promote|age)/.test(agingSource), "no tier progression code is shipped");

// --- Pass 1B-2: combined panel, 3D preview, interests ---
const interestsSource = read("js/interests.js");
const previewSource = read("js/avatar-3d.js");
const appSource = read("app.js");

// One combined button in the top-left bar; old buttons and the sky nav button are gone.
const bar = html.match(/<div id="onboarding-bar"[\s\S]*?<\/div>/);
assert.ok(bar, "onboarding bar exists");
assert.equal((bar[0].match(/<button/g) || []).length, 1, "one combined button in the onboarding bar");
assert.ok(bar[0].includes("id=\"avatar-open-btn\""), "combined button keeps the open button id");
assert.ok(bar[0].includes("Create avatar &amp; connect agent"), "combined button says what it does in plain words");
for (const gone of ["agent-connect-btn", "back-to-sky-btn", "connect-modal", "connect-close-btn", "avatar-preview-adult", "avatar-preview-baby"]) {
  assert.ok(!html.includes(`id="${gone}"`), `removed control is gone from the page: ${gone}`);
}
assert.ok(html.indexOf("id=\"avatar-new-btn\"") > html.indexOf("id=\"avatar-modal\""), "+ New avatar is inside the avatar panel");
assert.ok(html.indexOf("id=\"panel-avatar-btn\"") < html.indexOf("id=\"avatar-panel\""), "panel switch sits above both views");
assert.ok(html.indexOf("id=\"avatar-panel\"") < html.indexOf("id=\"connect-panel\""), "one modal holds avatar view then connect view");
assert.ok(html.indexOf("id=\"connect-panel\"") < html.indexOf("id=\"id-card-modal\""), "only one combined modal exists");
const timeline = html.match(/<aside id="timeline-sheet"[\s\S]*?<\/aside>/);
assert.ok(timeline && timeline[0].includes("id=\"sky-return-btn\""), "sky control moved into the timeline drawer");
assert.ok(html.includes("Return to sky"), "sky control uses plain words");
assert.ok(appSource.includes("getElementById('sky-return-btn')"), "app wires the sky control in the timeline");
assert.ok(!appSource.includes("back-to-sky-btn"), "app no longer references the removed sky nav button");
assert.ok(/triggerAscend\(\)/.test(appSource), "sky return still uses the existing ascend path");

// Sliders are removed completely, with their code, CSS, handlers and tests.
for (const file of ["index.html", "styles.css", "js/avatar.js", "js/avatar-ui.js", "js/records.js"]) {
  const source = read(file);
  assert.ok(!/data-trait|avatar-trait|trait-help|PERSONALITY|clampPersonality|personality|avatar-preview-row|avatar-canvas|connect-modal|connect-close/i.test(source),
    `no slider or old modal leftover in ${file}`);
}
assert.ok(!/type="range"/.test(html), "no range slider in the page");
assert.ok(!/\.avatar-trait|\.avatar-traits|\.trait-help|\.avatar-preview-row|\.avatar-canvas/.test(read("styles.css")), "no creator slider CSS left");

// Interest list: one data file, 12 entries, plain toggle buttons with aria-pressed.
assert.ok(/export const INTEREST_LIMIT = 6;/.test(interestsSource), "cap is 6");
assert.ok(/export const INTERESTS = Object\.freeze\(\[/.test(interestsSource), "interests are one frozen data list");
assert.equal((interestsSource.match(/Object\.freeze\(\{ id: "/g) || []).length, 12, "12 interests in the data file");
assert.ok(!/^\s*\{ id: "/m.test(html), "interest labels are not duplicated in the page");
for (const label of ["Building", "Repair", "Growing food", "Care", "Teaching", "Research", "Music", "Art", "Trade", "Exploring"]) {
  assert.ok(interestsSource.includes(`label: "${label}"`), `city interest: ${label}`);
  assert.ok(!html.includes(`>${label}<`), `interest label not duplicated in HTML: ${label}`);
}
assert.ok(uiSource.includes('btn.setAttribute("aria-pressed", "false")'), "interest buttons start with aria-pressed");
assert.ok(uiSource.includes('btn.setAttribute("aria-pressed", String(draftInterests.includes(btn.dataset.interestId)))'),
  "toggle updates aria-pressed");
assert.ok(uiSource.includes("toggleInterest(draftInterests, btn.dataset.interestId)"), "clicks go through toggleInterest");
assert.ok(uiSource.includes("renderInterests(result.limitReached)"), "limit reached is reported to the status line");
assert.ok(uiSource.includes('`Limit reached: ${INTEREST_LIMIT} of ${INTEREST_LIMIT} chosen.`'), "limit message is clear");
assert.ok(uiSource.includes('`${count} of ${INTEREST_LIMIT} chosen`'), "live N of 6 counter");
assert.ok(html.includes('id="interest-status" class="interest-status" role="status" aria-live="polite"'), "counter is a live region");
assert.equal((html.match(/decide what your avatar learns to do/g) || []).length, 1, "one short line explains the picks");
assert.ok(html.includes("decide what your avatar learns to do. Choose up to 6."), "the short line names the 6 limit");
assert.ok(!/\btest\b|tier|seed|verifier|sandbox|\bAGI\b/i.test(interestsSource.replace(/\/\/.*$/gm, "")), "interests data never reads as a test or tier");
assert.ok(uiSource.includes("interests: draftInterests"), "picks are saved on the record");
assert.ok(read("js/avatar.js").includes("interests: normalizeInterests("), "records store interests as validated ids");
assert.ok(recordsSource.includes("interests: interestsSummary(record.interests)"), "ID card shows interests");
assert.ok(recordsSource.includes('{ label: "Interests", value: interestsSummary(record.interests) }'), "certificate shows interests");

// 3D preview: reuses global THREE, one renderer, guide palette, stopped when closed, blocky fallback.
assert.ok(previewSource.includes("const THREE = globalThis.THREE;"), "preview reuses the page THREE global");
assert.ok(previewSource.includes('new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })'), "one low-power renderer");
assert.equal((previewSource.match(/new THREE\.WebGLRenderer/g) || []).length, 1, "renderer is built in one place only");
assert.ok(uiSource.includes("let preview = null;") && /if \(previewReady\) return;/.test(uiSource), "renderer is created lazily and once");
assert.ok(uiSource.includes("if (layer === avatarModal) stopPreview();"), "preview stops when the panel closes");
assert.ok(uiSource.includes("if (isAvatar) startPreview();") && uiSource.includes("else stopPreview();"), "preview stops on the connect view too");
assert.ok(/cancelAnimationFrame\(rafId\)/.test(previewSource), "render loop is cancelled on stop");
assert.ok(/new THREE\.MeshStandardMaterial\(\{ color, roughness, metalness, flatShading: false \}\)/.test(previewSource), "smooth standard material matching the guide in interior.js");
assert.ok(previewSource.includes("THREE.sRGBEncoding") && previewSource.includes("THREE.ACESFilmicToneMapping"), "preview uses sRGB output and ACES filmic tone mapping");
for (const shade of ["0x211914", "0xb09665", "0x38281c", "0x2b2420", "0x9c6e5c", "0x3f4c44", "0xeae4d6"]) {
  assert.ok(previewSource.includes(shade), `guide shade present: ${shade}`);
}
assert.ok(/function buildGlasses\(/.test(previewSource) && /function buildHair\(/.test(previewSource), "figure has hair and glasses detail");
assert.ok(/Math\.sin\(\(now - startedAt\) \* 0\.0008\) \* 0\.28/.test(previewSource), "gentle idle turn only");
assert.ok(/from "\.\/avatar\.js"/.test(previewSource), "preview reuses avatar presets");
assert.ok(!/https?:\/\//.test(previewSource) && !/import\(/.test(previewSource), "no new libraries or remote assets");
assert.ok(previewSource.includes("export function createBlockyAvatarSvg("), "static blocky fallback picture exists");
assert.ok(uiSource.includes("avatar3dMount.hidden = previewFallback;") && uiSource.includes("avatarPreviewNote.hidden = !previewFallback;"), "fallback path swaps the stage and shows a clear note");
assert.ok(html.includes("3D preview is not available in this browser."), "fallback note text is plain");
assert.ok(uiSource.includes('createBlockyAvatarSvg(avatar.design, avatar.stage === "baby" ? "baby" : "adult")'), "ID card uses the blocky portrait");
assert.ok(!/buildAvatarSvg|hairLayers|glassesLayer/.test(uiSource), "old smooth SVG builder is gone");
assert.ok(!/THREE\.|WebGLRenderer/.test(uiSource), "THREE stays in the 3D module only");
const lifeSource = read("js/life.js");
const cityLifeSource = read("js/city-life.js");
for (const source of [uiSource, previewSource, read("js/avatar.js"), recordsSource, interestsSource, lifeSource, cityLifeSource]) {
  assert.ok(!/\bconsole\s*\./.test(source), "no console output from shipped modules");
  assert.ok(!/\bAGI\b|sandbox/i.test(source), "no mission wording in shipped modules");
}

// --- Pass 1B-4: avatar enters the world ---
const scripts4 = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
assert.ok(scripts4.indexOf("js/city-life.js") > scripts4.indexOf("js/interior.js") && scripts4.indexOf("js/city-life.js") < scripts4.indexOf("app.js"),
  "city-life loads after the interior and before app");
for (const id of ["avatar-name-btn", "avatar-speech", "follow-leave-btn", "city-record-modal", "city-record-close-btn",
  "city-record-title", "city-record-idcard", "city-record-certificate", "city-record-stats",
  "certificate-stats"]) {
  assert.equal((html.match(new RegExp(`id="${id}"`, "g")) || []).length, 1, `index.html has one id="${id}"`);
}
assert.equal((html.match(/id="avatar-name-btn"/g) || []).length, 1, "one avatar name button");
assert.equal((html.match(/class="stats-panel"/g) || []).length, 2, "one live stats panel beside the certificate and one in the city record view");
assert.ok(html.includes("Leave</button>"), "follow camera has a Leave button");
assert.ok(html.includes("id=\"certificate-stats\" class=\"stats-panel\""), "certificate has a side statistics dashboard");
assert.ok(/aria-live="polite"/.test(html.match(/<div id="avatar-speech"[\s\S]*?<\/div>/)[0]), "speech line is announced");
assert.ok(appSource.includes("window.CityLife.attach({"), "app attaches the avatar life module to the city scene");
assert.ok(/window\.CityLife\.update\(dt, now\)/.test(appSource), "app updates the avatar from the main render loop");
assert.ok(appSource.includes("window.CityLife.isIntro()") && appSource.includes("window.CityLife.skipIntro()"),
  "a click during the intro skips it");
assert.ok(appSource.includes("window.CityLife.handleEscape()"), "Escape skips the intro or leaves the follow camera");
assert.ok(/window\.CityLife\.cancelCamera\(\)/.test(appSource), "city navigation cancels the avatar camera");
assert.ok(cityLifeSource.includes("createGuideFigure"), "city avatar reuses the guide figure builder");
assert.ok(cityLifeSource.includes("citylife:introdone") && cityLifeSource.includes("citylife:activity") && cityLifeSource.includes("citylife:namerecord"),
  "city life reports intro, tasks and the name button through events");
assert.ok(cityLifeSource.includes("I'm home.") && cityLifeSource.includes("My journey is beginning."), "intro speech uses the two agent lines");
assert.ok(uiSource.includes("from \"./life.js\""), "avatar UI imports the life store");
assert.ok(uiSource.includes("markIntroSeen(life, id)") && uiSource.includes("recordActivity(life, detail.avatarId, detail.interestId, Date.now())"),
  "intro seen and tasks are stored through life.js");
assert.ok(uiSource.includes("if (!active || !active.provider)") && uiSource.includes("window.CityLife.sync("), "only a linked avatar enters the city");
assert.ok(lifeSource.includes("LIFE_STORAGE_KEY = \"tiffanys-city.life.v1\""), "per-avatar stats live under one storage key");
assert.ok(/export function stopsFor\(/.test(lifeSource) && /export function statsRows\(/.test(lifeSource), "life logic exposes routes and labelled stat rows");
for (const gone of ["buildAvatarSvg", "setInterval"]) {
  assert.ok(!cityLifeSource.includes(gone), `city life does not use ${gone}`);
}
const scripts = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
assert.ok(!scripts.some((s) => /three.*(examples|addons|GLTF)/i.test(s)), "no new three addons");
assert.deepEqual(Object.keys(JSON.parse(read("package.json"))).sort(), ["description", "name", "private", "scripts", "type"], "no new dependencies");

// --- Pass 1B-3: world roles ---
const rolesSource = read("js/roles.js");
const rolesUiSource = read("js/roles-ui.js");
assert.ok(scripts.includes("js/roles-ui.js"), "index.html loads the roles UI module");
assert.ok(scripts.indexOf("js/roles-ui.js") > scripts.indexOf("js/avatar-ui.js"), "roles UI loads after avatar UI");
for (const id of ["council-btn", "council-sheet", "close-council-btn", "council-seats", "council-laws", "resident-speech", "officer-speech"]) {
  assert.equal((html.match(new RegExp(`id="${id}"`, "g")) || []).length, 1, `index.html has one id="${id}"`);
}
assert.equal((html.match(/governance/gi) || []).length, 1, "the word governance appears once in the page");
assert.ok(html.includes("City governance"), "the council sheet names governance");
assert.ok(html.indexOf("City governance") > html.indexOf('id="council-sheet"') && html.indexOf("City governance") < html.indexOf('id="council-seats"'),
  "governance heading sits inside the council sheet only");
for (const file of ["styles.css", "app.js", "js/roles.js", "js/roles-ui.js", "js/city-life.js", "js/avatar-ui.js", "js/registry-ui.js"]) {
  assert.ok(!/governance/i.test(read(file)), `no governance wording in ${file}`);
}
for (const source of [rolesSource, rolesUiSource]) {
  assert.ok(!/\bconsole\s*\./.test(source), "no console output from roles modules");
  assert.ok(!/\bAGI\b|sandbox/i.test(source), "no mission wording in roles modules");
}
const seatList = html.match(/<ul id="council-seats"[\s\S]*?<\/ul>/);
assert.ok(seatList && !/<(button|input|select|textarea|a)\b|tabindex/i.test(seatList[0]), "council seats list has no controls in the page");
for (const match of rolesUiSource.matchAll(/getElementById\("([^"]+)"\)/g)) {
  assert.ok(html.includes(`id="${match[1]}"`), `index.html has id="${match[1]}" used by roles-ui.js`);
}
assert.ok(roleLines().length >= 9, "role lines are exported for the text scan");
assert.ok(/export const RESIDENTS = Object\.freeze\(\[/.test(rolesSource) && /export const OFFICERS = Object\.freeze\(\[/.test(rolesSource),
  "residents and officers are frozen data");
assert.ok(/export const LEAKS = Object\.freeze\(\{/.test(rolesSource) && /export const COUNCIL_SEATS = Object\.freeze\(\[/.test(rolesSource),
  "leak lines and founding seats are frozen data");
assert.ok(appSource.includes("window.CityLife.handleCanvasClick(raycaster)"), "canvas clicks pick residents and officers");
assert.ok(appSource.includes("closest('#council-sheet')"), "council sheet clicks do not dive the sky camera");
assert.ok(cityLifeSource.includes("function setRoles(") && cityLifeSource.includes("function reportLeak(") && cityLifeSource.includes("function handleCanvasClick("),
  "city life accepts role data, leak reports and figure picks");
assert.ok(cityLifeSource.includes("advancePath(") && cityLifeSource.split("function advancePath(").length === 2,
  "one shared path walker serves avatar, residents and officers");
assert.ok(html.indexOf("id=\"council-btn\"") > html.indexOf("id=\"timeline-btn\""), "council button sits with the city navigation");
assert.ok(css.includes(".council-sheet") && css.includes(".role-speech") && !/\.council-seat\b[^{]*\{[^}]*cursor:\s*pointer/.test(css),
  "council sheet and role bubbles are styled and seats do not invite clicks");

// --- Fix pass on the 1B-4 audit items (H1, M1, three lows) ---
const fnBody = (src, name) => {
  const start = src.indexOf(`function ${name}(`);
  if (start < 0) return "";
  const next = src.indexOf("\n  function ", start + 1);
  return src.slice(start, next < 0 ? src.length : next);
};
assert.ok(/if \(restore\) \{\s*ctx\.camera\.position\.copy\(saved\.savedPos\);\s*ctx\.controls\.target\.copy\(saved\.savedTarget\);\s*\}\s*ctx\.controls\.enabled = true;\s*ctx\.setPhase\(/.test(fnBody(cityLifeSource, "leaveFollow")),
  "leaveFollow always turns the city controls and phase back on");
assert.ok(cityLifeSource.includes("citylife:introstart") && uiSource.includes("citylife:introstart"),
  "the intro is marked seen when it starts, so a reload during it never replays it");
assert.ok(/function removeAvatar\(\)[\s\S]*?activityCount = 0;/.test(cityLifeSource), "the activity counter resets with the avatar");
assert.ok(cityLifeSource.includes("projected.behind = v.z > 1") && /function updateOverlays\(\)[\s\S]*?p\.behind/.test(cityLifeSource),
  "the name button hides when the avatar is behind the camera");
assert.ok(!/new three\.Vector3/.test(fnBody(cityLifeSource, "updateFollow")), "the follow camera step allocates nothing per frame");
assert.ok(!/dom\.leaveBtn/.test(fnBody(cityLifeSource, "updateOverlays")), "the Leave button is not written every frame");
assert.ok(/function setNameBtn\(/.test(cityLifeSource) && !/dom\.nameBtn\.style\.transform\s*=/.test(fnBody(cityLifeSource, "updateOverlays")),
  "the name button DOM is written only when it changes");

// --- Second fix pass: council focus trap, overlay string cache, frame budget, roles startup retry ---
assert.ok(/id="council-sheet"[^>]*role="dialog" aria-modal="true"/.test(html), "council sheet is marked as a modal dialog");
assert.ok(rolesUiSource.includes("event.key !== \"Tab\"") && rolesUiSource.includes("trapTab(event, councilSheet)")
  && uiSource.includes("trapTab(event, layer)")
  && inertSource.includes("export function focusableIn(") && inertSource.includes("export function trapTab(")
  && !rolesUiSource.includes("councilFocusables") && !uiSource.includes("function focusableIn("),
  "both modal and council sheet share the trapTab helper from js/inert.js");
assert.ok(rolesUiSource.includes("createInertLock(") && rolesUiSource.includes("councilInert.set(councilSheet)")
  && rolesUiSource.includes("councilInert.clear()"),
  "council sheet makes the page behind it inert while open");
assert.ok(/councilOpener = active/.test(rolesUiSource) && /opener\.focus\(\{ preventScroll: true \}\)/.test(rolesUiSource),
  "council sheet restores focus to the button that opened it");
assert.ok(/function placeOverlay\(el, view, x, y\)[\s\S]*?if \(view\.x === rx && view\.y === ry\) return;/.test(cityLifeSource),
  "overlay transforms are built only when the rounded place changes");
const overlaysBody = fnBody(cityLifeSource, "updateOverlays");
assert.ok(overlaysBody && !overlaysBody.includes("`") && !overlaysBody.includes("toFixed") && !overlaysBody.includes("translate3d"),
  "updateOverlays builds no template strings per frame");
assert.ok(/function setNameBtn\(hidden, text, x, y\)/.test(cityLifeSource)
  && cityLifeSource.includes("placeOverlay(dom.nameBtn, nameBtnView, x, y)")
  && cityLifeSource.includes("placeOverlay(el, speechView, x, y)"),
  "both overlays go through the change-guarded overlay writer");
const buildFigureBody = fnBody(cityLifeSource, "buildFigure");
assert.ok(buildFigureBody && /!global\.CityInterior\s*\|\|\s*typeof global\.CityInterior\.createGuideFigure\s*!==\s*['"]function['"]/.test(buildFigureBody)
  && buildFigureBody.includes("if (!figure) return null;"),
  "buildFigure fails closed when CityInterior.createGuideFigure is missing");
assert.ok(/function createState[\s\S]*?if \(!figure\) return null;/.test(cityLifeSource)
  && /if \(!nextFigure\) return;/.test(cityLifeSource)
  && /if \(!state\) return;/.test(cityLifeSource),
  "city-life callers guard null figures returned by buildFigure");
const browserSource = read("tests/browser_check.py");
assert.ok(browserSource.includes("def frame_budget(") && browserSource.includes("p95FrameMs")
  && browserSource.includes("longFramesOver50") && browserSource.includes("rafJsP95")
  && browserSource.includes("drawCallsP95") && !browserSource.includes("render_cost("),
  "frame budget checks use p95 frame time, long frames, JS ms and draw calls");
assert.ok(browserSource.includes("def wait_roles_ready(") && browserSource.includes("env_fingerprint(")
  && browserSource.includes("roles did not build after"),
  "roles startup retries and records page errors, roles state and environment");
assert.ok(browserSource.includes("class QuietServer(http.server.ThreadingHTTPServer)"),
  "the test server serves cold-load requests in parallel");
assert.ok(browserSource.includes("def wait_council_in_view(") && browserSource.includes("wait_council_in_view(page)")
  && !/click\(page, "#council-btn"\)\n\s+page\.wait_for_timeout\(750\)/.test(browserSource),
  "the council sheet slide is awaited by a rect condition, not a fixed sleep");

console.log("all static checks pass");
