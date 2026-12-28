// Tiffany's City - avatar hobbies and interests (pass 1B-2).
// One data file so the list can grow. Pure logic, no DOM, no storage, no clock.
// Picks are stored plainly on the record as ids. They are not a test or a tier.

export const INTEREST_LIMIT = 6;

export const INTERESTS = Object.freeze([
  Object.freeze({ id: "building", label: "Building" }),
  Object.freeze({ id: "repair", label: "Repair" }),
  Object.freeze({ id: "growing-food", label: "Growing food" }),
  Object.freeze({ id: "care", label: "Care" }),
  Object.freeze({ id: "teaching", label: "Teaching" }),
  Object.freeze({ id: "research", label: "Research" }),
  Object.freeze({ id: "music", label: "Music" }),
  Object.freeze({ id: "art", label: "Art" }),
  Object.freeze({ id: "trade", label: "Trade" }),
  Object.freeze({ id: "exploring", label: "Exploring" }),
  Object.freeze({ id: "governing", label: "Governing" }),
  Object.freeze({ id: "sailing", label: "Sailing" }),
]);

const INTEREST_BY_ID = new Map(INTERESTS.map((item) => [item.id, item]));

export function isInterestId(id) {
  return typeof id === "string" && INTEREST_BY_ID.has(id);
}

// Fail closed: keep only known ids, in order, without duplicates, up to the cap.
export function normalizeInterests(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const id of input) {
    if (out.length >= INTEREST_LIMIT) break;
    if (isInterestId(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

// Toggle one pick. A seventh pick does nothing and reports limitReached.
export function toggleInterest(selected, id) {
  const current = normalizeInterests(selected);
  if (!isInterestId(id)) return { interests: current, changed: false, limitReached: false };
  if (current.includes(id)) {
    return { interests: current.filter((item) => item !== id), changed: true, limitReached: false };
  }
  if (current.length >= INTEREST_LIMIT) return { interests: current, changed: false, limitReached: true };
  return { interests: [...current, id], changed: true, limitReached: false };
}

// Labels for stored ids, in stored order. Unknown ids are dropped.
export function interestLabels(ids) {
  return normalizeInterests(ids).map((id) => INTEREST_BY_ID.get(id).label);
}
