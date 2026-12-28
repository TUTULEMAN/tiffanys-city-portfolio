// Tiffany's City - avatar records pure logic (pass 1B-1).
// No DOM and no storage globals here so Node tests can import this file.
import {
  HAIR_STYLES, HAIR_COLORS, BODY_TYPES, CLOTHES, GLASSES, SKIN_COLORS, HEIGHTS,
} from "./avatar.js";
import { interestLabels } from "./interests.js";

export const ISSUED_CITY = "Tiffany's City";
export const UNKNOWN_RELATION = "Not known";
export const NOT_RECORDED = "Not recorded";
export const NO_INTERESTS = "None chosen";

const MONTHS = Object.freeze([
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]);

const STAGE_LABELS = Object.freeze({ baby: "Baby" });
const stageLabel = (stage) => (typeof stage === "string" && Object.hasOwn(STAGE_LABELS, stage)
  ? STAGE_LABELS[stage]
  : "Unknown stage");

const PROPORTION_FIELDS = Object.freeze([
  ["headScale", "Head"],
  ["bodyScale", "Body"],
  ["eyeScale", "Eyes"],
  ["limbScale", "Limbs"],
]);

const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function pickLabel(list, id) {
  const item = list.find((entry) => entry.id === id);
  return item ? item.label : null;
}

// One avatar-shaped record: id plus a design with a non-empty name. Anything else is null.
function recordOf(avatar) {
  if (!isPlainObject(avatar) || typeof avatar.id !== "string" || avatar.id.trim() === "") return null;
  if (!isPlainObject(avatar.design) || typeof avatar.design.name !== "string" || avatar.design.name.trim() === "") {
    return null;
  }
  return avatar;
}

export function providerLabel(id) {
  if (id === "github") return "GitHub";
  if (id === "google") return "Google";
  return "";
}

export function providerSummary(provider) {
  if (!provider) return "Not connected (local only)";
  const label = providerLabel(provider.id);
  if (!label) return NOT_RECORDED;
  return provider.simulated === true ? `${label} (simulated)` : label;
}

// The date of birth comes only from the stored createdAt value. There is no second clock.
export function dateOfBirth(createdAt) {
  if (typeof createdAt !== "string" || createdAt.trim() === "") return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return {
    iso: date.toISOString().slice(0, 10),
    label: `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`,
  };
}

export function designSummary(design) {
  if (!isPlainObject(design)) return NOT_RECORDED;
  const hair = pickLabel(HAIR_STYLES, design.hairStyle);
  const hairColor = pickLabel(HAIR_COLORS, design.hairColor);
  const body = pickLabel(BODY_TYPES, design.bodyType);
  const clothes = pickLabel(CLOTHES, design.clothes);
  const glasses = pickLabel(GLASSES, design.glasses);
  const skin = pickLabel(SKIN_COLORS, design.skin);
  const height = pickLabel(HEIGHTS, design.height);
  if ([hair, hairColor, body, clothes, glasses, skin, height].some((value) => value === null)) {
    return NOT_RECORDED;
  }
  const glassesText = glasses === "None" ? "No glasses" : `${glasses} glasses`;
  return `${hair} ${hairColor.toLowerCase()} hair · ${clothes} · ${glassesText} · ${height} height · ${body} build · ${skin} skin`;
}

// Stored interest ids shown as plain labels. No picks (or old records) show None chosen.
export function interestsSummary(interests) {
  const labels = interestLabels(interests);
  return labels.length ? labels.join(", ") : NO_INTERESTS;
}

export function buildIdCard(avatar) {
  const record = recordOf(avatar);
  if (!record) return null;
  return {
    name: record.design.name,
    dateOfBirth: dateOfBirth(record.createdAt),
    provider: providerSummary(record.provider),
    design: designSummary(record.design),
    interests: interestsSummary(record.interests),
    issuedIn: ISSUED_CITY,
    recordId: record.id.trim(),
  };
}

export function proportionsSummary(proportions) {
  if (!isPlainObject(proportions)) return NOT_RECORDED;
  const parts = [];
  for (const [key, label] of PROPORTION_FIELDS) {
    const value = proportions[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return NOT_RECORDED;
    parts.push(`${label} ×${value.toFixed(2)}`);
  }
  return parts.join(" · ");
}

export function buildCertificate(avatar) {
  const record = recordOf(avatar);
  if (!record) return null;
  const dob = dateOfBirth(record.createdAt);
  return {
    title: "Birth Certificate",
    issuedIn: ISSUED_CITY,
    rows: [
      { label: "Name", value: record.design.name },
      { label: "Date of birth", value: dob ? dob.label : NOT_RECORDED },
      { label: "Stage", value: stageLabel(record.stage) },
      { label: "Proportions", value: proportionsSummary(record.baby && record.baby.proportions) },
      { label: "Provider", value: providerSummary(record.provider) },
      { label: "Interests", value: interestsSummary(record.interests) },
      { label: "Record ID", value: record.id.trim() },
    ],
  };
}

// Build the relationship forest from stored records only. A link appears only when
// the stored relation names another avatar in the same store; otherwise it is null
// and the view shows it as not known. Cycles in stored parents are broken.
export function buildRelationshipTree(store) {
  const list = store && Array.isArray(store.avatars) ? store.avatars : [];
  const byId = new Map();
  const rawById = new Map();
  for (const avatar of list) {
    const record = recordOf(avatar);
    const id = record ? record.id.trim() : "";
    if (!record || byId.has(id)) continue;
    byId.set(id, {
      id,
      name: record.design.name,
      stage: stageLabel(record.stage),
      parentId: null,
      parentName: null,
      caregiverId: null,
      caregiverName: null,
    });
    rawById.set(id, record);
  }
  const nodes = [...byId.values()];
  for (const node of nodes) {
    const raw = rawById.get(node.id);
    const relations = isPlainObject(raw.relations) ? raw.relations : {};
    for (const field of ["parentId", "caregiverId"]) {
      const target = typeof relations[field] === "string" ? relations[field].trim() : "";
      if (target && target !== node.id && byId.has(target)) node[field] = target;
    }
  }
  for (const node of nodes) {
    const trail = new Set([node.id]);
    let cursor = node.parentId ? byId.get(node.parentId) : null;
    while (cursor && !trail.has(cursor.id)) {
      trail.add(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
    }
    if (cursor) node.parentId = null;
  }
  const links = [];
  for (const node of nodes) {
    if (node.parentId) {
      node.parentName = byId.get(node.parentId).name;
      links.push({
        kind: "parent", fromId: node.parentId, fromName: node.parentName, toId: node.id, toName: node.name,
      });
    }
    if (node.caregiverId) {
      node.caregiverName = byId.get(node.caregiverId).name;
      links.push({
        kind: "caregiver", fromId: node.caregiverId, fromName: node.caregiverName, toId: node.id, toName: node.name,
      });
    }
  }
  return { nodes, links, hasKnownLinks: links.length > 0 };
}
