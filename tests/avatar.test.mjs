import assert from "node:assert";
import {
  STORAGE_KEY, BABY_PROPORTIONS, defaultDesign, validateDesign,
  deriveBaby, createAvatar, normalizeStoredAvatar, normalizeProvider,
  loadStore, saveStore, upsertAvatar, setActiveAvatar, activeAvatar, emptyStore,
} from "../js/avatar.js";

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    dump: () => Object.fromEntries(map),
  };
}

const goodDesign = (over = {}) => ({ ...defaultDesign(), name: "Marina", ...over });
const goodInterests = ["building", "care", "music"];

// --- Avatar validation (fail closed) ---
{
  const ok = validateDesign(goodDesign({ name: "  Marina  " }));
  assert.equal(ok.ok, true);
  assert.equal(ok.design.name, "Marina", "name is trimmed");
  assert.equal(validateDesign(null).ok, false, "null design rejected");
  assert.equal(validateDesign([]).ok, false, "array design rejected");
  assert.equal(validateDesign("x").ok, false, "string design rejected");
  assert.equal(validateDesign(goodDesign({ name: "" })).ok, false, "empty name rejected");
  assert.equal(validateDesign(goodDesign({ name: "   " })).ok, false, "blank name rejected");
  assert.equal(validateDesign(goodDesign({ name: "a".repeat(25) })).ok, false, "long name rejected");
  assert.equal(validateDesign(goodDesign({ name: "a".repeat(24) })).ok, true, "24 chars accepted");
  assert.equal(validateDesign(goodDesign({ name: "Bad<Name" })).ok, false, "markup char rejected");
  assert.equal(validateDesign(goodDesign({ name: "Bad>Name" })).ok, false, "markup char rejected");
  assert.equal(validateDesign(goodDesign({ name: "Line\nBreak" })).ok, false, "control char rejected");
  assert.equal(validateDesign(goodDesign({ hairStyle: "mohawk" })).ok, false, "unknown hair style rejected");
  assert.equal(validateDesign(goodDesign({ hairColor: "neon" })).ok, false, "unknown hair color rejected");
  assert.equal(validateDesign(goodDesign({ bodyType: "giant" })).ok, false, "unknown body type rejected");
  assert.equal(validateDesign(goodDesign({ clothes: "armor" })).ok, false, "unknown clothes rejected");
  assert.equal(validateDesign(goodDesign({ glasses: "visor" })).ok, false, "unknown glasses rejected");
  assert.equal(validateDesign(goodDesign({ skin: "green" })).ok, false, "unknown skin rejected");
  assert.equal(validateDesign(goodDesign({ height: "towering" })).ok, false, "unknown height rejected");
  const missing = goodDesign();
  delete missing.glasses;
  assert.equal(validateDesign(missing).ok, false, "missing field rejected");
  assert.equal(validateDesign(goodDesign()).design.password, undefined, "no password field is read");
}

// --- Baby derivation rule ---
{
  const adult = goodDesign({ hairStyle: "bun", hairColor: "auburn", clothes: "sea-jacket", glasses: "round", skin: "umber", height: "tall" });
  const baby = deriveBaby(adult);
  assert.equal(baby.stage, "baby");
  assert.equal(baby.name, adult.name);
  for (const field of ["skin", "hairColor", "hairStyle", "clothes", "glasses", "height"]) {
    assert.equal(baby[field], adult[field], `baby keeps adult ${field}`);
  }
  assert.deepEqual(baby.proportions, BABY_PROPORTIONS);
  assert.ok(BABY_PROPORTIONS.headScale > 1, "baby head is larger than adult head");
  assert.ok(BABY_PROPORTIONS.bodyScale < 1, "baby body is smaller than adult body");
  assert.ok(BABY_PROPORTIONS.eyeScale > 1, "baby eyes are larger, soft proportions");
  assert.ok(BABY_PROPORTIONS.limbScale < 1, "baby limbs are smaller");
  assert.throws(() => deriveBaby({ ...adult, skin: "green" }), /invalid adult design/, "invalid adult cannot derive baby");

  const otherBaby = deriveBaby(goodDesign({ skin: "porcelain", hairColor: "silver", clothes: "sand-tee" }));
  assert.notEqual(otherBaby.skin, baby.skin, "baby follows the adult skin");
  assert.notEqual(otherBaby.hairColor, baby.hairColor, "baby follows the adult hair color");
  assert.notEqual(otherBaby.clothes, baby.clothes, "baby follows the adult clothes palette");
}

// --- Provider demos ---
{
  assert.equal(normalizeProvider(null), null);
  assert.equal(normalizeProvider(undefined), null);
  assert.deepEqual(normalizeProvider({ id: "github", simulated: true }), { id: "github", simulated: true });
  assert.deepEqual(normalizeProvider({ id: "google", simulated: true }), { id: "google", simulated: true });
  assert.throws(() => normalizeProvider({ id: "github" }), /demo provider/, "provider must be marked simulated");
  assert.throws(() => normalizeProvider({ id: "apple", simulated: true }), /demo provider/, "unknown provider rejected");
  assert.throws(() => normalizeProvider("github"), /demo provider/, "string provider rejected");
}

// --- createAvatar ---
{
  const now = Date.UTC(2026, 11, 28, 0, 0, 0);
  const avatar = createAvatar({
    id: "av-1",
    design: goodDesign({ name: "  Marina ", stage: "adult" }),
    interests: ["music", "junk", "music", "art", "care", "trade", "building", "repair"],
    provider: { id: "github", simulated: true },
    now,
    password: "secret",
    token: "secret",
  });
  assert.equal(avatar.id, "av-1");
  assert.equal(avatar.stage, "baby", "every new avatar enters as a baby");
  assert.equal(avatar.design.stage, undefined, "raw stage is not carried into the design");
  assert.equal(avatar.design.name, "Marina");
  assert.deepEqual(avatar.baby, deriveBaby(avatar.design), "baby is derived from the adult");
  assert.deepEqual(avatar.interests, ["music", "art", "care", "trade", "building", "repair"],
    "interests are validated, deduplicated and capped at 6");
  assert.equal("personality" in avatar, false, "personality is gone from the record");
  assert.deepEqual(avatar.provider, { id: "github", simulated: true });
  assert.equal(avatar.createdAt, new Date(now).toISOString());
  const text = JSON.stringify(avatar);
  assert.ok(!/password|token|secret/i.test(text), "passwords and tokens are never stored");
  assert.throws(() => createAvatar({ id: "", design: goodDesign() }), /id is required/);
  assert.throws(() => createAvatar({ id: "av-2", design: goodDesign({ name: "" }) }), /Name is required/);
  const noProvider = createAvatar({ id: "av-3", design: goodDesign(), interests: goodInterests });
  assert.equal(noProvider.provider, null);
  assert.equal(noProvider.stage, "baby");
  assert.deepEqual(noProvider.interests, goodInterests);
  const noInterests = createAvatar({ id: "av-4", design: goodDesign() });
  assert.deepEqual(noInterests.interests, [], "missing interests give an empty list");
  const badInterests = createAvatar({ id: "av-5", design: goodDesign(), interests: "music" });
  assert.deepEqual(badInterests.interests, [], "non-array interests fail closed to no picks");
}

// --- Stored avatar normalization ---
{
  const raw = {
    id: "av-1",
    stage: "adult",
    design: goodDesign({ name: "Marina", skin: "espresso" }),
    baby: { stage: "adult" },
    interests: ["music", "constructor", "music", "art"],
    personality: { curiosity: 101 },
  };
  const clean = normalizeStoredAvatar(raw);
  assert.equal(clean.stage, "baby", "stored adult stage is forced back to baby");
  assert.equal(clean.baby.stage, "baby");
  assert.deepEqual(clean.baby.proportions, BABY_PROPORTIONS, "baby is re-derived, not trusted");
  assert.deepEqual(clean.interests, ["music", "art"], "stored interests are validated on read");
  assert.equal("personality" in clean, false, "old personality values are dropped on read");
  const noPicks = normalizeStoredAvatar({ id: "av-2", design: goodDesign() });
  assert.deepEqual(noPicks.interests, [], "old record with no interests loads with no picks");
  const hostilePicks = normalizeStoredAvatar({ id: "av-3", design: goodDesign(), interests: { music: true } });
  assert.deepEqual(hostilePicks.interests, [], "non-array stored interests fail closed");
  assert.equal(normalizeStoredAvatar(null), null);
  assert.equal(normalizeStoredAvatar({ id: "", design: goodDesign() }), null);
  assert.equal(normalizeStoredAvatar({ id: "av-1", design: goodDesign({ skin: "green" }) }), null, "bad design dropped");
  assert.equal(normalizeStoredAvatar({ id: "av-1", design: goodDesign(), provider: { id: "github" } }), null, "bad provider dropped");
}

// --- Storage round trip ---
{
  const storage = memoryStorage();
  assert.deepEqual(loadStore(storage), emptyStore(), "empty storage gives an empty store");
  const avatar = createAvatar({
    id: "av-1",
    design: goodDesign({ name: "Marina", clothes: "clay-tunic" }),
    interests: goodInterests,
    provider: { id: "google", simulated: true },
    now: Date.UTC(2026, 11, 28),
  });
  let store = upsertAvatar(loadStore(storage), avatar);
  assert.equal(saveStore(storage, store), true);
  assert.equal(activeAvatar(store).id, "av-1");
  const reloaded = loadStore(storage);
  assert.deepEqual(reloaded, store, "store survives a round trip");
  assert.equal(reloaded.avatars[0].baby.stage, "baby");
  assert.deepEqual(reloaded.avatars[0].interests, goodInterests, "interests survive a round trip");

  const second = createAvatar({
    id: "av-2",
    design: goodDesign({ name: "Pico", hairStyle: "curly", skin: "porcelain" }),
    interests: ["sailing"],
    now: Date.UTC(2026, 11, 29),
  });
  store = upsertAvatar(store, second);
  assert.equal(store.avatars.length, 2, "multiple avatars allowed");
  assert.equal(store.activeId, "av-2", "newest avatar becomes active");
  assert.equal(saveStore(storage, store), true);
  assert.equal(loadStore(storage).avatars.length, 2);

  const renamed = createAvatar({
    id: "av-1",
    design: { ...avatar.design, name: "Marina B" },
    interests: goodInterests,
    provider: avatar.provider,
    createdAt: avatar.createdAt,
  });
  store = upsertAvatar(store, renamed);
  assert.equal(store.avatars.length, 2, "edit replaces, does not duplicate");
  assert.equal(store.avatars[0].design.name, "Marina B");
  assert.equal(store.activeId, "av-1", "edited avatar becomes active");
  assert.equal(store.avatars[1].design.name, "Pico");

  const unchanged = upsertAvatar(store, { id: "bad", design: goodDesign({ skin: "green" }) });
  assert.deepEqual(unchanged, store, "invalid avatar is rejected and store stays the same");
}

// --- Corrupt or hostile storage fails closed ---
{
  assert.deepEqual(loadStore(memoryStorage({ [STORAGE_KEY]: "{not json" })), emptyStore(), "corrupt JSON ignored");
  assert.deepEqual(loadStore(memoryStorage({ [STORAGE_KEY]: "[]" })), emptyStore(), "array payload ignored");
  assert.deepEqual(loadStore(memoryStorage({ [STORAGE_KEY]: JSON.stringify({ avatars: "nope" }) })), emptyStore());
  assert.deepEqual(loadStore(null), emptyStore(), "missing storage fails closed");
  assert.equal(saveStore(null, emptyStore()), false);

  const good = createAvatar({ id: "av-1", design: goodDesign(), interests: goodInterests });
  const hostile = JSON.stringify({
    version: 1,
    activeId: "missing",
    avatars: [
      null,
      "junk",
      { id: "av-bad", design: goodDesign({ hairStyle: "mohawk" }) },
      { id: "av-1", stage: "adult", design: goodDesign({ name: "Marina" }),
        personality: { curiosity: 70, caution: 40, sociability: 60, persistence: 80, creativity: 90 },
        interests: ["junk", "music", "music", 5] },
      { ...good, id: "av-1", design: goodDesign({ name: "Duplicate" }) },
    ],
  });
  const loaded = loadStore(memoryStorage({ [STORAGE_KEY]: hostile }));
  assert.equal(loaded.avatars.length, 1, "invalid rows and duplicates dropped");
  assert.equal(loaded.avatars[0].design.name, "Marina", "first valid row kept");
  assert.deepEqual(loaded.avatars[0].interests, ["music"], "stored interests are cleaned on read");
  assert.equal("personality" in loaded.avatars[0], false, "old personality is ignored");
  assert.equal(loaded.avatars[0].stage, "baby");
  assert.equal(loaded.activeId, "av-1", "missing activeId falls back to first avatar");

  const failing = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } };
  assert.equal(saveStore(failing, { version: 1, activeId: "av-1", avatars: [good] }), false, "storage error returns false");
  assert.equal(activeAvatar({ avatars: [] }), null);
  assert.equal(activeAvatar(null), null);
}

// --- Regression: stored baby keeps only essentials; older full-baby rows still load ---
{
  const storage = memoryStorage();
  const avatar = createAvatar({
    id: "av-1",
    design: goodDesign({ name: "Marina", skin: "espresso", hairStyle: "bun" }),
    interests: goodInterests,
    now: Date.UTC(2026, 11, 28),
  });
  saveStore(storage, upsertAvatar(emptyStore(), avatar));
  const raw = JSON.parse(storage.dump()[STORAGE_KEY]);
  const stored = raw.avatars[0];
  assert.deepEqual(Object.keys(stored.baby).sort(), ["proportions", "stage"], "stored baby keeps only essentials");
  assert.equal(stored.baby.stage, "baby");
  assert.equal(stored.baby.skin, undefined, "stored baby does not repeat design fields");
  assert.equal(stored.baby.proportions.headScale, BABY_PROPORTIONS.headScale);
  const loaded = loadStore(storage);
  assert.equal(loaded.avatars.length, 1);
  assert.equal(loaded.avatars[0].stage, "baby");
  assert.deepEqual(loaded.avatars[0].baby, deriveBaby(loaded.avatars[0].design), "baby is re-derived on read");

  // Older stored record that kept a full baby copy and claimed stage adult.
  const oldDesign = goodDesign({ name: "Old", hairStyle: "curly", skin: "sand" });
  const oldRow = {
    id: "av-old",
    stage: "adult",
    design: oldDesign,
    baby: deriveBaby(oldDesign),
    personality: { curiosity: 70, caution: 40, sociability: 60, persistence: 80, creativity: 90 },
    provider: null,
    createdAt: "2025-01-01T00:00:00.000Z",
  };
  const old = loadStore(memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, activeId: "av-old", avatars: [oldRow] }) }));
  assert.equal(old.avatars.length, 1, "older full-baby record for an adult still loads");
  assert.equal(old.avatars[0].stage, "baby");
  assert.deepEqual(old.avatars[0].baby, deriveBaby(oldDesign), "older row baby is normalized");
  assert.deepEqual(old.avatars[0].interests, [], "old record with no interests loads with no picks");
  assert.equal("personality" in old.avatars[0], false, "old personality is ignored, no migration error");

  // Older row with hostile baby values: stored baby is ignored and re-derived.
  const hostileRow = { ...oldRow, id: "av-old2", baby: { stage: "adult", skin: "green", proportions: { headScale: 1 } } };
  const cleaned = loadStore(memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, activeId: "av-old2", avatars: [hostileRow] }) }));
  assert.equal(cleaned.avatars.length, 1);
  assert.deepEqual(cleaned.avatars[0].baby, deriveBaby(oldDesign), "stored baby values are never trusted");
}

// --- Regression: switching the active avatar ---
{
  const marina = createAvatar({ id: "av-1", design: goodDesign({ name: "Marina" }), now: Date.UTC(2026, 11, 28) });
  const pico = createAvatar({ id: "av-2", design: goodDesign({ name: "Pico" }), now: Date.UTC(2026, 11, 29) });
  const store = upsertAvatar(upsertAvatar(emptyStore(), marina), pico);
  assert.equal(store.activeId, "av-2");
  const switched = setActiveAvatar(store, "av-1");
  assert.equal(switched.activeId, "av-1", "switching sets the active id");
  assert.equal(activeAvatar(switched).design.name, "Marina");
  assert.equal(setActiveAvatar(switched, "missing").activeId, "av-1", "unknown id keeps the current active");
  assert.equal(store.activeId, "av-2", "input store is not mutated");
}

console.log("all avatar tests pass");
