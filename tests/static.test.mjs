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
for (const mod of ["js/avatar-ui.js", "js/registry-ui.js", "js/avatar.js"]) {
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

console.log("all static checks pass");
