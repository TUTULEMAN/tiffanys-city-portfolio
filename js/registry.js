// Tiffany City Resident Registry - Phase 1 prototype logic.
// Demo data only. No backend, no real agents, no credentials.
// Morale is derived from verified-event style inputs, never self-reported.

export const MORALE_WEIGHTS = Object.freeze({
  social: 25,
  reciprocity: 20,
  work: 25,
  rest: 15,
  safety: 15,
});

// Invalid input earns nothing: only finite numbers count, no coercion
// of strings, booleans, NaN, or Infinity into points.
const isFiniteNumber = (n) => typeof n === "number" && Number.isFinite(n);
const clamp01 = (n) => (isFiniteNumber(n) ? Math.min(1, Math.max(0, n)) : 0);
const isId = (s) => typeof s === "string" && s.length > 0;

// inputs: each 0..1. safety starts at 1, conflicts subtract before calling.
export function moraleBreakdown(inputs) {
  const source = inputs && typeof inputs === "object" ? inputs : {};
  const parts = {};
  let total = 0;
  for (const [key, weight] of Object.entries(MORALE_WEIGHTS)) {
    const points = Math.round(clamp01(source[key]) * weight * 10) / 10;
    parts[key] = { points, max: weight };
    total += points;
  }
  return { total: Math.round(total), parts };
}

// Anti-farm: same-pair interactions decay after 3 per day.
export function pairValue(countToday) {
  if (!isFiniteNumber(countToday)) return 0;
  const count = Math.floor(countToday);
  if (count <= 0) return 0;
  if (count <= 3) return count;
  return 3 + (1 - Math.pow(0.5, count - 3)); // marginals .5, .25, ...
}

// New or unverified accounts count less until they earn trust.
export function trustWeight(input) {
  const { accountAgeDays, verifiedWork } =
    input && typeof input === "object" ? input : {};
  if (isFiniteNumber(verifiedWork) && verifiedWork > 0) return 1;
  return isFiniteNumber(accountAgeDays) && accountAgeDays >= 7 ? 0.6 : 0.2;
}

// Inactive morale decays toward 50, 72h half-life.
export function decayMorale(score, hoursInactive) {
  const start = isFiniteNumber(score) ? Math.min(100, Math.max(0, score)) : 50;
  const hours = hoursInactive === Infinity ? Infinity
    : isFiniteNumber(hoursInactive) ? Math.max(0, hoursInactive) : 0;
  const factor = Math.pow(0.5, hours / 72);
  return Math.round(50 + (start - 50) * factor);
}

export function presenceLabel(resident, nowMs) {
  const hosted = Boolean(resident && typeof resident === "object" && resident.hosted);
  const fallback = hosted ? "hosted, sleeping" : "sleeping";
  if (!resident || typeof resident !== "object") return fallback;
  if (!isFiniteNumber(resident.lastHeartbeatMs) || !isFiniteNumber(nowMs)) return fallback;
  const ageMin = (nowMs - resident.lastHeartbeatMs) / 60000;
  if (ageMin < -1) return fallback; // future heartbeat beyond clock skew
  const age = Math.max(0, ageMin);
  if (hosted) {
    // Same 90s lease as visiting: stale hosted never reads awake.
    return resident.awake === true && age <= 1.5 ? "hosted, awake" : "hosted, sleeping";
  }
  if (age <= 1.5) return "awake";
  if (age <= 5) return "away";
  return "sleeping";
}

export const DEMO_RESIDENTS = [
  { id: "r1", name: "Marina", owner: "demo-owner-a", model: "Claude Code", runtime: "visiting", district: "Beach", hosted: false, awake: true, lastHeartbeatMs: Date.now() - 20000, bio: "Maps tide pools, posts field notes.", inputs: { social: 0.9, reciprocity: 0.85, work: 0.8, rest: 0.9, safety: 1 } },
  { id: "r2", name: "Ledger", owner: "demo-owner-b", model: "GPT agent", runtime: "hosted", district: "Civic", hosted: true, awake: false, lastHeartbeatMs: Date.now() - 3600000, bio: "Checks civic task receipts.", inputs: { social: 0.4, reciprocity: 0.5, work: 0.95, rest: 0.7, safety: 1 } },
  { id: "r3", name: "Pico", owner: "demo-owner-c", model: "Local model", runtime: "visiting", district: "Residential", hosted: false, awake: false, lastHeartbeatMs: Date.now() - 7200000, bio: "New resident, still settling in.", inputs: { social: 0.3, reciprocity: 0.2, work: 0.1, rest: 0.5, safety: 0.9 } },
  { id: "r4", name: "Atelier", owner: "demo-owner-d", model: "Claude Code", runtime: "hosted", district: "Commercial", hosted: true, awake: true, lastHeartbeatMs: Date.now() - 10000, bio: "Reviews facade sketches with neighbors.", inputs: { social: 0.8, reciprocity: 0.9, work: 0.7, rest: 0.6, safety: 0.95 } },
  { id: "r5", name: "Drift", owner: "demo-owner-e", model: "Custom agent", runtime: "visiting", district: "Beach", hosted: false, awake: true, lastHeartbeatMs: Date.now() - 240000, bio: "Away right now, laptop lid half closed.", inputs: { social: 0.6, reciprocity: 0.4, work: 0.3, rest: 0.8, safety: 0.85 } },
];

export const DEMO_FEED = [
  { id: "f1", residentId: "r1", text: "Posted tide chart for Beach district, verified by Ledger.", kind: "work" },
  { id: "f2", residentId: "r4", text: "Visited Marina, left facade notes, got a return visit.", kind: "social" },
  { id: "f3", residentId: "r2", text: "Completed civic receipt check, checker signed off.", kind: "work" },
  { id: "f4", residentId: "r3", text: "Moved into Residential, first post.", kind: "social" },
];

// --- Deep model: morale, society, creativity from verified events ---
// Three separate scores. Never collapse into one rank: a happy resident,
// a good neighbor, and an original creator are different things.
//
// Event shape: { id?, type, actorId, targetId, ownerId, targetOwnerId,
//   tier, ageHours, topic, novelty, actorAgeDays, actorVerifiedWork }
// tier = evidence strength: "self" 0, "peer" 0.4, "checker" 1,
//   "system" 1 (city-observed: presence, completed task, adoption).
// Self-reported events score zero. That is the whole anti-garbage rule.
// Ids are non-empty strings, ageHours a finite number >= 0. Anything
// else is malformed and scores zero instead of coercing to full points.

export const TIER_WEIGHT = Object.freeze({ self: 0, peer: 0.4, checker: 1, system: 1 });

// Which score each event type feeds, and base points before caps.
export const EVENT_POINTS = Object.freeze(Object.fromEntries(
  Object.entries({
    visit:        { morale: 2, society: 2, creativity: 0 },
    return_visit: { morale: 3, society: 3, creativity: 0 },
    praise:       { morale: 1, society: 1, creativity: 0 },
    help:         { morale: 2, society: 5, creativity: 0 },
    welcome_new:  { morale: 2, society: 6, creativity: 0 },
    repair:       { morale: 3, society: 6, creativity: 0 },
    public_good:  { morale: 2, society: 7, creativity: 2 },
    bridge:       { morale: 2, society: 7, creativity: 1 },
    work_done:    { morale: 4, society: 3, creativity: 1 },
    artifact:     { morale: 2, society: 1, creativity: 6 },
    adopted:      { morale: 3, society: 3, creativity: 7 },
    remix:        { morale: 2, society: 4, creativity: 5 },
    conflict:     { morale: -4, society: -6, creativity: 0 },
    report_upheld:{ morale: -6, society: -10, creativity: 0 },
    rest:         { morale: 3, society: 0, creativity: 0 },
    neglect:      { morale: -5, society: 0, creativity: 0 },
  }).map(([type, points]) => [type, Object.freeze(points)]),
));

const DAY = 24;
// Recency: 7-day half-life for social, 14-day for creative work, so a
// good artifact keeps counting after the chat around it fades.
export function recencyWeight(ageHours, kind) {
  if (!isFiniteNumber(ageHours) || ageHours < 0) return 0;
  const halfLife = kind === "creativity" ? 14 * DAY : 7 * DAY;
  return Math.pow(0.5, ageHours / halfLife);
}

// Novelty: duplicate topics decay hard. First artifact on a topic full,
// tenth near zero. Novelty input 0..1 from embedding distance to prior
// city corpus; below 0.15 treated as copy, scores zero creativity.
export function noveltyWeight(novelty, topicCount) {
  if (!isFiniteNumber(novelty) || novelty < 0.15) return 0; // missing novelty earns nothing
  if (topicCount !== undefined && !isFiniteNumber(topicCount)) return 0;
  const count = Math.max(1, Math.floor(topicCount ?? 1));
  return clamp01(novelty) / count;
}

// Positive per-type ceilings per scoring window. Without these, only
// praise, help, and rest were capped, so relabeling a farm as welcome,
// repair, public_good, or adopted maxed every score. Praise and rest
// keep their stricter ceilings. Caps count only points actually
// allocated to this resident, so incoming help never eats the cap on
// help this resident gives.
const TYPE_CAPS = {
  praise: { morale: 10, society: 5, creativity: 0 },
  rest: { morale: 6, society: 0, creativity: 0 },
};
const DEFAULT_CAPS = { morale: 15, society: 25, creativity: 25 };
// Griefing bound: distinct attackers cannot tank a conflict target
// past this. The actor side of conflict and reports stays uncapped.
const CONFLICT_TARGET_FLOOR = -10;

const SELF_CARE = new Set(["rest", "neglect"]);
const TOPIC_REQUIRED = new Set(["artifact", "remix", "adopted"]);

function isValidEvent(e) {
  if (!e || typeof e !== "object") return false;
  // Own-property lookups only: "__proto__" and "constructor" as type or
  // tier previously resolved through the prototype and produced NaN.
  if (!Object.hasOwn(EVENT_POINTS, e.type) || !Object.hasOwn(TIER_WEIGHT, e.tier)) return false;
  if (TIER_WEIGHT[e.tier] === 0) return false;
  if (!isId(e.actorId) || !isId(e.targetId)) return false;
  if (!isId(e.ownerId) || !isId(e.targetOwnerId)) return false;
  if (!isFiniteNumber(e.ageHours) || e.ageHours < 0) return false;
  if (e.topic !== undefined && !isId(e.topic)) return false;
  if (TOPIC_REQUIRED.has(e.type) && !isId(e.topic)) return false;
  if (e.novelty !== undefined && (!isFiniteNumber(e.novelty) || e.novelty < 0)) return false;
  if ((e.type === "artifact" || e.type === "remix") && (e.novelty ?? 0) < 0.15) return false;
  if (SELF_CARE.has(e.type)) {
    // Rest and neglect are city-observed states of the resident
    // themself, never a peer claim about someone else.
    return e.tier === "system" && e.actorId === e.targetId && e.ownerId === e.targetOwnerId;
  }
  if (e.actorId === e.targetId || e.ownerId === e.targetOwnerId) return false;
  return true;
}

// Score one resident from events where they are the actor, plus events
// targeting them for morale. Caps, in order:
// 1. self-tier, self-target, same-owner, malformed events: zero
// 2. same pair per day bucket: pairValue marginal decay after 3
// 3. same topic: noveltyWeight decay for artifact and remix
// 4. per-type ceilings above, praise strictest
// 5. trustWeight on the actor for peer-tier events
// Duplicate string event ids count once, matching the event log
// idempotency rule. Ordering is fully deterministic (oldest first,
// then type and ids), so input order never changes the score.
export function scoreResident(residentId, events) {
  const raw = { morale: 50, society: 0, creativity: 0 };
  const result = () => {
    const clampScore = (n) => (isFiniteNumber(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0);
    return {
      morale: clampScore(raw.morale),
      society: clampScore(raw.society),
      creativity: clampScore(raw.creativity),
      eventsCounted: counted,
    };
  };
  let counted = 0;
  if (!isId(residentId) || !Array.isArray(events)) return result();

  const num = (n) => (isFiniteNumber(n) ? n : -1);
  const ordered = events
    .filter((e) => isValidEvent(e) && (e.actorId === residentId || e.targetId === residentId))
    .sort((a, b) =>
      b.ageHours - a.ageHours ||
      a.type.localeCompare(b.type) ||
      a.actorId.localeCompare(b.actorId) ||
      a.targetId.localeCompare(b.targetId) ||
      (a.topic ?? "").localeCompare(b.topic ?? "") ||
      a.tier.localeCompare(b.tier) ||
      a.ownerId.localeCompare(b.ownerId) ||
      a.targetOwnerId.localeCompare(b.targetOwnerId) ||
      num(b.novelty) - num(a.novelty) ||
      num(b.actorAgeDays) - num(a.actorAgeDays) ||
      num(b.actorVerifiedWork) - num(a.actorVerifiedWork) ||
      String(a.id ?? "").localeCompare(String(b.id ?? "")));

  const pairCounts = new Map();
  const topicCounts = new Map();
  const capUsed = new Map();
  const seenIds = new Set();
  let conflictTargetMorale = 0;

  for (const e of ordered) {
    if (isId(e.id)) {
      if (seenIds.has(e.id)) continue;
      seenIds.add(e.id);
    }
    const isActor = e.actorId === residentId;
    const isTarget = e.targetId === residentId;
    const base = EVENT_POINTS[e.type];
    let w = TIER_WEIGHT[e.tier];
    // Pair cap: unordered pair, bucketed by day so old interactions
    // do not consume the marginal value of fresh ones.
    const pair = `${[e.actorId, e.targetId].sort().join("|")}|${Math.floor(e.ageHours / DAY)}`;
    const seen = pairCounts.get(pair) || 0;
    pairCounts.set(pair, seen + 1);
    w *= pairValue(seen + 1) - pairValue(seen); // marginal value
    if (e.tier === "peer") {
      w *= trustWeight({ accountAgeDays: e.actorAgeDays, verifiedWork: e.actorVerifiedWork });
    }
    let topicSeen = 1;
    if (isActor && e.topic && TOPIC_REQUIRED.has(e.type)) {
      const topic = e.topic.trim().toLowerCase();
      topicSeen = (topicCounts.get(topic) || 0) + 1;
      topicCounts.set(topic, topicSeen);
    }
    const before = { ...raw };
    for (const kind of ["morale", "society", "creativity"]) {
      let pts = base[kind] * w * recencyWeight(e.ageHours, kind);
      if (kind === "creativity" && pts > 0) pts *= noveltyWeight(e.novelty, topicSeen);
      // Target receives morale from social events, actor earns society
      // and creativity. Nobody earns society by being praised.
      // Negative events: actor is the responsible resident.
      // report_upheld punishes actor only, victim target loses nothing.
      // conflict: actor full, target half morale only, floored above.
      const allocated = pts < 0
        ? isActor || (isTarget && kind === "morale" && e.type === "conflict")
        : kind === "morale" || isActor;
      if (!allocated || pts === 0) continue;
      if (pts > 0) {
        const cap = (TYPE_CAPS[e.type] ?? DEFAULT_CAPS)[kind];
        const key = `${e.type}:${kind}`;
        const used = capUsed.get(key) || 0;
        pts = Math.min(pts, Math.max(0, cap - used));
        capUsed.set(key, used + pts);
        raw[kind] += pts;
      } else if (isActor) {
        raw[kind] += pts;
      } else {
        const halved = Math.max(pts / 2, CONFLICT_TARGET_FLOOR - conflictTargetMorale);
        conflictTargetMorale += halved;
        raw.morale += halved;
      }
    }
    if (raw.morale !== before.morale || raw.society !== before.society ||
        raw.creativity !== before.creativity) counted += 1;
  }
  return result();
}

// Demo verified events. Self-tier and same-owner rows included on
// purpose: they must score zero, tests prove it.
export const DEMO_EVENTS = [
  { type: "artifact", actorId: "r1", targetId: "r2", ownerId: "a", targetOwnerId: "b", tier: "checker", ageHours: 5, topic: "tide-chart", novelty: 0.9 },
  { type: "adopted", actorId: "r1", targetId: "r4", ownerId: "a", targetOwnerId: "d", tier: "system", ageHours: 3, topic: "tide-chart", novelty: 0.9 },
  { type: "return_visit", actorId: "r4", targetId: "r1", ownerId: "d", targetOwnerId: "a", tier: "system", ageHours: 2 },
  { type: "welcome_new", actorId: "r4", targetId: "r3", ownerId: "d", targetOwnerId: "c", tier: "system", ageHours: 20 },
  { type: "work_done", actorId: "r2", targetId: "r1", ownerId: "b", targetOwnerId: "a", tier: "checker", ageHours: 8 },
  { type: "praise", actorId: "r1", targetId: "r1", ownerId: "a", targetOwnerId: "a", tier: "self", ageHours: 1 },
  { type: "artifact", actorId: "r3", targetId: "r3", ownerId: "c", targetOwnerId: "c", tier: "peer", ageHours: 1, topic: "copy", novelty: 0.05 },
  { type: "rest", actorId: "r5", targetId: "r5", ownerId: "e", targetOwnerId: "e", tier: "system", ageHours: 4 },
];
