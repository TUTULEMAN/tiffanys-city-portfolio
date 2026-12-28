import assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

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
  "js/buildings.js", "js/interior.js", "js/market-sim.js", "js/registry-ui.js", "js/avatar-ui.js",
]) {
  assert.ok(assets.includes(required), `index.html still loads ${required}`);
}

// --- Module imports resolve to real files ---
for (const mod of ["js/avatar-ui.js", "js/registry-ui.js", "js/avatar.js", "js/records.js", "js/aging.js"]) {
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
for (const trait of ["curiosity", "caution", "sociability", "persistence", "creativity"]) {
  assert.ok(html.includes(`data-trait="${trait}"`), `slider exists: ${trait}`);
  assert.ok(html.includes(`id="trait-${trait}"`), `slider label target exists: ${trait}`);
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
assert.equal((html.match(/class="trait-help"/g) || []).length, 0, "trait help is not duplicated in HTML");
assert.ok(/PERSONALITY_TRAITS\.find\(.*?\)\.help/.test(uiSource), "trait help is rendered from PERSONALITY_TRAITS");
assert.ok(read("js/avatar.js").includes("help: \"How often the agent explores new places"), "PERSONALITY_TRAITS keeps help data");
assert.equal((html.match(/demo-tag/g) || []).length, 0, "no repeated demo tags");
assert.ok(!css.includes("demo-tag") && !css.includes("onboarding-kicker") && !css.includes("onboarding-rule"), "no CSS rules for removed markup");
assert.ok(!/\.onboarding-layer\s+\[hidden\]/.test(css), "no redundant hide rule for modal descendants");
assert.ok(/document\.addEventListener\("keydown"/.test(uiSource), "document-level keydown listener closes modals");
assert.ok(/\.inert\s*=\s*true/.test(uiSource), "background is made inert while a modal is open");
assert.ok(/event\.key === "Tab"/.test(uiSource), "Tab is trapped inside the open modal");
assert.ok(/data-avatar-id/.test(uiSource), "avatar switcher uses delegated chips");
assert.ok(!/connectBtn\.hidden\s*=\s*true/.test(uiSource), "Connect your agent stays reachable after the first avatar");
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
assert.equal((html.match(/class="onboarding-layer/g) || []).length, 5, "three record dialogs reuse the onboarding layer");
assert.ok(uiSource.includes("const modalLayers = [idCardModal, certificateModal, relationshipModal, avatarModal, connectModal]"),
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
const shippedPage = [html, css, uiSource, recordsSource, read("js/avatar.js")].join("\n");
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

console.log("all static checks pass");
