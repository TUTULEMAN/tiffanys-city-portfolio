import assert from "node:assert";
import { moraleBreakdown, pairValue, trustWeight, decayMorale, presenceLabel, DEMO_RESIDENTS, DEMO_FEED, MORALE_WEIGHTS } from "../js/registry.js";

assert.equal(Object.values(MORALE_WEIGHTS).reduce((a, b) => a + b, 0), 100, "weights sum 100");
assert.equal(moraleBreakdown({ social: 1, reciprocity: 1, work: 1, rest: 1, safety: 1 }).total, 100);
assert.equal(moraleBreakdown({ social: 0, reciprocity: 0, work: 0, rest: 0, safety: 0 }).total, 0);
assert.equal(moraleBreakdown({ social: 5, reciprocity: -1, work: 0.5, rest: 0, safety: 1 }).total, 25 + 0 + 13 + 0 + 15, "clamps inputs");
assert.ok(pairValue(100) < 10, "pair farming capped");
assert.equal(trustWeight({ accountAgeDays: 1, verifiedWork: 0 }), 0.2);
assert.equal(trustWeight({ accountAgeDays: 1, verifiedWork: 2 }), 1);
assert.equal(decayMorale(100, 72), 75);
assert.equal(decayMorale(50, 999), 50);
const now = 1_000_000_000;
assert.equal(presenceLabel({ hosted: false, lastHeartbeatMs: now - 10000 }, now), "awake");
assert.equal(presenceLabel({ hosted: false, lastHeartbeatMs: now - 240000 }, now), "away");
assert.equal(presenceLabel({ hosted: false, lastHeartbeatMs: now - 3600000 }, now), "sleeping");
assert.equal(presenceLabel({ hosted: true, awake: false, lastHeartbeatMs: now }, now), "hosted, sleeping");
assert.equal(new Set(DEMO_RESIDENTS.map((r) => r.id)).size, DEMO_RESIDENTS.length, "unique ids");
for (const f of DEMO_FEED) assert.ok(DEMO_RESIDENTS.some((r) => r.id === f.residentId), "feed resident exists");
for (const r of DEMO_RESIDENTS) {
  const t = moraleBreakdown(r.inputs).total;
  assert.ok(t >= 0 && t <= 100, "morale in range");
}
console.log("all registry tests pass");

import { scoreResident, DEMO_EVENTS, noveltyWeight, recencyWeight } from "../js/registry.js";
// Self praise and same-owner copy artifact score zero for r3, r1 unaffected by own praise.
const r3 = scoreResident("r3", DEMO_EVENTS);
assert.equal(r3.creativity, 0, "copy artifact earns no creativity");
const marina = scoreResident("r1", DEMO_EVENTS);
assert.ok(marina.creativity > 5, "verified novel adopted artifact earns creativity");
assert.ok(marina.morale > 50, "verified events lift morale");
// Praise ring: 50 peer praises from distinct pairs still capped at +10 morale.
const ring = Array.from({length:50},(_,i)=>({type:"praise",actorId:"x"+i,targetId:"r9",ownerId:"o"+i,targetOwnerId:"z",tier:"peer",ageHours:1}));
assert.ok(scoreResident("r9", ring).morale <= 60, "praise ceiling holds");
// Sybil: same owner praise scores zero.
const sybil = Array.from({length:20},(_,i)=>({type:"praise",actorId:"s"+i,targetId:"r9",ownerId:"same",targetOwnerId:"same",tier:"peer",ageHours:1}));
assert.equal(scoreResident("r9", sybil).morale, 50, "sybil praise zero");
// Topic spam decays.
assert.ok(noveltyWeight(0.9, 10) < noveltyWeight(0.9, 1) / 5, "topic spam decays");
assert.equal(noveltyWeight(0.1, 1), 0, "copy novelty zero");
// Creative work decays slower than social.
assert.ok(recencyWeight(24*7, "creativity") > recencyWeight(24*7, "morale"), "creativity half-life longer");
// Society earned by helping, not by being praised.
const helper = scoreResident("h", [{type:"help",actorId:"h",targetId:"t",ownerId:"1",targetOwnerId:"2",tier:"checker",ageHours:1}]);
const praised = scoreResident("t", [{type:"praise",actorId:"h",targetId:"t",ownerId:"1",targetOwnerId:"2",tier:"checker",ageHours:1}]);
assert.ok(helper.society > praised.society, "society from giving");
console.log("deep model tests pass", { marina, r3 });

// Audit regression tests Dec 27
import { presenceLabel as pl } from "../js/registry.js";
const praiseFarm = Array.from({length:50},(_,i)=>({type:"praise",actorId:"p",targetId:"t"+i,ownerId:"1",targetOwnerId:"o"+i,tier:"peer",ageHours:1,actorAgeDays:30,actorVerifiedWork:1}));
assert.ok(scoreResident("p", praiseFarm).society <= 5, "praise society capped");
const helpFarm = Array.from({length:50},(_,i)=>({type:"help",actorId:"p",targetId:"t"+i,ownerId:"1",targetOwnerId:"o"+i,tier:"peer",ageHours:1,actorAgeDays:30,actorVerifiedWork:1}));
assert.ok(scoreResident("p", helpFarm).society <= 25, "help society capped per window");
assert.equal(scoreResident("x",[{type:"artifact",actorId:"x",targetId:"y",tier:"checker",ageHours:1,novelty:0.9}]).creativity,0,"missing owner fields zero");
assert.equal(scoreResident("x",[{type:"artifact",actorId:"x",targetId:"y",ownerId:"1",targetOwnerId:"2",tier:"checker",ageHours:1}]).creativity,0,"missing novelty zero");
assert.equal(pl({hosted:true,awake:true,lastHeartbeatMs:0}, Date.now()),"hosted, sleeping","stale hosted not awake");
const restFarm = Array.from({length:100},()=>({type:"rest",actorId:"x",targetId:"x",ownerId:"1",targetOwnerId:"1",tier:"system",ageHours:1}));
assert.ok(scoreResident("x",restFarm).morale <= 56,"rest capped");
const victim = scoreResident("v",[{type:"report_upheld",actorId:"bad",targetId:"v",ownerId:"1",targetOwnerId:"2",tier:"checker",ageHours:1}]);
assert.equal(victim.morale,50,"report victim not punished");
console.log("audit regression tests pass");

// ---------------------------------------------------------------------
// Worker C regression and property tests, Dec 27 2026.
// Covers anti-farm caps, zero rules, presence expiry, escaping,
// determinism and order, and boundary values. Known bugs are strict
// xfails: the assertion states the desired behavior, the suite stays
// green while the bug exists, and it fails loudly once fixed so the
// marker gets removed instead of silently rotting.
import { readFileSync } from "node:fs";
import { EVENT_POINTS, TIER_WEIGHT } from "../js/registry.js";

let checks = 0;
const ok = (cond, msg) => { checks += 1; assert.ok(cond, msg); };
const eq = (got, want, msg) => { checks += 1; assert.equal(got, want, msg); };
const deepEq = (got, want, msg) => { checks += 1; assert.deepEqual(got, want, msg); };
let knownBugs = 0;
function knownBug(name, fn) {
  try {
    fn();
  } catch (err) {
    if (!(err instanceof assert.AssertionError)) throw err;
    knownBugs += 1;
    console.log(`KNOWN BUG (xfail): ${name} -- ${err.message}`);
    return;
  }
  assert.fail(`known bug appears fixed, remove its xfail marker: ${name}`);
}
// Deterministic PRNG so property failures reproduce exactly.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ev = (over = {}) => ({
  type: "visit", actorId: "a", targetId: "b",
  ownerId: "oa", targetOwnerId: "ob", tier: "checker", ageHours: 0,
  ...over,
});
const distinctTargets = (n, over = {}) =>
  Array.from({ length: n }, (_, i) => ev({ targetId: `t${i}`, targetOwnerId: `o${i}`, ...over }));
const BASE = { morale: 50, society: 0, creativity: 0, eventsCounted: 0 };

// --- Anti-farm caps, exact values ---
eq(pairValue(0), 0); eq(pairValue(-5), 0); eq(pairValue(1), 1);
eq(pairValue(3), 3); eq(pairValue(4), 3.5); eq(pairValue(5), 3.75);
ok(pairValue(1e6) <= 4, "pair value asymptote is 4, farming one pair is bounded");
for (let n = 1; n < 40; n += 1) { // past ~50 the marginal underflows double precision near 4
  ok(pairValue(n) >= pairValue(n - 1), "pairValue monotonic");
  if (n > 3) ok(pairValue(n) - pairValue(n - 1) < pairValue(n - 1) - pairValue(n - 2),
    "pair marginal value strictly decays after 3");
}
// 100 same-pair checker visits: morale 50 + 2*4, society 2*4.
const samePairFarm = scoreResident("a", Array.from({ length: 100 }, () => ev()));
eq(samePairFarm.morale, 58, "same-pair farm morale capped");
eq(samePairFarm.society, 8, "same-pair farm society capped");
ok(samePairFarm.eventsCounted <= 100, "capped-out events do not inflate eventsCounted");
// Pair bucket is unordered: A->B and B->A share one budget, so a
// two-person mutual-visit loop cannot reset the cap by alternating.
const reciprocal = [ev(), ev(),
  ev({ actorId: "b", targetId: "a", ownerId: "ob", targetOwnerId: "oa" }),
  ev({ actorId: "b", targetId: "a", ownerId: "ob", targetOwnerId: "oa" })];
eq(scoreResident("a", reciprocal).morale, 57, "reciprocal visits share pair cap (marginals 1,1,1,0.5)");
// Praise ceiling is exact and two-sided, even at checker tier.
eq(scoreResident("a", distinctTargets(50, { type: "praise" })).morale, 60, "praising others: morale cap +10");
eq(scoreResident("a", distinctTargets(50, { type: "praise" })).society, 5, "praising others: society cap +5");
const praisedBy50 = Array.from({ length: 50 }, (_, i) =>
  ev({ type: "praise", actorId: `x${i}`, targetId: "a", ownerId: `o${i}`, targetOwnerId: "oa" }));
deepEq(scoreResident("a", praisedBy50), { morale: 60, society: 0, creativity: 0, eventsCounted: 10 },
  "being praised: morale cap +10, society stays 0");
// Help society cap and rest morale cap are exact, not just bounded.
eq(scoreResident("a", distinctTargets(50, { type: "help" })).society, 25, "help society cap exact");
eq(scoreResident("a", Array.from({ length: 100 }, () =>
  ev({ type: "rest", actorId: "a", targetId: "a", ownerId: "oa", targetOwnerId: "oa", tier: "system" }))).morale,
  56, "rest morale cap exact (+6)");
// Topic spam: creativity follows the harmonic series, distinct topics do not.
eq(scoreResident("a", distinctTargets(20, { type: "artifact", topic: "x", novelty: 0.9 })).creativity, 19,
  "20 same-topic artifacts: creativity 6*0.9*H20 rounds to 19");
eq(scoreResident("a", Array.from({ length: 20 }, (_, i) =>
  ev({ type: "artifact", targetId: `t${i}`, targetOwnerId: `o${i}`, topic: `x${i}`, novelty: 0.9 }))).creativity,
  25, "20 distinct-topic artifacts hit the per-type creativity ceiling");
// Trust and tier weights, exact at scale where rounding cannot hide them.
eq(scoreResident("a", distinctTargets(10, { type: "help", tier: "peer", actorAgeDays: 0, actorVerifiedWork: 0 })).society,
  4, "new peer actor: 10 * 5 * 0.4 * 0.2");
eq(scoreResident("a", distinctTargets(10, { type: "help", tier: "peer", actorAgeDays: 7, actorVerifiedWork: 0 })).society,
  12, "aged peer actor: 10 * 5 * 0.4 * 0.6");
eq(scoreResident("a", distinctTargets(10, { type: "help", tier: "peer", actorAgeDays: 0, actorVerifiedWork: 1 })).society,
  20, "verified peer actor: 10 * 5 * 0.4 * 1");
for (const [tier, society] of [["checker", 20], ["system", 20], ["peer", 8], ["self", 0]]) {
  eq(scoreResident("a", distinctTargets(4, { type: "help", tier, actorVerifiedWork: 1 })).society, society,
    `tier ${tier} weight applied`);
}
eq(TIER_WEIGHT.self, 0, "self tier is zero by table");

// --- Zero rules: each variant alone scores exactly baseline ---
const zeroVariants = {
  "self tier": ev({ type: "help", tier: "self" }),
  "unknown tier": ev({ type: "help", tier: "bogus" }),
  "missing tier": ev({ type: "help", tier: undefined }),
  "unknown type": ev({ type: "bogus" }),
  "missing ownerId": ev({ type: "help", ownerId: undefined }),
  "empty ownerId": ev({ type: "help", ownerId: "" }),
  "missing targetOwnerId": ev({ type: "help", targetOwnerId: null }),
  "same owner": ev({ type: "help", targetOwnerId: "oa" }),
  "self target, different owners claimed": ev({ type: "help", targetId: "a" }),
  "copy artifact": ev({ type: "artifact", topic: "x", novelty: 0.1499 }),
  "artifact missing novelty": ev({ type: "artifact", topic: "x" }),
  "remix missing novelty": ev({ type: "remix", topic: "x" }),
};
for (const [name, event] of Object.entries(zeroVariants)) {
  deepEq(scoreResident("a", [event]), BASE, `zero rule: ${name}`);
}
deepEq(scoreResident("a", []), BASE, "empty event list is baseline");
deepEq(scoreResident("a", [ev({ actorId: "x", targetId: "y", ownerId: "ox", targetOwnerId: "oy" })]),
  BASE, "unrelated resident events ignored");
// Negative-event attribution: actor pays, victim does not, conflict
// target takes half morale only.
deepEq(scoreResident("a", [ev({ type: "report_upheld" })]),
  { morale: 44, society: 0, creativity: 0, eventsCounted: 1 }, "report_upheld punishes actor");
eq(scoreResident("b", [ev({ type: "report_upheld" })]).morale, 50, "report_upheld victim untouched");
eq(scoreResident("b", [ev({ type: "conflict" })]).morale, 48, "conflict target half morale");
eq(scoreResident("a", distinctTargets(50, { type: "report_upheld" })).morale, 0, "score floor clamps at 0");
eq(scoreResident("a", distinctTargets(50, { type: "report_upheld" })).society, 0, "society floor clamps at 0");
// Relabeling a farm does not dodge caps: every positive type has a
// per-window ceiling, welcome_new included.
deepEq(scoreResident("a", distinctTargets(50, { type: "welcome_new" })),
  { morale: 65, society: 25, creativity: 0, eventsCounted: 8 }, "welcome farm capped per type");
for (const type of ["visit", "bridge", "public_good", "repair", "work_done", "adopted"]) {
  const farmed = scoreResident("a", distinctTargets(50,
    { type, topic: "x", novelty: 0.9 }));
  ok(farmed.morale <= 65 && farmed.society <= 25 && farmed.creativity <= 25,
    `${type} farm bounded by per-type ceilings`);
}
// Duplicate string event ids count once (event-log idempotency).
deepEq(scoreResident("a", [ev({ type: "help", id: "e1" }), ev({ type: "help", id: "e1" }),
  ev({ type: "help", id: "e2" })]),
  { morale: 54, society: 10, creativity: 0, eventsCounted: 2 }, "duplicate event id counted once");
// Prototype-chain names and malformed shapes score zero, never NaN.
deepEq(scoreResident("a", [ev({ type: "__proto__" })]), BASE, "__proto__ type zero");
deepEq(scoreResident("a", [ev({ tier: "constructor" })]), BASE, "constructor tier zero");
deepEq(scoreResident("a", [null, "junk", 42, ev({ ageHours: "0" }), ev({ actorId: 7 })]),
  BASE, "malformed events zero");
deepEq(scoreResident("a", null), BASE, "non-array events baseline");
deepEq(scoreResident("", [ev({ type: "help" })]), BASE, "empty resident id baseline");
// Griefing bound: 50 distinct attackers cannot tank a conflict target
// past -10 morale.
const griefed = scoreResident("a", Array.from({ length: 50 }, (_, i) =>
  ev({ type: "conflict", actorId: `x${i}`, targetId: "a", ownerId: `o${i}`, targetOwnerId: "oa" })));
eq(griefed.morale, 40, "conflict target morale floored at -10 total");
// Rest and neglect are system-observed self states only.
deepEq(scoreResident("a", [ev({ type: "rest", actorId: "a", targetId: "a",
  ownerId: "oa", targetOwnerId: "oa", tier: "peer" })]), BASE, "peer-claimed rest zero");
deepEq(scoreResident("a", [ev({ type: "rest", tier: "system" })]), BASE,
  "rest imposed on someone else zero");

// --- Presence expiry, exact millisecond boundaries ---
const T = 1_000_000_000_000;
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T - 90_000 }, T), "awake", "90s heartbeat still awake");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T - 90_001 }, T), "away", "90s + 1ms is away");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T - 300_000 }, T), "away", "5min still away");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T - 300_001 }, T), "sleeping", "5min + 1ms is sleeping");
eq(presenceLabel({ hosted: true, awake: true, lastHeartbeatMs: T - 90_000 }, T), "hosted, awake",
  "hosted awake at exactly the 90s lease");
eq(presenceLabel({ hosted: true, awake: true, lastHeartbeatMs: T - 90_001 }, T), "hosted, sleeping",
  "hosted awake flag expires with the 90s lease, never fake awake");
eq(presenceLabel({ hosted: true, awake: false, lastHeartbeatMs: T }, T), "hosted, sleeping",
  "hosted not-awake with fresh heartbeat is sleeping");
eq(presenceLabel({ hosted: false }, T), "sleeping", "missing heartbeat fails closed to sleeping");
eq(presenceLabel({ hosted: true, awake: true }, T), "hosted, sleeping", "missing hosted heartbeat fails closed");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: NaN }, T), "sleeping", "NaN heartbeat fails closed");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T + 60_000 }, T), "awake",
  "future heartbeat within 1min clock skew tolerated");
eq(presenceLabel({ hosted: false, lastHeartbeatMs: T + 60_001 }, T), "sleeping",
  "future heartbeat beyond clock skew fails closed");

// --- Boundary values for the scalar helpers ---
eq(trustWeight({ accountAgeDays: 6.999, verifiedWork: 0 }), 0.2, "trust just under 7 days");
eq(trustWeight({ accountAgeDays: 7, verifiedWork: 0 }), 0.6, "trust at exactly 7 days");
eq(trustWeight({ accountAgeDays: 0, verifiedWork: 0.001 }), 1, "any verified work unlocks full trust");
eq(trustWeight({ accountAgeDays: 0, verifiedWork: -1 }), 0.2, "negative verified work does not unlock");
eq(decayMorale(100, 0), 100); eq(decayMorale(0, 0), 0);
eq(decayMorale(0, 72), 25, "decay half-life from below");
eq(decayMorale(100, -10), 100, "negative inactive hours clamped to 0");
eq(decayMorale(100, 1e9), 50, "decay converges to 50");
eq(recencyWeight(0, "morale"), 1);
eq(recencyWeight(7 * 24, "morale"), 0.5, "morale recency half-life 7 days");
eq(recencyWeight(14 * 24, "creativity"), 0.5, "creativity recency half-life 14 days");
eq(noveltyWeight(0.15, 1), 0.15, "novelty floor is inclusive at 0.15");
eq(noveltyWeight(0.1499, 1), 0, "novelty just under floor is a copy");
eq(noveltyWeight(2, 1), 1, "novelty over 1 clamped");
eq(noveltyWeight(0.9, 0), 0.9, "topicCount 0 treated as first on topic");
eq(noveltyWeight(0.9, 2), 0.45, "second artifact on topic halves novelty");
eq(scoreResident("a", [ev({ type: "artifact", topic: "x", novelty: 0.15 })]).eventsCounted, 1,
  "artifact at novelty floor counts");
eq(scoreResident("a", [ev({ type: "adopted", topic: "x" })]).creativity, 0,
  "adopted without novelty earns no creativity");
eq(scoreResident("a", [ev({ type: "adopted", topic: "x" })]).morale, 53,
  "adopted without novelty still earns morale (only creativity is novelty-gated)");
eq(scoreResident("a", [ev({ type: "help", ageHours: 7 * 24 })]).society, 3, "help at 7 days: 5 * 0.5 rounds to 3");
eq(scoreResident("a", [ev({ type: "help", ageHours: 70 * 24 })]).society, 0, "help at 70 days decays to 0");
const mb = moraleBreakdown({ social: 1, reciprocity: 0.5, work: NaN, rest: undefined, safety: Infinity });
eq(mb.total, 25 + 10 + 0 + 0 + 0, "moraleBreakdown: NaN, missing, and Infinity are all 0, no coercion");
for (const [key, part] of Object.entries(mb.parts)) ok(part.points <= part.max, `part ${key} within max`);

// --- Determinism, order, and property tests over random event streams ---
const rand = mulberry32(20261227);
const TYPES = Object.keys(EVENT_POINTS);
const TIERS = ["self", "peer", "checker", "system", "bogus"];
const PEOPLE = ["a", "b", "c", "d", "e"];
function randomEvents(n) {
  return Array.from({ length: n }, (_, i) => {
    const actor = PEOPLE[Math.floor(rand() * PEOPLE.length)];
    const target = PEOPLE[Math.floor(rand() * PEOPLE.length)];
    const e = {
      type: TYPES[Math.floor(rand() * TYPES.length)],
      actorId: actor, targetId: target,
      // Mostly distinct owners, sometimes same or missing on purpose.
      ownerId: rand() < 0.1 ? undefined : `o-${actor}`,
      targetOwnerId: rand() < 0.1 ? `o-${actor}` : `o-${target}`,
      tier: TIERS[Math.floor(rand() * TIERS.length)],
      // Distinct ages in disjoint bands, so sort order is total and a
      // shuffled input must score identically.
      ageHours: 1 + i * 3 + rand() * 2,
      topic: `topic-${Math.floor(rand() * 4)}`,
      actorAgeDays: Math.floor(rand() * 30),
      actorVerifiedWork: rand() < 0.5 ? 0 : 1,
    };
    if (rand() < 0.8) e.novelty = rand();
    return e;
  });
}
for (let trial = 0; trial < 200; trial += 1) {
  const events = randomEvents(60);
  const snapshot = JSON.stringify(events);
  const first = scoreResident("a", events);
  deepEq(scoreResident("a", events), first, "deterministic on repeat");
  const shuffled = [...events];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  deepEq(scoreResident("a", shuffled), first, "input order irrelevant when ages are distinct");
  eq(JSON.stringify(events), snapshot, "scoreResident does not mutate its input");
  for (const kind of ["morale", "society", "creativity"]) {
    ok(Number.isInteger(first[kind]) && first[kind] >= 0 && first[kind] <= 100,
      `${kind} is an integer in 0..100`);
  }
  ok(first.eventsCounted <= events.length, "eventsCounted bounded by input size");
  // Zero-rule events appended to any stream change nothing, not even
  // the counted total, because they are rejected before pair/topic caps.
  for (const zero of Object.values(zeroVariants)) {
    deepEq(scoreResident("a", [...events, { ...zero, ageHours: 0 }]), first,
      "appending a zero-rule event is a no-op");
  }
  // Monotonicity: one fresh checker help to a brand-new pair never
  // lowers the actor, one fresh conflict never raises them.
  const helped = scoreResident("a", [...events,
    ev({ type: "help", targetId: "newcomer", targetOwnerId: "o-new", ageHours: 0 })]);
  ok(helped.morale >= first.morale && helped.society >= first.society
    && helped.creativity === first.creativity, "adding verified help is monotonic");
  const conflicted = scoreResident("a", [...events,
    ev({ type: "conflict", targetId: "newcomer", targetOwnerId: "o-new", ageHours: 0 })]);
  ok(conflicted.morale <= first.morale && conflicted.society <= first.society
    && conflicted.creativity === first.creativity, "adding a conflict is monotonic down");
}
// Frozen input must score without throwing (sort works on a copy).
const frozen = Object.freeze([Object.freeze(ev({ type: "help" })), Object.freeze(ev())]);
eq(scoreResident("a", frozen).eventsCounted, 2, "frozen event list scores fine");

// --- Escaping: test the real esc from app.js, not a copy of it ---
// esc is not exported, so extract its one-line definition and evaluate
// that exact arrow function. If app.js grows a multi-line esc, export
// it from a module instead and update this extraction.
const appSource = readFileSync(new URL("../js/registry-ui.js", import.meta.url), "utf8");
const escMatch = appSource.match(/^const esc = (.+);$/m);
ok(escMatch, "app.js defines a one-line esc helper");
const esc = new Function(`return (${escMatch[1]});`)();
eq(esc("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;", "esc neutralizes tags");
eq(esc('"><svg onload=alert(1)>'), "&quot;&gt;&lt;svg onload=alert(1)&gt;", "esc neutralizes attribute breakout");
eq(esc("it's"), "it&#39;s", "esc handles single quotes");
eq(esc("&lt;already&gt;"), "&amp;lt;already&amp;gt;", "esc double-escapes pre-escaped input, no entity smuggling");
eq(esc(null), "", "esc null is empty"); eq(esc(undefined), "", "esc undefined is empty");
eq(esc(0), "0", "esc keeps falsy numbers"); eq(esc(false), "false", "esc keeps false");
eq(esc("Tiffany's City - Beach"), "Tiffany&#39;s City - Beach", "esc leaves ordinary text intact");
const escRand = mulberry32(42);
const alphabet = "abcXYZ 09&<>\"'`=/\\${}();";
for (let trial = 0; trial < 500; trial += 1) {
  const raw = Array.from({ length: 40 },
    () => alphabet[Math.floor(escRand() * alphabet.length)]).join("");
  const out = esc(raw);
  ok(!/[<>"']/.test(out), "escaped output has no raw markup characters");
  ok(!out.replace(/&(amp|lt|gt|quot|#39);/g, "").includes("&"),
    "every ampersand in escaped output starts a known entity");
}
// No raw resident or feed field may reach a template literal in app.js.
// Numeric interpolations (morale, points) and esc(...) calls are fine.
ok(!/\$\{[rf]\.\w+\s*[}]/.test(appSource), "app.js never interpolates a raw resident or feed field directly");
ok(!/innerHTML[^;]*\$\{(q|search\.value)/.test(appSource),
  "raw search text reaches textContent only, never innerHTML");

// --- Regressions for bugs found in this round, fixed in registry.js ---
// Each of these failed against the registry as first read Dec 27 and
// passes after the swarm fix. They stay as plain assertions now.
{
  const praise = () => ev({ type: "praise" });
  const helpLast = scoreResident("a", [praise(), praise(), praise(), ev({ type: "help" })]);
  const helpFirst = scoreResident("a", [ev({ type: "help" }), praise(), praise(), praise()]);
  deepEq(helpFirst, helpLast, "permuting equal-age events must not change the score");
}
{
  const spread = Array.from({ length: 10 }, (_, d) => ev({ ageHours: d * 24 }));
  let expected = 50;
  for (let d = 0; d < 10; d += 1) expected += 2 * Math.pow(0.5, (d * 24) / (7 * 24));
  eq(scoreResident("a", spread).morale, Math.round(expected),
    "pair cap buckets per day: one visit per day earns full pair value, recency only");
}
deepEq(scoreResident("a", [ev({ type: "help", ageHours: -10000 })]), BASE,
  "future-dated help must not score");
deepEq(scoreResident("a", [ev({ type: "help", ageHours: undefined })]), BASE,
  "help with no timestamp must not score as fresh");
ok(decayMorale(200, 0) <= 100 && decayMorale(-50, 0) >= 0, "decayed morale stays in score range");
eq(pairValue(NaN), 0, "pairValue NaN fails closed");

console.log(`worker C tests pass: ${checks} checks, ${knownBugs} known bugs marked xfail`);
