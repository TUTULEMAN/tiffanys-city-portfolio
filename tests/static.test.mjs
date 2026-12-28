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

console.log("all static checks pass");
