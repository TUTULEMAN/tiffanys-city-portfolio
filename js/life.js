// Tiffany's City - avatar life and statistics pure logic (pass 1B-4).
// No DOM and no storage globals here so Node tests can import this file.
import { INTEREST_LIMIT, isInterestId } from "./interests.js";

export const LIFE_STORAGE_KEY = "tiffanys-city.life.v1";
export const LIFE_VERSION = 1;
export const MORALE_MAX = 100;
export const STAT_MAX = 999999;

// One place and one task per interest. plotId names a built plot on the city map.
// The job follows the interest: the academia paths solve complex problems at work.
export const ACTIVITIES = Object.freeze({
  building: Object.freeze({ job: "Builder", plotId: "A1", place: "Cedar Lakehouse Study", task: "Joins the builders at the lakehouse site", gains: Object.freeze({ knowledge: 1, morale: 0, progress: 3 }) }),
  repair: Object.freeze({ job: "Repairer", plotId: "A2", place: "Brick Courtyard Residence", task: "Fixes a courtyard gate", gains: Object.freeze({ knowledge: 1, morale: 1, progress: 2 }) }),
  "growing-food": Object.freeze({ job: "Grower", plotId: "R1", place: "Gables Family House garden", task: "Tends the vegetable beds at home", gains: Object.freeze({ knowledge: 1, morale: 2, progress: 2 }) }),
  care: Object.freeze({ job: "Carer", plotId: "C2", place: "Terraced Stone Villa", task: "Looks after a neighbour", gains: Object.freeze({ knowledge: 0, morale: 3, progress: 2 }) }),
  teaching: Object.freeze({ job: "Academia", plotId: "B6", place: "Botanical Reading Hall library", task: "Teaches a reading circle at the library", gains: Object.freeze({ knowledge: 2, morale: 1, progress: 3 }) }),
  research: Object.freeze({ job: "Academia", plotId: "B6", place: "Botanical Reading Hall library", task: "Solves a complex problem at work at a library desk", gains: Object.freeze({ knowledge: 3, morale: 0, progress: 4 }) }),
  music: Object.freeze({ job: "Musician", plotId: "B2", place: "Curved Glass Pavilion", task: "Rehearses a song on the pavilion stage", gains: Object.freeze({ knowledge: 0, morale: 3, progress: 2 }) }),
  art: Object.freeze({ job: "Artist", plotId: "B2", place: "Curved Glass Pavilion", task: "Sketches the pavilion arches", gains: Object.freeze({ knowledge: 1, morale: 2, progress: 2 }) }),
  trade: Object.freeze({ job: "Trader", plotId: "M1", place: "Glass Horizon Skyscraper shops", task: "Shops for a new skill at the market stalls", gains: Object.freeze({ knowledge: 1, morale: 1, progress: 3 }) }),
  exploring: Object.freeze({ job: "Explorer", plotId: "S1", place: "Driftwood Beach House", task: "Surveys a new path along the boardwalk", gains: Object.freeze({ knowledge: 1, morale: 2, progress: 2 }) }),
  governing: Object.freeze({ job: "Civic lead", plotId: "B4", place: "Atrium Commons Tower", task: "Chairs a residents meeting at the civic chamber", gains: Object.freeze({ knowledge: 1, morale: 1, progress: 3 }) }),
  sailing: Object.freeze({ job: "Sailor", plotId: "S2", place: "Dune Overlook Villa", task: "Rigs a small sail at the jetty", gains: Object.freeze({ knowledge: 1, morale: 2, progress: 2 }) }),
});

const STAT_SOURCES = Object.freeze({
  tasks: "Counts every finished activity.",
  knowledge: "From skill tasks: research, teaching, building, repair, growing food, art, trade, exploring, governing and sailing.",
  morale: "From spirit tasks: care, music, art, growing food, repair, exploring, governing and sailing.",
  progress: "From the effort of every finished task.",
  paths: "Counts each interest that has finished at least one task.",
});

const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const toStat = (value, max) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.floor(value)));
};

export function activityFor(interestId) {
  return isInterestId(interestId) ? ACTIVITIES[interestId] : null;
}

// The avatar's route: one stop per chosen interest, in pick order, never more than 6.
export function stopsFor(interests) {
  if (!Array.isArray(interests)) return [];
  const stops = [];
  for (const id of interests) {
    if (stops.length >= INTEREST_LIMIT) break;
    const activity = activityFor(id);
    if (!activity || stops.some((stop) => stop.interestId === id)) continue;
    stops.push(Object.freeze({ interestId: id, plotId: activity.plotId, job: activity.job }));
  }
  return stops;
}

export function emptyStats() {
  return { tasks: 0, knowledge: 0, morale: 0, progress: 0, paths: [] };
}

// Fail closed: only finite numbers and known interest ids survive.
export function normalizeStats(raw) {
  const source = isPlainObject(raw) ? raw : {};
  const paths = [];
  if (Array.isArray(source.paths)) {
    for (const id of source.paths) {
      if (isInterestId(id) && !paths.includes(id)) paths.push(id);
    }
  }
  return {
    tasks: toStat(source.tasks, STAT_MAX),
    knowledge: toStat(source.knowledge, STAT_MAX),
    morale: toStat(source.morale, MORALE_MAX),
    progress: toStat(source.progress, STAT_MAX),
    paths,
  };
}

// One finished activity: adds its gains and returns the new stats plus a plain event.
export function applyActivity(stats, interestId) {
  const activity = activityFor(interestId);
  if (!activity) return null;
  const base = normalizeStats(stats);
  const next = {
    tasks: Math.min(STAT_MAX, base.tasks + 1),
    knowledge: Math.min(STAT_MAX, base.knowledge + activity.gains.knowledge),
    morale: Math.min(MORALE_MAX, base.morale + activity.gains.morale),
    progress: Math.min(STAT_MAX, base.progress + activity.gains.progress),
    paths: base.paths.includes(interestId) ? base.paths : [...base.paths, interestId],
  };
  return {
    stats: next,
    event: {
      interestId,
      job: activity.job,
      place: activity.place,
      task: activity.task,
      gains: { tasks: 1, ...activity.gains },
    },
  };
}

// Dashboard rows: every number is labelled with where it comes from.
export function statsRows(stats) {
  const clean = normalizeStats(stats);
  return [
    { key: "tasks", label: "Tasks completed", value: clean.tasks, source: STAT_SOURCES.tasks },
    { key: "knowledge", label: "Knowledge", value: clean.knowledge, source: STAT_SOURCES.knowledge },
    { key: "morale", label: "Morale", value: `${clean.morale} / ${MORALE_MAX}`, source: STAT_SOURCES.morale },
    { key: "progress", label: "Progress", value: clean.progress, source: STAT_SOURCES.progress },
    { key: "paths", label: "Paths tried", value: clean.paths.length, source: STAT_SOURCES.paths },
  ];
}

export function emptyLife() {
  return { version: LIFE_VERSION, avatars: {} };
}

function cleanEntry(raw) {
  const source = isPlainObject(raw) ? raw : {};
  const last = isPlainObject(source.lastEvent) && isInterestId(source.lastEvent.interestId)
    ? {
      interestId: source.lastEvent.interestId,
      task: typeof source.lastEvent.task === "string" ? source.lastEvent.task.slice(0, 200) : "",
      at: toStat(source.lastEvent.at, Number.MAX_SAFE_INTEGER),
    }
    : null;
  return {
    introSeen: source.introSeen === true,
    stats: normalizeStats(source.stats),
    lastEvent: last,
  };
}

export function normalizeLife(raw) {
  if (!isPlainObject(raw) || !isPlainObject(raw.avatars)) return emptyLife();
  const avatars = {};
  for (const [id, entry] of Object.entries(raw.avatars)) {
    if (typeof id !== "string" || id.trim() === "") continue;
    avatars[id] = cleanEntry(entry);
  }
  return { version: LIFE_VERSION, avatars };
}

// storage is any object with getItem/setItem. Any bad data fails closed.
export function loadLife(storage) {
  if (!storage || typeof storage.getItem !== "function") return emptyLife();
  let parsed;
  try {
    parsed = JSON.parse(storage.getItem(LIFE_STORAGE_KEY));
  } catch {
    return emptyLife();
  }
  return normalizeLife(parsed);
}

export function saveLife(storage, life) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    storage.setItem(LIFE_STORAGE_KEY, JSON.stringify(normalizeLife(life)));
    return true;
  } catch {
    return false;
  }
}

export function lifeFor(life, avatarId) {
  const clean = normalizeLife(life);
  return Object.hasOwn(clean.avatars, avatarId) ? clean.avatars[avatarId] : cleanEntry(null);
}

export function markIntroSeen(life, avatarId) {
  const clean = normalizeLife(life);
  const entry = cleanEntry(clean.avatars[avatarId]);
  entry.introSeen = true;
  return { ...clean, avatars: { ...clean.avatars, [avatarId]: entry } };
}

export function recordActivity(life, avatarId, interestId, nowMs = Date.now()) {
  const clean = normalizeLife(life);
  const result = applyActivity(cleanEntry(clean.avatars[avatarId]).stats, interestId);
  if (!result) return { life: clean, event: null };
  const entry = cleanEntry(clean.avatars[avatarId]);
  entry.stats = result.stats;
  entry.lastEvent = { interestId, task: result.event.task, at: toStat(nowMs, Number.MAX_SAFE_INTEGER) };
  return {
    life: { ...clean, avatars: { ...clean.avatars, [avatarId]: entry } },
    event: result.event,
  };
}
