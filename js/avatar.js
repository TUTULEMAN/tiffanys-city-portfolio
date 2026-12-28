// Tiffany's City - avatar and onboarding pure logic (pass 1A).
// No DOM and no storage globals here so Node tests can import this file.
// Rule kept in code: every new agent enters the city as a baby, and the
// baby is always derived from the adult design.

export const AVATAR_NAME_MAX = 24;
export const STORAGE_KEY = "tiffanys-city.avatars.v1";
export const STORE_VERSION = 1;
export const PERSONALITY_MIN = 0;
export const PERSONALITY_MAX = 100;
export const PERSONALITY_DEFAULT = 50;
export const DEMO_PROVIDERS = Object.freeze(["github", "google"]);

// Baby proportions. Same colors and preset ids as the adult; only the
// shape changes: large head, small body, bigger eyes, short limbs.
export const BABY_PROPORTIONS = Object.freeze({
  headScale: 1.55,
  bodyScale: 0.62,
  eyeScale: 1.35,
  limbScale: 0.7,
});

export const HAIR_STYLES = Object.freeze([
  { id: "short", label: "Short" },
  { id: "bob", label: "Bob" },
  { id: "long", label: "Long" },
  { id: "bun", label: "Bun" },
  { id: "curly", label: "Curly" },
  { id: "bald", label: "Bald" },
]);

export const HAIR_COLORS = Object.freeze([
  { id: "black", label: "Black", hex: "#24211f" },
  { id: "chestnut", label: "Chestnut", hex: "#6b4226" },
  { id: "auburn", label: "Auburn", hex: "#8a3b24" },
  { id: "honey", label: "Honey", hex: "#b98a4a" },
  { id: "silver", label: "Silver", hex: "#b9b6b0" },
]);

export const BODY_TYPES = Object.freeze([
  { id: "slim", label: "Slim" },
  { id: "average", label: "Average" },
  { id: "sturdy", label: "Sturdy" },
]);

export const CLOTHES = Object.freeze([
  { id: "sand-tee", label: "Sand tee", top: "#c8a97a", pants: "#6b5b45", accent: "#efe4cf" },
  { id: "moss-sweater", label: "Moss sweater", top: "#6f7f5a", pants: "#4c4a3c", accent: "#d9d2b8" },
  { id: "sea-jacket", label: "Sea jacket", top: "#4f6d7a", pants: "#36434b", accent: "#d7e0e3" },
  { id: "clay-tunic", label: "Clay tunic", top: "#a5634a", pants: "#5a4038", accent: "#f0dccf" },
]);

export const GLASSES = Object.freeze([
  { id: "none", label: "None" },
  { id: "round", label: "Round" },
  { id: "square", label: "Square" },
  { id: "half-moon", label: "Half-moon" },
]);

export const SKIN_COLORS = Object.freeze([
  { id: "porcelain", label: "Porcelain", hex: "#f1d6bf" },
  { id: "sand", label: "Sand", hex: "#e2b98f" },
  { id: "honey", label: "Honey", hex: "#c98e5a" },
  { id: "umber", label: "Umber", hex: "#9a6239" },
  { id: "espresso", label: "Espresso", hex: "#6b4229" },
]);

export const HEIGHTS = Object.freeze([
  { id: "short", label: "Short" },
  { id: "medium", label: "Medium" },
  { id: "tall", label: "Tall" },
]);

export const PERSONALITY_TRAITS = Object.freeze([
  { key: "curiosity", label: "Curiosity", help: "How often the agent explores new places and asks new questions." },
  { key: "caution", label: "Caution", help: "How carefully the agent checks risk before it acts." },
  { key: "sociability", label: "Sociability", help: "How much the agent seeks neighbors and other agents." },
  { key: "persistence", label: "Persistence", help: "How long the agent keeps trying when a task is hard." },
  { key: "creativity", label: "Creativity", help: "How often the agent tries new ideas and new ways to solve things." },
]);

const DESIGN_FIELDS = Object.freeze([
  ["hairStyle", HAIR_STYLES, "hair style"],
  ["hairColor", HAIR_COLORS, "hair color"],
  ["bodyType", BODY_TYPES, "body type"],
  ["clothes", CLOTHES, "clothes"],
  ["glasses", GLASSES, "glasses"],
  ["skin", SKIN_COLORS, "skin color"],
  ["height", HEIGHTS, "height"],
]);

const BAD_NAME_CHARS = /[\u0000-\u001f\u007f<>]/;

const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const hasPreset = (list, id) => typeof id === "string" && list.some((item) => item.id === id);

export function defaultDesign() {
  return {
    name: "",
    hairStyle: "short",
    hairColor: "chestnut",
    bodyType: "average",
    clothes: "sand-tee",
    glasses: "none",
    skin: "honey",
    height: "medium",
  };
}

// Fail closed: every preset id must match, and the name must be short
// clean text. Returns errors instead of throwing so the UI can show them.
export function validateDesign(input) {
  if (!isPlainObject(input)) {
    return { ok: false, errors: ["Avatar design must be an object."], design: null };
  }
  const errors = [];
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) errors.push("Name is required.");
  else if (name.length > AVATAR_NAME_MAX) errors.push(`Name must be ${AVATAR_NAME_MAX} characters or fewer.`);
  else if (BAD_NAME_CHARS.test(name)) errors.push("Name must not contain <, >, or control characters.");

  const design = { name };
  for (const [field, list, label] of DESIGN_FIELDS) {
    if (!hasPreset(list, input[field])) errors.push(`Pick a valid ${label}.`);
    design[field] = input[field];
  }
  return { ok: errors.length === 0, errors, design: errors.length === 0 ? design : null };
}

// Clamp each trait to 0..100 as an integer. Missing or non-number values
// fail closed to the neutral default of 50, never NaN.
export function clampPersonality(input) {
  const source = isPlainObject(input) ? input : {};
  const out = {};
  for (const { key } of PERSONALITY_TRAITS) {
    const raw = source[key];
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : PERSONALITY_DEFAULT;
    out[key] = Math.round(Math.min(PERSONALITY_MAX, Math.max(PERSONALITY_MIN, value)));
  }
  return out;
}

// The baby is never edited directly. It always copies the adult's colors,
// hair style, clothes palette and glasses, and adds soft proportions.
export function deriveBaby(adultDesign) {
  const source = isPlainObject(adultDesign) ? adultDesign : {};
  if (!validateDesign(source).ok) {
    throw new Error("Cannot derive a baby from an invalid adult design.");
  }
  return {
    stage: "baby",
    name: source.name,
    hairStyle: source.hairStyle,
    hairColor: source.hairColor,
    bodyType: source.bodyType,
    clothes: source.clothes,
    glasses: source.glasses,
    skin: source.skin,
    height: source.height,
    proportions: { ...BABY_PROPORTIONS },
  };
}

// Only clearly simulated sign-in values are stored. No password or token
// field is read, and unknown demo providers fail closed.
export function normalizeProvider(provider) {
  if (provider === null || provider === undefined) return null;
  if (!isPlainObject(provider) || provider.simulated !== true || !DEMO_PROVIDERS.includes(provider.id)) {
    throw new Error("Unsupported demo provider.");
  }
  return { id: provider.id, simulated: true };
}

export function createAvatar({ id, design, personality, provider = null, now = Date.now(), createdAt = null }) {
  if (typeof id !== "string" || id.trim() === "") throw new Error("Avatar id is required.");
  const checked = validateDesign(design);
  if (!checked.ok) throw new Error(checked.errors.join(" "));
  const born = deriveBaby(checked.design);
  const stamp = typeof createdAt === "string" && createdAt !== "" ? createdAt : new Date(now).toISOString();
  return {
    id: id.trim(),
    design: checked.design,
    stage: "baby",
    baby: born,
    personality: clampPersonality(personality),
    provider: normalizeProvider(provider),
    createdAt: stamp,
  };
}

// Rebuild one stored avatar. Invalid rows return null so callers can drop
// them. The baby is always re-derived, even if a stored row claims another
// stage, so the baby rule cannot be bypassed through storage.
export function normalizeStoredAvatar(raw) {
  if (!isPlainObject(raw) || typeof raw.id !== "string" || raw.id.trim() === "") return null;
  const checked = validateDesign(raw.design);
  if (!checked.ok) return null;
  let provider;
  try {
    provider = normalizeProvider(raw.provider);
  } catch {
    return null;
  }
  return {
    id: raw.id.trim(),
    design: checked.design,
    stage: "baby",
    baby: deriveBaby(checked.design),
    personality: clampPersonality(raw.personality),
    provider,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
  };
}

export function emptyStore() {
  return { version: STORE_VERSION, activeId: null, avatars: [] };
}

function cleanStore(store) {
  if (!isPlainObject(store) || !Array.isArray(store.avatars)) return emptyStore();
  const seen = new Set();
  const avatars = [];
  for (const raw of store.avatars) {
    const avatar = normalizeStoredAvatar(raw);
    if (!avatar || seen.has(avatar.id)) continue;
    seen.add(avatar.id);
    avatars.push(avatar);
  }
  const activeId = typeof store.activeId === "string" && seen.has(store.activeId)
    ? store.activeId
    : (avatars[0] ? avatars[0].id : null);
  return { version: STORE_VERSION, activeId, avatars };
}

// storage is any object with getItem/setItem (window.localStorage in the
// browser, a small Map wrapper in tests). Any bad data fails closed.
export function loadStore(storage) {
  if (!storage || typeof storage.getItem !== "function") return emptyStore();
  let parsed;
  try {
    parsed = JSON.parse(storage.getItem(STORAGE_KEY));
  } catch {
    return emptyStore();
  }
  return cleanStore(parsed);
}

export function saveStore(storage, store) {
  if (!storage || typeof storage.setItem !== "function") return false;
  const clean = cleanStore(store);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

// Add a new avatar or replace an existing one by id. The saved avatar
// becomes the active one shown in the top-left button.
export function upsertAvatar(store, avatar) {
  const current = cleanStore(store);
  const clean = normalizeStoredAvatar(avatar);
  if (!clean) return current;
  const exists = current.avatars.some((item) => item.id === clean.id);
  const avatars = exists
    ? current.avatars.map((item) => (item.id === clean.id ? clean : item))
    : [...current.avatars, clean];
  return { version: STORE_VERSION, activeId: clean.id, avatars };
}

export function activeAvatar(store) {
  if (!isPlainObject(store) || !Array.isArray(store.avatars)) return null;
  return store.avatars.find((item) => item.id === store.activeId) || null;
}
