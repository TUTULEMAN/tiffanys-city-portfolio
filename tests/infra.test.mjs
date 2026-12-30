import assert from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createLocalStorageAdapter, createRemoteApiAdapter, createStorageAdapter } from "../js/storage-adapter.js";
import { handleRequest } from "../infra/api-worker/src/index.js";
import { canEscalateTier2, runTick } from "../infra/worker/worker.mjs";
import { runVerification } from "../infra/sandbox/verify-runner.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 1. StorageAdapter: localStorage mock
const mem = new Map();
const mockStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
};
const local = createStorageAdapter({ storage: mockStorage });
assert.equal(local.mode, "local");
await local.saveResident({ id: "r1", displayName: "Marina", district: "residential" });
assert.equal((await local.getResident("r1")).displayName, "Marina");
const hb = await local.heartbeat("r1", { status: "awake" });
assert.equal(hb.ok, true);
assert.ok(hb.serverNowMs > 0);
const selfEvt = await local.appendEvent({ tier: "self", accepted: true, points: 99 });
assert.equal(selfEvt.accepted, false, "self-reports must not auto-accept");
assert.equal(selfEvt.points, 0, "self-reports must score 0");

// 2. StorageAdapter: remote API mock
const seen = [];
const remote = createRemoteApiAdapter({
  baseUrl: "https://api.example.test/",
  getToken: async () => "jwt-demo",
  fetchFn: async (url, init) => {
    seen.push({ url, auth: init.headers.Authorization, method: init.method || "GET" });
    return { ok: true, json: async () => ({ ok: true }) };
  },
});
await remote.heartbeat("r1", { status: "awake" });
assert.equal(seen[0].url, "https://api.example.test/api/heartbeat");
assert.equal(seen[0].auth, "Bearer jwt-demo");
assert.equal(seen[0].method, "POST");

// 3. Cloudflare Worker API Gateway: health, heartbeat, fail-closed event, kill switch
const healthRes = await handleRequest(new Request("https://api.example.test/health"), { ADMIN_KILL_SWITCH: "false" });
const health = await healthRes.json();
assert.equal(healthRes.status, 200);
assert.equal(health.ok, true);
assert.equal(health.killSwitch, false);

const evtRes = await handleRequest(
  new Request("https://api.example.test/api/events", {
    method: "POST",
    body: JSON.stringify({ tier: "self", accepted: true, points: 500 }),
  }),
  { ADMIN_KILL_SWITCH: "false" }
);
const evtJson = await evtRes.json();
assert.equal(evtRes.status, 201);
assert.equal(evtJson.accepted, false);
assert.equal(evtJson.points, 0);

const killedRes = await handleRequest(
  new Request("https://api.example.test/api/heartbeat", {
    method: "POST",
    body: JSON.stringify({ residentId: "r1" }),
  }),
  { ADMIN_KILL_SWITCH: "true" }
);
assert.equal(killedRes.status, 503);

// 4. Tier 0/1 CPU Worker tick + Tier 2 hard budget guard
const tick = await runTick();
assert.equal(tick.ok, true);
assert.equal(tick.tier, "tier0_cpu");
assert.equal(canEscalateTier2(0.05, 0.16), true);
assert.equal(canEscalateTier2(0.2, 0.16), false);

// 5. Courthouse Sandbox runner: pass, fail, timeout, SHA-256 hash
const passBundle = await runVerification({
  submissionId: "sub_1",
  payload: { x: 2 },
  checkFn: async (p) => ({ passed: p.x === 2, reason: "ok" }),
});
assert.equal(passBundle.accepted, true);
assert.equal(passBundle.proofSha256.length, 64);

const timeoutBundle = await runVerification({
  submissionId: "sub_2",
  payload: {},
  checkFn: () => new Promise(() => {}),
  timeoutMs: 120,
});
assert.equal(timeoutBundle.accepted, false);
assert.equal(timeoutBundle.reason, "verification_timeout");

// 6. Importable n8n workflow JSON structure check
const wf = JSON.parse(readFileSync(path.join(root, "infra/n8n/tiffanys-city-workflow.json"), "utf8"));
assert.ok(Array.isArray(wf.nodes) && wf.nodes.length >= 10, "n8n workflow has all core nodes");
const nodeNames = new Set(wf.nodes.map((n) => n.name));
for (const [src, conns] of Object.entries(wf.connections)) {
  assert.ok(nodeNames.has(src), `connection source exists: ${src}`);
  for (const branch of conns.main || []) {
    for (const target of branch) {
      assert.ok(nodeNames.has(target.node), `connection target exists: ${target.node}`);
    }
  }
}

console.log("all infra tests pass");
