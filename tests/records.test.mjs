import assert from "node:assert";
import {
  ISSUED_CITY, UNKNOWN_RELATION, NOT_RECORDED, NO_INTERESTS, providerLabel, providerSummary,
  dateOfBirth, designSummary, interestsSummary, buildIdCard, proportionsSummary, buildCertificate,
  buildRelationshipTree,
} from "../js/records.js";
import {
  STORAGE_KEY, BABY_PROPORTIONS, defaultDesign, createAvatar, normalizeStoredAvatar,
  loadStore, saveStore, upsertAvatar, emptyStore,
} from "../js/avatar.js";

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    dump: () => Object.fromEntries(map),
  };
}

const design = (name, over = {}) => ({ ...defaultDesign(), name, ...over });
const createdAt = "2026-12-28T23:30:00.000Z";

// --- Date of birth comes only from the stored createdAt ---
{
  assert.deepEqual(dateOfBirth(createdAt), { iso: "2026-12-28", label: "28 December 2026" },
    "DOB is the UTC date of createdAt");
  assert.deepEqual(dateOfBirth("2026-01-01T00:30:00.000Z"), { iso: "2026-01-01", label: "1 January 2026" },
    "DOB uses UTC, not local time");
  assert.deepEqual(dateOfBirth("2025-07-04T12:00:00.000Z"), { iso: "2025-07-04", label: "4 July 2025" });
  for (const bad of ["", "   ", "not a date", null, undefined, 12345, {}]) {
    assert.equal(dateOfBirth(bad), null, `bad createdAt gives no DOB: ${String(bad)}`);
  }
  // There is no second clock: repeated calls give the same value even if the wall clock moves.
  const first = dateOfBirth(createdAt);
  const realNow = Date.now;
  Date.now = () => realNow() + 86400000 * 365;
  try {
    assert.deepEqual(dateOfBirth(createdAt), first, "DOB never reads the current clock");
  } finally {
    Date.now = realNow;
  }
}

// --- Provider and design summaries ---
{
  assert.equal(providerLabel("github"), "GitHub");
  assert.equal(providerLabel("google"), "Google");
  assert.equal(providerLabel("apple"), "");
  assert.equal(providerLabel(null), "");
  assert.equal(providerSummary(null), "Not connected (local only)");
  assert.equal(providerSummary({ id: "github", simulated: true }), "GitHub (simulated)");
  assert.equal(providerSummary({ id: "google", simulated: true }), "Google (simulated)");
  assert.equal(providerSummary({ id: "apple", simulated: true }), NOT_RECORDED, "unknown provider is not invented");
  assert.equal(providerSummary({ id: "github", simulated: false }), "GitHub", "unsimulated label keeps no fake claim");

  const summary = designSummary(design("Marina", {
    hairStyle: "bun", hairColor: "auburn", bodyType: "sturdy", clothes: "sea-jacket",
    glasses: "round", skin: "umber", height: "tall",
  }));
  assert.ok(summary.includes("Bun auburn hair"), summary);
  assert.ok(summary.includes("Sea jacket"));
  assert.ok(summary.includes("Round glasses"));
  assert.ok(summary.includes("Tall height"));
  assert.ok(summary.includes("Sturdy build"));
  assert.ok(summary.includes("Umber skin"));
  const plain = designSummary(design("Marina", { glasses: "none" }));
  assert.ok(plain.includes("No glasses"), plain);
  assert.equal(designSummary(design("Marina", { hairStyle: "mohawk" })), NOT_RECORDED, "bad design value fails closed");
  assert.equal(designSummary(null), NOT_RECORDED);
}

// --- Interests summary: plain labels, unknown ids dropped, old records show None chosen ---
{
  assert.equal(NO_INTERESTS, "None chosen");
  assert.equal(interestsSummary(["music", "art"]), "Music, Art");
  assert.equal(interestsSummary(["growing-food"]), "Growing food");
  assert.equal(interestsSummary(["junk", "music", "music", "constructor"]), "Music");
  assert.equal(interestsSummary([]), NO_INTERESTS);
  assert.equal(interestsSummary(undefined), NO_INTERESTS, "old record with no interests shows no picks");
  assert.equal(interestsSummary("music"), NO_INTERESTS, "bad value fails closed");
  assert.equal(interestsSummary(["music", "art"]), "Music, Art");
}

// --- ID card ---
{
  const avatar = createAvatar({
    id: "av-1",
    design: design("Marina", { clothes: "sand-tee", glasses: "round" }),
    interests: ["music", "art"],
    provider: { id: "github", simulated: true },
    now: Date.parse(createdAt),
  });
  const card = buildIdCard(avatar);
  assert.equal(card.name, "Marina");
  assert.equal(card.dateOfBirth.label, "28 December 2026");
  assert.equal(card.provider, "GitHub (simulated)");
  assert.ok(card.design.includes("Sand tee") && card.design.includes("Round glasses"));
  assert.equal(card.interests, "Music, Art");
  assert.equal(card.issuedIn, "Tiffany's City");
  assert.equal(card.issuedIn, ISSUED_CITY);
  assert.equal(card.recordId, "av-1");

  const local = createAvatar({ id: "av-2", design: design("Pico"), interests: [], now: Date.parse(createdAt) });
  assert.equal(buildIdCard(local).provider, "Not connected (local only)");
  assert.equal(buildIdCard(local).interests, NO_INTERESTS, "no picks shows None chosen");
  assert.equal(buildIdCard({ ...avatar, interests: undefined }).interests, NO_INTERESTS,
    "old record without interests shows no picks");
  assert.equal(buildIdCard({ ...avatar, interests: ["junk", "trade"] }).interests, "Trade");

  const noDate = { ...avatar, createdAt: "" };
  assert.equal(buildIdCard(noDate).dateOfBirth, null, "missing createdAt gives no DOB");
  assert.equal(buildIdCard(null), null, "missing avatar fails closed");
  assert.equal(buildIdCard({ id: "av-3", design: design("") }), null, "nameless record fails closed");
  assert.equal(buildIdCard({ id: "", design: design("Marina") }), null, "empty id fails closed");
}

// --- Birth certificate breakdown ---
{
  assert.equal(proportionsSummary(BABY_PROPORTIONS), "Head ×1.55 · Body ×0.62 · Eyes ×1.35 · Limbs ×0.70");
  assert.equal(proportionsSummary({ ...BABY_PROPORTIONS, headScale: 0 }), NOT_RECORDED);
  assert.equal(proportionsSummary(null), NOT_RECORDED);
  assert.equal(proportionsSummary({ headScale: NaN }), NOT_RECORDED);

  const avatar = createAvatar({
    id: "av-1",
    design: design("Marina", { skin: "espresso", hairStyle: "bun" }),
    interests: ["teaching", "research"],
    provider: { id: "google", simulated: true },
    now: Date.parse(createdAt),
  });
  const cert = buildCertificate(avatar);
  assert.equal(cert.title, "Birth Certificate");
  assert.equal(cert.issuedIn, "Tiffany's City");
  assert.deepEqual(cert.rows.map((row) => row.label),
    ["Name", "Date of birth", "Stage", "Proportions", "Provider", "Interests", "Record ID"]);
  const value = (label) => cert.rows.find((row) => row.label === label).value;
  assert.equal(value("Name"), "Marina");
  assert.equal(value("Date of birth"), "28 December 2026");
  assert.equal(value("Stage"), "Baby");
  assert.equal(value("Proportions"), "Head ×1.55 · Body ×0.62 · Eyes ×1.35 · Limbs ×0.70");
  assert.equal(value("Provider"), "Google (simulated)");
  assert.equal(value("Interests"), "Teaching, Research");
  assert.equal(value("Record ID"), "av-1");
  assert.equal(buildCertificate({ ...avatar, interests: undefined }).rows.find((row) => row.label === "Interests").value,
    NO_INTERESTS, "old record with no interests shows None chosen on the certificate");

  const legacy = buildCertificate({ ...avatar, createdAt: "", stage: "adult", baby: null });
  assert.equal(legacy.rows.find((row) => row.label === "Date of birth").value, NOT_RECORDED);
  assert.equal(legacy.rows.find((row) => row.label === "Stage").value, "Unknown stage", "bad stage is not shown as baby");
  assert.equal(legacy.rows.find((row) => row.label === "Proportions").value, NOT_RECORDED);
  const protoStage = buildCertificate({ ...avatar, stage: "constructor" });
  assert.equal(protoStage.rows.find((row) => row.label === "Stage").value, "Unknown stage",
    "prototype keys are not read as a stage");
  assert.equal(buildCertificate(undefined), null);
}

// --- Relationship tree: only stored links, no invented links ---
{
  const marina = createAvatar({ id: "av-1", design: design("Marina"), interests: [], now: Date.parse(createdAt) });
  const pico = createAvatar({ id: "av-2", design: design("Pico"), interests: [], now: Date.parse(createdAt) });
  const plain = buildRelationshipTree(upsertAvatar(upsertAvatar(emptyStore(), marina), pico));
  assert.equal(plain.nodes.length, 2);
  assert.equal(plain.links.length, 0, "no links are invented between avatars in the same browser");
  assert.equal(plain.hasKnownLinks, false);
  for (const node of plain.nodes) {
    assert.equal(node.parentId, null);
    assert.equal(node.parentName, null);
    assert.equal(node.caregiverId, null);
    assert.equal(node.caregiverName, null);
    assert.equal(node.creatorName, undefined, "creator is not stored and not invented");
  }
  assert.equal(UNKNOWN_RELATION, "Not known");
  assert.deepEqual(buildRelationshipTree(null), { nodes: [], links: [], hasKnownLinks: false });

  // Stored relations are kept when they name another avatar in the store.
  const withParent = { ...pico, relations: { parentId: "av-1", caregiverId: "av-1" } };
  const linkedStore = loadStore(memoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: 1, activeId: "av-2", avatars: [marina, withParent] }),
  }));
  assert.deepEqual(linkedStore.avatars[1].relations, { parentId: "av-1", caregiverId: "av-1" });
  assert.equal(linkedStore.avatars[0].relations, undefined, "record without relations keeps the 1A shape");
  const linked = buildRelationshipTree(linkedStore);
  assert.equal(linked.hasKnownLinks, true);
  assert.equal(linked.nodes.find((node) => node.id === "av-2").parentName, "Marina");
  assert.equal(linked.nodes.find((node) => node.id === "av-2").caregiverName, "Marina");
  assert.deepEqual(linked.links.map((link) => link.kind).sort(), ["caregiver", "parent"]);
  for (const link of linked.links) {
    assert.equal(link.fromId, "av-1");
    assert.equal(link.toId, "av-2");
  }

  // Missing targets, self links, and junk fields are dropped (fail closed).
  const pruned = loadStore(memoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      version: 1,
      activeId: "av-2",
      avatars: [
        marina,
        { ...pico, relations: { parentId: "av-2", caregiverId: "ghost", extra: "x" } },
        { ...marina, id: "av-3", relations: { parentId: "av-1" } },
      ],
    }),
  }));
  assert.equal(pruned.avatars[1].relations, undefined, "self and unknown targets give no relation");
  assert.deepEqual(pruned.avatars[2].relations, { parentId: "av-1", caregiverId: null });
  const prunedTree = buildRelationshipTree(pruned);
  assert.equal(prunedTree.nodes.length, 3);
  assert.equal(prunedTree.links.length, 1, "only the valid stored link is drawn");
  assert.deepEqual(prunedTree.links[0], {
    kind: "parent", fromId: "av-1", fromName: "Marina", toId: "av-3", toName: "Marina",
  });

  // Raw junk passed straight to the tree builder is ignored too.
  const rawTree = buildRelationshipTree({
    avatars: [
      null,
      { id: "av-1", design: design("Marina") },
      { id: "av-2", design: design("Pico"), relations: { parentId: "ghost", caregiverId: "av-2" } },
      { id: "av-2", design: design("Duplicate") },
      { id: " av-3 ", design: design("Taro"), stage: "constructor", relations: { parentId: " av-1 " } },
    ],
  });
  assert.equal(rawTree.nodes.length, 3, "trimmed id is kept and deduplicated");
  assert.equal(rawTree.nodes.find((node) => node.id === "av-3").stage, "Unknown stage");
  assert.equal(rawTree.nodes.find((node) => node.id === "av-3").parentName, "Marina", "stored target is trimmed");
  assert.equal(rawTree.links.length, 1, "only the one valid relation is linked");
  assert.equal(rawTree.links.filter((link) => link.toId === "av-2").length, 0, "unknown and self relations dropped");

  // A stored parent cycle is broken so the tree stays a forest.
  const cycle = buildRelationshipTree({
    avatars: [
      { id: "av-1", design: design("Marina"), relations: { parentId: "av-2" } },
      { id: "av-2", design: design("Pico"), relations: { parentId: "av-1" } },
      { id: "av-3", design: design("Taro"), relations: { parentId: "av-2" } },
    ],
  });
  assert.equal(cycle.nodes.length, 3);
  assert.ok(cycle.nodes.some((node) => node.parentId === null), "at least one cycle edge is removed");
  const parentCount = cycle.nodes.filter((node) => node.parentId).length;
  assert.ok(parentCount <= 2, `cycle links removed: ${parentCount}`);
  assert.equal(cycle.links.length, parentCount, "one link per surviving parent id");
}

// --- Stored relation shape stays optional and round-trips ---
{
  const base = createAvatar({ id: "av-1", design: design("Marina"), interests: [], now: Date.parse(createdAt) });
  assert.equal("relations" in base, false, "new avatars keep the 1A record shape");
  const child = createAvatar({
    id: "av-2", design: design("Pico"), interests: [], now: Date.parse(createdAt),
    relations: { parentId: " av-1 ", caregiverId: "", unknown: "x" },
  });
  assert.deepEqual(child.relations, { parentId: "av-1", caregiverId: null });
  const selfOnly = createAvatar({
    id: "av-3", design: design("Taro"), interests: [], relations: { parentId: "av-3", caregiverId: 7 },
  });
  assert.equal("relations" in selfOnly, false, "self and non-string relations are dropped");
  assert.equal(normalizeStoredAvatar({ ...child, relations: "nope" }).relations, undefined);

  const storage = memoryStorage();
  const store = upsertAvatar(upsertAvatar(emptyStore(), base), child);
  assert.equal(saveStore(storage, store), true);
  const reloaded = loadStore(storage);
  assert.deepEqual(reloaded.avatars[1].relations, { parentId: "av-1", caregiverId: null }, "relations survive a round trip");
  assert.equal(reloaded.avatars[0].relations, undefined);

  const keepThroughEdit = createAvatar({
    id: "av-2", design: design("Pico B"), interests: [], createdAt: child.createdAt,
    relations: reloaded.avatars[1].relations,
  });
  assert.deepEqual(keepThroughEdit.relations, { parentId: "av-1", caregiverId: null }, "editing keeps stored relations");
}

// --- Stored records carry no aging ladder data ---
{
  const storage = memoryStorage();
  const avatar = createAvatar({
    id: "av-1", design: design("Marina"), interests: [], provider: { id: "github", simulated: true },
    now: Date.parse(createdAt),
  });
  saveStore(storage, upsertAvatar(emptyStore(), avatar));
  const stored = storage.dump()[STORAGE_KEY];
  assert.ok(!/infant|toddler|adolescent|elder|milestone|verifier|tier|aging|computeBudget/i.test(stored),
    "stored record has no tier or ladder fields");
  assert.ok(!/password|token|secret/i.test(stored), "stored record has no secrets");
}

console.log("all records tests pass");
