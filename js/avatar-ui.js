// Tiffany's City - avatar and agent onboarding UI (pass 1A).
// Vanilla module. No backend, no real sign-in, no password or token fields.
import {
  BABY_PROPORTIONS, HAIR_STYLES, HAIR_COLORS, BODY_TYPES, CLOTHES, GLASSES,
  SKIN_COLORS, HEIGHTS, PERSONALITY_TRAITS, defaultDesign, validateDesign,
  clampPersonality, createAvatar, loadStore, saveStore, upsertAvatar, activeAvatar,
  setActiveAvatar,
} from "./avatar.js";
import {
  UNKNOWN_RELATION, NOT_RECORDED, providerLabel, buildIdCard, buildCertificate,
  buildRelationshipTree,
} from "./records.js";

// --- DOM references ---
const openBtn = document.getElementById("avatar-open-btn");
const connectBtn = document.getElementById("agent-connect-btn");
const newBtn = document.getElementById("avatar-new-btn");

const avatarModal = document.getElementById("avatar-modal");
const avatarTitle = document.getElementById("avatar-modal-title");
const avatarCloseBtn = document.getElementById("avatar-close-btn");
const costNote = document.getElementById("cost-note");
const avatarError = document.getElementById("avatar-error");
const avatarSwitcher = document.getElementById("avatar-switcher");
const adultPreview = document.getElementById("avatar-preview-adult");
const babyPreview = document.getElementById("avatar-preview-baby");
const avatarForm = document.getElementById("avatar-form");
const nameInput = document.getElementById("av-name");
const hairStyleSelect = document.getElementById("av-hair-style");
const hairColorSelect = document.getElementById("av-hair-color");
const bodySelect = document.getElementById("av-body");
const clothesSelect = document.getElementById("av-clothes");
const glassesSelect = document.getElementById("av-glasses");
const skinSelect = document.getElementById("av-skin");
const heightSelect = document.getElementById("av-height");
const providerLine = document.getElementById("av-provider-line");
const avatarSaveBtn = document.getElementById("avatar-save-btn");
const avatarCancelBtn = document.getElementById("avatar-cancel-btn");

const connectModal = document.getElementById("connect-modal");
const connectCloseBtn = document.getElementById("connect-close-btn");
const stepDisclaimer = document.getElementById("connect-step-disclaimer");
const stepAccount = document.getElementById("connect-step-account");
const understandBox = document.getElementById("connect-understand");
const continueBtn = document.getElementById("connect-continue-btn");
const connectProviders = stepAccount.querySelector(".connect-providers");
const providerButtons = Array.from(connectModal.querySelectorAll("[data-provider]"));
const providerStatus = document.getElementById("connect-provider-status");
const connectNameInput = document.getElementById("connect-name");
const connectError = document.getElementById("connect-error");
const connectBackBtn = document.getElementById("connect-back-btn");
const connectNextBtn = document.getElementById("connect-next-btn");

const recordActions = document.getElementById("record-actions");
const openIdCardBtn = document.getElementById("open-id-card-btn");
const openCertificateBtn = document.getElementById("open-certificate-btn");
const openTreeBtn = document.getElementById("open-tree-btn");

const idCardModal = document.getElementById("id-card-modal");
const idCardCloseBtn = document.getElementById("id-card-close-btn");
const idCardBody = document.getElementById("id-card-body");

const certificateModal = document.getElementById("certificate-modal");
const certificateCloseBtn = document.getElementById("certificate-close-btn");
const certificateBody = document.getElementById("certificate-body");

const relationshipModal = document.getElementById("relationship-modal");
const relationshipCloseBtn = document.getElementById("relationship-close-btn");
const relationshipNote = document.getElementById("relationship-note");
const relationshipBody = document.getElementById("relationship-body");

// Topmost first: record views open over the avatar panel, which opens over connect.
const modalLayers = [idCardModal, certificateModal, relationshipModal, avatarModal, connectModal];

const designFields = new Set([
  hairStyleSelect, hairColorSelect, bodySelect, clothesSelect, glassesSelect, skinSelect, heightSelect,
]);

const traitInputs = PERSONALITY_TRAITS.map(({ key }) => ({
  key,
  input: avatarForm.querySelector(`[data-trait="${key}"]`),
  out: avatarForm.querySelector(`[data-trait-out="${key}"]`),
}));

// --- State ---
function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let store = loadStore(getStorage());
let editing = null; // { id: string|null, provider: object|null, createdAt: string|null, relations: object|null }
let draftDesign = defaultDesign();
let chosenProvider = null;
const focusStack = [];
let inerted = [];
let switcherKey = null;
let draftPersonality = clampPersonality();

// --- Small helpers ---
const round = (v) => Math.round(v * 10) / 10;
const preset = (list, id) => list.find((item) => item.id === id) || list[0];
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const storageMessage = () => (getStorage()
  ? "Could not save to this browser. Local storage may be full or blocked."
  : "Local storage is unavailable in this browser, so this avatar cannot be saved.");

function fillSelect(select, list) {
  for (const item of list) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.label;
    select.appendChild(option);
  }
}

function clearBackgroundInert() {
  for (const el of inerted) el.inert = false;
  inerted = [];
}

function setBackgroundInert(layer) {
  clearBackgroundInert();
  for (const el of layer.parentElement.children) {
    if (el === layer || el.inert) continue;
    el.inert = true;
    inerted.push(el);
  }
}

function showModal(layer, focusTarget, { keepFocus = false } = {}) {
  if (!keepFocus) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) focusStack.push(active);
  }
  layer.hidden = false;
  setBackgroundInert(layer);
  const card = layer.querySelector(".onboarding-card, .record-drawer");
  if (card) card.scrollTop = 0;
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function closeModal(layer, { restoreFocus = true, keepFocus = false } = {}) {
  layer.hidden = true;
  clearBackgroundInert();
  const target = keepFocus ? null : focusStack.pop();
  if (restoreFocus && target && document.contains(target)) target.focus();
}

function openLayer() {
  return modalLayers.find((layer) => !layer.hidden) || null;
}

function focusableIn(layer) {
  return Array.from(layer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((el) => !el.disabled && el.getClientRects().length > 0);
}

function trapTab(event, layer) {
  const items = focusableIn(layer);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!layer.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function newAvatarId() {
  do {
    const random = Math.random().toString(36).slice(2, 8) || "000000";
    const id = `av-${Date.now().toString(36)}-${random}`;
    if (!store.avatars.some((item) => item.id === id)) return id;
  } while (true);
}

// --- SVG previews (layered shapes, no generated images) ---
const LEG_H = { short: 34, medium: 44, tall: 54 };
const TORSO_W = { slim: 48, average: 56, sturdy: 66 };
const GROUND_Y = 238;
const EYE_INK = "#2a2623";

function hairLayers(hairStyle, hairHex, hx, hy, hrx, hry) {
  const cap = `<path d="M ${round(hx - hrx)} ${round(hy - hry * 0.12)} A ${round(hrx)} ${round(hry)} 0 0 1 ${round(hx + hrx)} ${round(hy - hry * 0.12)} Q ${round(hx + hrx * 0.6)} ${round(hy - hry * 0.4)} ${round(hx)} ${round(hy - hry * 0.36)} Q ${round(hx - hrx * 0.6)} ${round(hy - hry * 0.4)} ${round(hx - hrx)} ${round(hy - hry * 0.12)} Z" fill="${hairHex}"/>`;
  let back = "";
  let front = "";
  if (hairStyle === "long" || hairStyle === "bob") {
    const drop = hairStyle === "long" ? 1.6 : 1.35;
    back = `<rect x="${round(hx - hrx * 1.06)}" y="${round(hy - hry * 0.25)}" width="${round(hrx * 2.12)}" height="${round(hry * drop)}" rx="${round(hrx * 0.45)}" fill="${hairHex}"/>`;
  }
  if (hairStyle === "bun") {
    front = `<circle cx="${round(hx)}" cy="${round(hy - hry * 1.02)}" r="${round(hrx * 0.4)}" fill="${hairHex}"/>${cap}`;
  } else if (hairStyle === "curly") {
    const curls = [
      [-0.72, -0.36, 0.3], [-0.34, -0.68, 0.33], [0.1, -0.82, 0.34],
      [0.52, -0.62, 0.32], [0.82, -0.28, 0.28],
    ];
    front = curls.map(([dx, dy, r]) =>
      `<circle cx="${round(hx + hrx * dx)}" cy="${round(hy + hry * dy)}" r="${round(hrx * r)}" fill="${hairHex}"/>`).join("") + cap;
  } else if (hairStyle === "bald") {
    front = "";
  } else {
    front = cap;
  }
  return { back, front };
}

function glassesLayer(frame, cx, eyeY, eyeOff, lensR) {
  if (frame === "none") return "";
  const stroke = `stroke="${EYE_INK}" stroke-width="2" fill="rgba(255,255,255,0.2)"`;
  const bridge = `<line x1="${round(cx - eyeOff + lensR)}" y1="${round(eyeY)}" x2="${round(cx + eyeOff - lensR)}" y2="${round(eyeY)}" stroke="${EYE_INK}" stroke-width="2" stroke-linecap="round"/>`;
  const lens = (side) => {
    const lx = cx + side * eyeOff;
    if (frame === "round") {
      return `<circle cx="${round(lx)}" cy="${round(eyeY)}" r="${round(lensR)}" ${stroke}/>`;
    }
    if (frame === "square") {
      const w = lensR * 1.9;
      const h = lensR * 1.6;
      return `<rect x="${round(lx - w / 2)}" y="${round(eyeY - h / 2)}" width="${round(w)}" height="${round(h)}" rx="${round(lensR * 0.3)}" ${stroke}/>`;
    }
    return `<path d="M ${round(lx - lensR)} ${round(eyeY)} A ${round(lensR)} ${round(lensR)} 0 0 0 ${round(lx + lensR)} ${round(eyeY)} Z" ${stroke}/>`;
  };
  return lens(-1) + bridge + lens(1);
}

function buildAvatarSvg(design, stage) {
  const p = stage === "baby" ? BABY_PROPORTIONS : { headScale: 1, bodyScale: 1, eyeScale: 1, limbScale: 1 };
  const skin = preset(SKIN_COLORS, design.skin);
  const hairHex = preset(HAIR_COLORS, design.hairColor).hex;
  const clothes = preset(CLOTHES, design.clothes);
  const heightId = preset(HEIGHTS, design.height).id;
  const bodyId = preset(BODY_TYPES, design.bodyType).id;
  const hairStyle = preset(HAIR_STYLES, design.hairStyle).id;
  const frame = preset(GLASSES, design.glasses).id;

  const cx = 100;
  const legH = LEG_H[heightId] * p.limbScale;
  const torsoW = TORSO_W[bodyId] * p.bodyScale;
  const torsoH = 62 * p.bodyScale;
  const torsoBottom = GROUND_Y - legH;
  const torsoTop = torsoBottom - torsoH;
  const headRx = 32 * p.headScale;
  const headRy = 33 * p.headScale;
  const headCy = stage === "baby" ? torsoTop - headRy * 0.72 : torsoTop - headRy + 7;
  const eyeY = headCy + 3;
  const eyeOff = headRx * 0.42;
  const eyeR = 2.7 * p.eyeScale;
  const armW = Math.max(8, 12 * p.limbScale);
  const armLen = 46 * p.limbScale;
  const shoulderY = torsoTop + torsoH * 0.14;
  const legW = torsoW * 0.26;
  const legGap = 4;

  const hair = hairLayers(hairStyle, hairHex, cx, headCy, headRx, headRy);

  const shadow = `<ellipse cx="${cx}" cy="${GROUND_Y + 6}" rx="${round(torsoW * 0.95)}" ry="6" fill="rgba(29,32,29,0.12)"/>`;

  const arms = [-1, 1].map((side) => {
    const ax = side < 0 ? cx - torsoW / 2 - armW + 2 : cx + torsoW / 2 - 2;
    return `<rect x="${round(ax)}" y="${round(shoulderY)}" width="${round(armW)}" height="${round(armLen)}" rx="${round(armW / 2)}" fill="${clothes.top}"/>` +
      `<circle cx="${round(ax + armW / 2)}" cy="${round(shoulderY + armLen)}" r="${round(armW * 0.46)}" fill="${skin.hex}"/>`;
  }).join("");

  const legs = [-1, 1].map((side) => {
    const lx = side < 0 ? cx - legGap / 2 - legW : cx + legGap / 2;
    return `<rect x="${round(lx)}" y="${round(torsoBottom - 3)}" width="${round(legW)}" height="${round(legH + 3)}" rx="${round(legW * 0.35)}" fill="${clothes.pants}"/>` +
      `<ellipse cx="${round(lx + legW / 2)}" cy="${GROUND_Y}" rx="${round(legW * 0.72)}" ry="5" fill="#3b3a36"/>`;
  }).join("");

  const torso = `<rect x="${round(cx - torsoW / 2)}" y="${round(torsoTop)}" width="${round(torsoW)}" height="${round(torsoH)}" rx="${round(torsoW * 0.26)}" fill="${clothes.top}"/>` +
    `<ellipse cx="${cx}" cy="${round(torsoTop + 3)}" rx="${round(torsoW * 0.24)}" ry="${round(torsoH * 0.09)}" fill="${clothes.accent}"/>`;

  const neck = `<rect x="${round(cx - torsoW * 0.13)}" y="${round(torsoTop - torsoH * 0.14)}" width="${round(torsoW * 0.26)}" height="${round(torsoH * 0.26)}" rx="3" fill="${skin.hex}"/>`;

  const ears = [-1, 1].map((side) =>
    `<ellipse cx="${round(cx + side * headRx * 0.97)}" cy="${round(headCy + headRy * 0.08)}" rx="${round(headRx * 0.17)}" ry="${round(headRy * 0.24)}" fill="${skin.hex}"/>`).join("");

  const head = `<ellipse cx="${cx}" cy="${round(headCy)}" rx="${round(headRx)}" ry="${round(headRy)}" fill="${skin.hex}"/>`;

  const eyes = [-1, 1].map((side) => {
    const ex = cx + side * eyeOff;
    return `<circle cx="${round(ex)}" cy="${round(eyeY)}" r="${round(eyeR)}" fill="${EYE_INK}"/>` +
      `<circle cx="${round(ex - eyeR * 0.32)}" cy="${round(eyeY - eyeR * 0.32)}" r="${round(eyeR * 0.32)}" fill="#fff"/>`;
  }).join("");

  const browInk = hairStyle === "bald" ? "#4a3b30" : hairHex;
  const brows = [-1, 1].map((side) => {
    const bx = cx + side * eyeOff;
    const by = eyeY - eyeR - 4;
    return `<line x1="${round(bx - 4)}" y1="${round(by)}" x2="${round(bx + 4)}" y2="${round(by)}" stroke="${browInk}" stroke-width="2" stroke-linecap="round"/>`;
  }).join("");

  const nose = `<path d="M ${cx} ${round(headCy + headRy * 0.16)} q 3 ${round(headRy * 0.08)} 0 ${round(headRy * 0.15)}" fill="none" stroke="rgba(60,40,30,0.32)" stroke-width="1.6" stroke-linecap="round"/>`;
  const smileW = stage === "baby" ? 4.5 : 5.5;
  const mouth = `<path d="M ${round(cx - smileW)} ${round(headCy + headRy * 0.44)} Q ${cx} ${round(headCy + headRy * 0.56)} ${round(cx + smileW)} ${round(headCy + headRy * 0.44)}" fill="none" stroke="#8a4a3f" stroke-width="2" stroke-linecap="round"/>`;
  const cheeks = stage === "baby"
    ? [-1, 1].map((side) =>
      `<circle cx="${round(cx + side * headRx * 0.56)}" cy="${round(headCy + headRy * 0.3)}" r="${round(headRx * 0.14)}" fill="#e58b7a" opacity="0.3"/>`).join("")
    : "";

  const glasses = glassesLayer(frame, cx, eyeY, eyeOff, headRx * 0.34);

  return `<svg viewBox="0 0 200 260" role="img" aria-hidden="true" focusable="false">` +
    shadow + hair.back + arms + legs + torso + neck + ears + head + hair.front +
    cheeks + eyes + brows + nose + mouth + glasses +
    `</svg>`;
}

// --- Avatar creator panel ---
function renderPreviews() {
  adultPreview.innerHTML = buildAvatarSvg(draftDesign, "adult");
  babyPreview.innerHTML = buildAvatarSvg(draftDesign, "baby");
}

function renderTraitOutputs() {
  for (const { input, out } of traitInputs) out.textContent = input.value;
}

function writeForm() {
  nameInput.value = draftDesign.name;
  hairStyleSelect.value = draftDesign.hairStyle;
  hairColorSelect.value = draftDesign.hairColor;
  bodySelect.value = draftDesign.bodyType;
  clothesSelect.value = draftDesign.clothes;
  glassesSelect.value = draftDesign.glasses;
  skinSelect.value = draftDesign.skin;
  heightSelect.value = draftDesign.height;
  const traits = clampPersonality(draftPersonality);
  for (const { key, input } of traitInputs) input.value = String(traits[key]);
  renderTraitOutputs();
  renderPreviews();
}

function readFormDesign() {
  return {
    name: nameInput.value,
    hairStyle: hairStyleSelect.value,
    hairColor: hairColorSelect.value,
    bodyType: bodySelect.value,
    clothes: clothesSelect.value,
    glasses: glassesSelect.value,
    skin: skinSelect.value,
    height: heightSelect.value,
  };
}

function readFormPersonality() {
  const raw = {};
  for (const { key, input } of traitInputs) raw[key] = Number(input.value);
  return clampPersonality(raw);
}

function setAvatarError(message) {
  avatarError.textContent = message;
  avatarError.hidden = !message;
}

function placeCostNote(anchor, visible) {
  if (costNote.nextElementSibling !== anchor) anchor.parentElement.insertBefore(costNote, anchor);
  costNote.hidden = !visible;
}

function setProviderLine(provider) {
  providerLine.hidden = !provider;
  providerLine.textContent = provider ? `Connected with ${providerLabel(provider.id)} (simulated). No real login.` : "";
}

// Rebuild the chips only when the avatar set changes. When only the active id
// changes, update aria-pressed in place so the focused chip stays in the DOM.
function renderSwitcher(activeId) {
  const show = Boolean(editing && editing.id) && store.avatars.length > 1;
  const key = show ? store.avatars.map((avatar) => `${avatar.id}:${avatar.design.name}`).join("|") : "";
  if (key === switcherKey) {
    avatarSwitcher.hidden = !show;
    for (const chip of avatarSwitcher.querySelectorAll("[data-avatar-id]")) {
      chip.setAttribute("aria-pressed", String(chip.dataset.avatarId === activeId));
    }
    return;
  }
  switcherKey = key;
  avatarSwitcher.hidden = !show;
  avatarSwitcher.replaceChildren();
  if (!show) return;
  const label = document.createElement("span");
  label.className = "onboarding-hint";
  label.textContent = "Your avatars:";
  avatarSwitcher.appendChild(label);
  for (const avatar of store.avatars) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "avatar-chip";
    chip.dataset.avatarId = avatar.id;
    chip.textContent = avatar.design.name;
    chip.setAttribute("aria-pressed", String(avatar.id === activeId));
    avatarSwitcher.appendChild(chip);
  }
}

function loadExistingIntoPanel(avatarId) {
  const avatar = store.avatars.find((item) => item.id === avatarId);
  if (!avatar) return;
  editing = {
    id: avatar.id, provider: avatar.provider, createdAt: avatar.createdAt, relations: avatar.relations || null,
  };
  draftDesign = { ...avatar.design };
  draftPersonality = clampPersonality(avatar.personality);
  avatarTitle.textContent = "Your avatar";
  avatarSaveBtn.textContent = "Save changes";
  placeCostNote(avatarSwitcher, false);
  setProviderLine(avatar.provider);
  recordActions.hidden = false;
  renderSwitcher(avatar.id);
  writeForm();
  setAvatarError("");
}

function openCreator({ avatarId = null, provider = null, name = "" } = {}, { keepFocus = false } = {}) {
  if (avatarId && store.avatars.some((item) => item.id === avatarId)) {
    loadExistingIntoPanel(avatarId);
  } else {
    editing = { id: null, provider, createdAt: null, relations: null };
    draftDesign = { ...defaultDesign(), name };
    draftPersonality = clampPersonality();
    avatarTitle.textContent = "Create your avatar";
    avatarSaveBtn.textContent = "Welcome the baby";
    placeCostNote(avatarSwitcher, store.avatars.length > 0);
    setProviderLine(provider);
    recordActions.hidden = true;
    renderSwitcher(null);
    writeForm();
    setAvatarError("");
  }
  showModal(avatarModal, nameInput, { keepFocus });
}

function selectAvatar(avatarId) {
  if (!store.avatars.some((item) => item.id === avatarId)) return;
  store = setActiveAvatar(store, avatarId);
  loadExistingIntoPanel(avatarId);
  if (!saveStore(getStorage(), store)) setAvatarError(storageMessage());
  const chip = Array.from(avatarSwitcher.querySelectorAll("[data-avatar-id]"))
    .find((item) => item.dataset.avatarId === avatarId);
  (chip || nameInput).focus({ preventScroll: true });
  renderTopbar();
}

function saveFromCreator() {
  const checked = validateDesign(readFormDesign());
  if (!checked.ok) {
    setAvatarError(checked.errors.join(" "));
    if (checked.errors.some((message) => message.startsWith("Name"))) nameInput.focus();
    return;
  }
  let avatar;
  try {
    avatar = createAvatar({
      id: editing.id || newAvatarId(),
      design: checked.design,
      personality: readFormPersonality(),
      provider: editing.provider,
      createdAt: editing.createdAt,
      relations: editing.relations,
      now: Date.now(),
    });
  } catch (err) {
    setAvatarError(err instanceof Error ? err.message : "Could not create the avatar.");
    return;
  }
  const next = upsertAvatar(store, avatar);
  if (!saveStore(getStorage(), next)) {
    setAvatarError(storageMessage());
    return;
  }
  store = next;
  renderTopbar();
  closeModal(avatarModal);
}

// --- Records: ID card drawer, birth certificate scroll, relationship tree ---
function factList(rows) {
  const list = el("dl", "record-facts");
  for (const [label, value] of rows) {
    const row = el("div", "record-fact");
    row.append(el("dt", "", label), el("dd", "", value));
    list.appendChild(row);
  }
  return list;
}

function existingAvatar() {
  if (!editing || !editing.id) return null;
  return store.avatars.find((item) => item.id === editing.id) || null;
}

function renderIdCard(avatar, card) {
  const article = el("article", "id-card");
  const band = el("header", "id-card-band");
  band.append(el("span", "id-card-city", card.issuedIn), el("span", "id-card-kind", "Avatar ID"));
  const main = el("div", "id-card-main");
  const portrait = el("div", "id-card-portrait");
  portrait.setAttribute("aria-hidden", "true");
  portrait.innerHTML = buildAvatarSvg(avatar.design, avatar.stage === "baby" ? "baby" : "adult");
  main.append(portrait, factList([
    ["Name", card.name],
    ["Date of birth", card.dateOfBirth ? card.dateOfBirth.label : NOT_RECORDED],
    ["Provider", card.provider],
    ["Design", card.design],
    ["Issued in", card.issuedIn],
  ]));
  article.append(band, main, el("footer", "id-card-foot", `Record ${card.recordId}`));
  idCardBody.replaceChildren(article);
}

function renderCertificate(cert) {
  const scroll = el("article", "certificate-scroll");
  const paper = el("div", "certificate-paper");
  paper.append(
    el("p", "certificate-city", cert.issuedIn),
    el("p", "certificate-lead", "This scroll certifies the first record of a new resident."),
  );
  const rows = el("dl", "certificate-rows");
  for (const { label, value } of cert.rows) {
    const row = el("div", "certificate-row");
    row.append(el("dt", "", label), el("dd", "", value));
    rows.appendChild(row);
  }
  paper.append(rows, el("span", "certificate-seal"));
  scroll.append(el("div", "certificate-roll"), paper, el("div", "certificate-roll"));
  certificateBody.replaceChildren(scroll);
}

function relationRow(label, value, known) {
  const row = el("div", known ? "rel-fact" : "rel-fact is-unknown");
  row.append(el("dt", "", label), el("dd", "", known ? value : UNKNOWN_RELATION));
  return row;
}

function treeBranch(node, byId, childrenByParent) {
  const branch = el("li", "rel-branch");
  const card = el("article", "rel-card");
  const head = el("header", "rel-card-head");
  head.append(el("strong", "", node.name), el("span", "rel-stage", node.stage));
  const facts = el("dl", "rel-facts");
  facts.append(
    relationRow("Creator", null, false),
    relationRow("Parent", node.parentName, Boolean(node.parentId)),
    relationRow("Caregiver", node.caregiverName, Boolean(node.caregiverId)),
  );
  card.append(head, facts);
  branch.appendChild(card);
  const childIds = childrenByParent.get(node.id) || [];
  if (childIds.length) {
    const children = el("ul", "rel-children");
    for (const childId of childIds) children.appendChild(treeBranch(byId.get(childId), byId, childrenByParent));
    branch.appendChild(children);
  }
  return branch;
}

function renderRelationshipTree() {
  const tree = buildRelationshipTree(store);
  if (!tree.nodes.length) {
    relationshipNote.textContent = "No avatars are saved yet.";
    relationshipBody.replaceChildren();
    return;
  }
  relationshipNote.textContent = tree.hasKnownLinks
    ? "Lines show links that are stored in the records. Missing links are not known."
    : "No creator, parent or caregiver links are stored for these avatars. Each one is shown as not known.";
  const byId = new Map(tree.nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map();
  const roots = [];
  for (const node of tree.nodes) {
    if (node.parentId) {
      const list = childrenByParent.get(node.parentId) || [];
      list.push(node.id);
      childrenByParent.set(node.parentId, list);
    } else {
      roots.push(node.id);
    }
  }
  const forest = el("ul", "rel-tree");
  for (const rootId of roots) forest.appendChild(treeBranch(byId.get(rootId), byId, childrenByParent));
  relationshipBody.replaceChildren(forest);
}

function openIdCard() {
  const avatar = existingAvatar();
  const card = avatar ? buildIdCard(avatar) : null;
  if (!card) return;
  renderIdCard(avatar, card);
  showModal(idCardModal, idCardCloseBtn);
}

function openCertificate() {
  const avatar = existingAvatar();
  const cert = avatar ? buildCertificate(avatar) : null;
  if (!cert) return;
  renderCertificate(cert);
  showModal(certificateModal, certificateCloseBtn);
}

function openRelationship() {
  if (!existingAvatar()) return;
  renderRelationshipTree();
  showModal(relationshipModal, relationshipCloseBtn);
}

// --- Top-left buttons ---
function renderTopbar() {
  const active = activeAvatar(store);
  if (active) {
    openBtn.textContent = active.design.name;
    openBtn.setAttribute("aria-label", `Edit avatar ${active.design.name}`);
    newBtn.hidden = false;
  } else {
    openBtn.textContent = "Create your avatar";
    openBtn.setAttribute("aria-label", "Create your avatar");
    newBtn.hidden = true;
  }
  connectBtn.hidden = false;
}

// --- Connect flow (simulated sign-in) ---
function setConnectError(message) {
  connectError.textContent = message;
  connectError.hidden = !message;
}

function resetProviderChoice() {
  chosenProvider = null;
  for (const btn of providerButtons) btn.setAttribute("aria-pressed", "false");
  providerStatus.textContent = "";
}

function openConnect() {
  understandBox.checked = false;
  continueBtn.disabled = true;
  stepDisclaimer.hidden = false;
  stepAccount.hidden = true;
  placeCostNote(connectProviders, store.avatars.length > 0);
  connectNameInput.value = "";
  resetProviderChoice();
  setConnectError("");
  showModal(connectModal, understandBox);
}

function goToAccountStep() {
  if (!understandBox.checked) return;
  stepDisclaimer.hidden = true;
  stepAccount.hidden = false;
  setConnectError("");
  connectNameInput.focus();
}

function continueFromAccountStep() {
  if (!chosenProvider) {
    setConnectError("Choose GitHub or Google first. Both are demo choices only.");
    return;
  }
  const checked = validateDesign({ ...defaultDesign(), name: connectNameInput.value });
  if (!checked.ok) {
    setConnectError(checked.errors.join(" "));
    connectNameInput.focus();
    return;
  }
  const provider = { id: chosenProvider, simulated: true };
  const name = checked.design.name;
  closeModal(connectModal, { restoreFocus: false, keepFocus: true });
  openCreator({ provider, name }, { keepFocus: true });
}

// --- Wiring ---
function init() {
  for (const { key, input } of traitInputs) {
    const help = document.createElement("p");
    help.className = "trait-help";
    help.textContent = PERSONALITY_TRAITS.find((trait) => trait.key === key).help;
    input.closest(".avatar-trait").appendChild(help);
  }
  fillSelect(hairStyleSelect, HAIR_STYLES);
  fillSelect(hairColorSelect, HAIR_COLORS);
  fillSelect(bodySelect, BODY_TYPES);
  fillSelect(clothesSelect, CLOTHES);
  fillSelect(glassesSelect, GLASSES);
  fillSelect(skinSelect, SKIN_COLORS);
  fillSelect(heightSelect, HEIGHTS);

  renderTopbar();

  openBtn.addEventListener("click", () => {
    const active = activeAvatar(store);
    if (active) openCreator({ avatarId: active.id });
    else openCreator();
  });
  newBtn.addEventListener("click", () => openCreator());
  connectBtn.addEventListener("click", openConnect);

  avatarForm.addEventListener("input", (event) => {
    draftDesign = readFormDesign();
    draftPersonality = readFormPersonality();
    if (designFields.has(event.target)) renderPreviews();
    else if (event.target.dataset.trait) renderTraitOutputs();
  });
  avatarForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveFromCreator();
  });
  avatarCloseBtn.addEventListener("click", () => closeModal(avatarModal));
  avatarCancelBtn.addEventListener("click", () => closeModal(avatarModal));

  openIdCardBtn.addEventListener("click", openIdCard);
  openCertificateBtn.addEventListener("click", openCertificate);
  openTreeBtn.addEventListener("click", openRelationship);
  idCardCloseBtn.addEventListener("click", () => closeModal(idCardModal));
  certificateCloseBtn.addEventListener("click", () => closeModal(certificateModal));
  relationshipCloseBtn.addEventListener("click", () => closeModal(relationshipModal));

  avatarSwitcher.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-avatar-id]");
    if (chip) selectAvatar(chip.dataset.avatarId);
  });

  understandBox.addEventListener("change", () => {
    continueBtn.disabled = !understandBox.checked;
  });
  continueBtn.addEventListener("click", goToAccountStep);
  connectCloseBtn.addEventListener("click", () => closeModal(connectModal));
  connectBackBtn.addEventListener("click", () => {
    stepAccount.hidden = true;
    stepDisclaimer.hidden = false;
    understandBox.focus();
  });
  connectNextBtn.addEventListener("click", continueFromAccountStep);
  connectNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      continueFromAccountStep();
    }
  });

  for (const btn of providerButtons) {
    btn.addEventListener("click", () => {
      chosenProvider = btn.dataset.provider;
      for (const other of providerButtons) {
        other.setAttribute("aria-pressed", String(other === btn));
      }
      providerStatus.textContent = `Selected ${providerLabel(chosenProvider)}. No login happened and nothing was sent.`;
      setConnectError("");
    });
  }

  for (const layer of modalLayers) {
    layer.addEventListener("click", (event) => {
      if (event.target === layer) closeModal(layer);
    });
  }

  document.addEventListener("keydown", (event) => {
    const layer = openLayer();
    if (!layer) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeModal(layer);
    } else if (event.key === "Tab") {
      trapTab(event, layer);
    }
  }, true);
}

init();
