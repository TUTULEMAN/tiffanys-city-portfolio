import assert from "node:assert";
import { INTERESTS, INTEREST_LIMIT, isInterestId } from "../js/interests.js";
import {
  ACTIVITIES, LIFE_STORAGE_KEY, MORALE_MAX, activityFor, stopsFor, emptyStats, normalizeStats,
  applyActivity, statsRows, emptyLife, loadLife, saveLife, lifeFor, markIntroSeen, recordActivity,
} from "../js/life.js";

function memStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    dump: () => Object.fromEntries(data),
  };
}

// --- Places and paths: every interest has one place on the city map ---
assert.equal(Object.keys(ACTIVITIES).length, INTERESTS.length, "one activity per interest");
const builtPlots = new Set(["M1", "B4", "A1", "B2", "R1", "A2", "C2", "S1", "S2", "B6"]);
for (const item of INTERESTS) {
  const activity = activityFor(item.id);
  assert.ok(activity, `activity exists for ${item.id}`);
  assert.ok(builtPlots.has(activity.plotId), `activity for ${item.id} points at a real plot`);
  assert.ok(activity.job.length > 0 && activity.place.length > 0 && activity.task.length > 0,
    `activity for ${item.id} has job, place and task`);
  assert.ok(activity.gains.progress > 0, `activity for ${item.id} awards progress`);
}
assert.equal(activityFor("unknown"), null, "unknown interest has no activity");
assert.equal(activityFor(42), null, "non-string interest has no activity");
assert.equal(activityFor("research").job, "Academia", "research is an academia path");
assert.equal(activityFor("teaching").job, "Academia", "teaching is an academia path");
assert.ok(/complex problem/i.test(activityFor("research").task), "academia research solves complex problems at work");
assert.ok(/shops for/i.test(activityFor("trade").task), "trade shops for skills");
assert.ok(/library/i.test(activityFor("teaching").place + activityFor("teaching").task), "teaching happens at the library");

// --- Route: up to 6 stops, in pick order, no duplicates ---
const six = INTERESTS.slice(0, 7).map((item) => item.id);
const stops = stopsFor(six);
assert.equal(stops.length, INTEREST_LIMIT, "route is capped at 6 stops");
assert.deepEqual(stops.map((s) => s.interestId), six.slice(0, 6), "route follows the pick order");
assert.equal(stopsFor(["music", "music", "bogus", 7, "art"]).length, 2, "route drops duplicates and bad ids");
assert.deepEqual(stopsFor(null), [], "bad route input gives no stops");
assert.deepEqual(stopsFor([]), [], "no picks gives no stops");

// --- Stats: activity gains, morale cap and validation ---
assert.deepEqual(emptyStats(), { tasks: 0, knowledge: 0, morale: 0, progress: 0, paths: [] });
const first = applyActivity(emptyStats(), "research");
assert.equal(first.stats.tasks, 1, "a task is counted");
assert.equal(first.stats.knowledge, 3, "research adds knowledge");
assert.equal(first.stats.progress, 4, "research adds progress");
assert.deepEqual(first.stats.paths, ["research"], "the path is recorded");
assert.equal(first.event.task, "Solves a complex problem at work at a library desk", "the event names the task");
assert.equal(applyActivity(emptyStats(), "bogus"), null, "unknown activity changes nothing");

let capped = emptyStats();
for (let i = 0; i < 60; i++) capped = applyActivity(capped, "care").stats;
assert.equal(capped.morale, MORALE_MAX, "morale stops at the cap");
assert.equal(capped.tasks, 60, "tasks keep counting");
assert.deepEqual(capped.paths, ["care"], "repeated tasks count one path");

assert.deepEqual(normalizeStats({ tasks: -5, knowledge: "9", morale: 1e9, progress: NaN, paths: ["art", "art", "nope", 3] }),
  { tasks: 0, knowledge: 0, morale: MORALE_MAX, progress: 0, paths: ["art"] }, "hostile stats fail closed");
assert.deepEqual(normalizeStats(null), emptyStats(), "missing stats give zeroes");

// Every dashboard row is labelled and names its source.
const rows = statsRows(first.stats);
assert.deepEqual(rows.map((r) => r.key), ["tasks", "knowledge", "morale", "progress", "paths"]);
for (const row of rows) {
  assert.ok(row.label.length > 0 && row.source.length > 0, `stat ${row.key} has a label and a source`);
  assert.ok(row.value !== undefined && row.value !== "", `stat ${row.key} has a value`);
}
assert.equal(rows[0].value, 1);
assert.equal(rows[0].label, "Tasks completed");
assert.equal(rows[1].label, "Knowledge");
assert.equal(rows[2].label, "Morale");
assert.ok(/library|task|activity|count|effort|interest/i.test(rows.map((r) => r.source).join(" ")), "sources say where the numbers come from");

// --- Life store: intro seen once, stats kept per avatar, survives reload ---
let life = emptyLife();
assert.equal(lifeFor(life, "av-a").introSeen, false, "new avatar has not seen the intro");
const mk = (t) => `2026-12-28T10:0${t}:00.000Z`;
life = markIntroSeen({}, "av-a");
assert.equal(lifeFor(life, "av-a").introSeen, true, "intro is marked seen");
assert.equal(lifeFor(life, "av-b").introSeen, false, "seen is per avatar");
const rec = recordActivity(life, "av-a", "growing-food", Date.parse(mk(1)));
assert.ok(rec.event, "recorded activity returns the event");
assert.equal(rec.life.avatars["av-a"].stats.tasks, 1);
assert.equal(rec.life.avatars["av-a"].lastEvent.task, "Tends the vegetable beds at home");
assert.equal(recordActivity(rec.life, "av-a", "bogus").event, null, "unknown activity is ignored");
assert.equal(recordActivity(rec.life, "av-a", "bogus").life.avatars["av-a"].stats.tasks, 1, "ignored activity adds nothing");

const storage = memStorage();
assert.equal(saveLife(storage, rec.life), true, "life store saves");
const reloaded = loadLife(storage);
assert.deepEqual(reloaded.avatars["av-a"].stats, rec.life.avatars["av-a"].stats, "stats survive a reload");
assert.equal(reloaded.avatars["av-a"].introSeen, true, "intro-seen survives a reload");
assert.equal(lifeFor(reloaded, "av-b").stats.tasks, 0, "stats stay per avatar");
assert.ok(storage.dump()[LIFE_STORAGE_KEY].includes("growing-food"), "life store is plain JSON under one key");

assert.deepEqual(loadLife(null), emptyLife(), "no storage gives an empty store");
assert.deepEqual(loadLife(memStorage({ [LIFE_STORAGE_KEY]: "{broken" })), emptyLife(), "bad JSON fails closed");
assert.deepEqual(loadLife(memStorage({ [LIFE_STORAGE_KEY]: JSON.stringify({ avatars: { "": {}, x: { introSeen: "yes", stats: 5 } } }) })),
  { version: 1, avatars: { x: { introSeen: false, stats: emptyStats(), lastEvent: null } } }, "bad rows are cleaned or dropped");
const blocked = { getItem: () => null, setItem: () => { throw new Error("blocked"); } };
assert.equal(saveLife(blocked, rec.life), false, "blocked storage reports failure instead of throwing");

// --- In-world life logic never mentions the mission, targets or hidden checks ---
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../js/life.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
assert.ok(!/\bAGI\b|sandbox|\btier\b|verifier|\bseed\b|\btest\b/i.test(source), "life.js carries no mission or hidden-check wording");
assert.ok(!/\bconsole\s*\./.test(source), "life.js writes nothing to the console");

console.log("all life tests pass");
