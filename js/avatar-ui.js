// Tiffany's City - avatar and agent onboarding UI (pass 1A, redesigned 1B-2).
// Vanilla module. No backend, no real sign-in, no password or token fields.
import {
  HAIR_STYLES, HAIR_COLORS, BODY_TYPES, CLOTHES, GLASSES,
  SKIN_COLORS, HEIGHTS, defaultDesign, validateDesign,
  createAvatar, loadStore, saveStore, upsertAvatar, activeAvatar,
  setActiveAvatar,
} from "./avatar.js";
import { INTERESTS, INTEREST_LIMIT, normalizeInterests, toggleInterest } from "./interests.js";
import { createBlockyAvatarSvg, createAvatarPreview } from "./avatar-3d.js";
import {
  loadLife, saveLife, lifeFor, markIntroSeen, recordActivity, statsRows, stopsFor,
} from "./life.js";
import {
  UNKNOWN_RELATION, NOT_RECORDED, providerLabel, buildIdCard, buildCertificate,
  buildRelationshipTree,
} from "./records.js";

// --- DOM references ---
const openBtn = document.getElementById("avatar-open-btn");
const newBtn = document.getElementById("avatar-new-btn");

const avatarModal = document.getElementById("avatar-modal");
const avatarCard = avatarModal.querySelector(".onboarding-card");
const avatarTitle = document.getElementById("avatar-modal-title");
const avatarCloseBtn = document.getElementById("avatar-close-btn");
const panelAvatarBtn = document.getElementById("panel-avatar-btn");
const panelConnectBtn = document.getElementById("panel-connect-btn");
const avatarPanel = document.getElementById("avatar-panel");
const connectPanel = document.getElementById("connect-panel");
const costNote = document.getElementById("cost-note");
const avatarError = document.getElementById("avatar-error");
const avatarSwitcher = document.getElementById("avatar-switcher");
const avatar3dMount = document.getElementById("avatar-3d");
const avatarFallback = document.getElementById("avatar-fallback");
const avatarPreviewNote = document.getElementById("avatar-preview-note");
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
const interestList = document.getElementById("interest-list");
const interestStatus = document.getElementById("interest-status");

const stepDisclaimer = document.getElementById("connect-step-disclaimer");
const stepAccount = document.getElementById("connect-step-account");
const understandBox = document.getElementById("connect-understand");
const continueBtn = document.getElementById("connect-continue-btn");
const connectProviders = stepAccount.querySelector(".connect-providers");
const providerButtons = Array.from(avatarModal.querySelectorAll("[data-provider]"));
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

const certificateStats = document.getElementById("certificate-stats");
const cityRecordModal = document.getElementById("city-record-modal");
const cityRecordCloseBtn = document.getElementById("city-record-close-btn");
const cityRecordTitle = document.getElementById("city-record-title");
const cityRecordIdCard = document.getElementById("city-record-idcard");
const cityRecordCertificate = document.getElementById("city-record-certificate");
const cityRecordStats = document.getElementById("city-record-stats");

// Topmost first: record views open over the combined avatar/agent panel.
const modalLayers = [cityRecordModal, idCardModal, certificateModal, relationshipModal, avatarModal];

const designFields = new Set([
  hairStyleSelect, hairColorSelect, bodySelect, clothesSelect, glassesSelect, skinSelect, heightSelect,
]);

// --- State ---
function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let store = loadStore(getStorage());
let life = loadLife(getStorage());
let cityRecordAvatarId = null;
let editing = null; // { id: string|null, provider: object|null, createdAt: string|null, relations: object|null }
let draftDesign = defaultDesign();
let draftInterests = [];
let chosenProvider = null;
const focusStack = [];
let inerted = [];
let switcherKey = null;
let preview = null;
let previewReady = false;
let previewFallback = false;
const interestButtons = [];

// --- Small helpers ---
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
  if (layer === avatarModal) stopPreview();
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

// --- Avatar life: stats store and the avatar in the city ---
function saveLifeStore(next) {
  life = next;
  saveLife(getStorage(), life);
}

function resolvePalette(design) {
  const pick = (list, id) => list.find((item) => item.id === id) || list[0];
  const clothes = pick(CLOTHES, design.clothes);
  return {
    top: clothes.top,
    pants: clothes.pants,
    accent: clothes.accent,
    skin: pick(SKIN_COLORS, design.skin).hex,
    hair: pick(HAIR_COLORS, design.hairColor).hex,
  };
}

// Only a linked avatar (harness connected) lives in the city.
function syncWorld() {
  if (!window.CityLife) return;
  const active = activeAvatar(store);
  if (!active || !active.provider) {
    window.CityLife.sync({ avatar: null, introSeen: false });
    return;
  }
  window.CityLife.sync({
    avatar: {
      id: active.id,
      name: active.design.name,
      palette: resolvePalette(active.design),
      stops: stopsFor(active.interests),
    },
    introSeen: lifeFor(life, active.id).introSeen,
  });
}

function fillStatsPanel(container, avatar) {
  if (!container) return;
  if (!avatar) {
    container.replaceChildren();
    container.hidden = true;
    return;
  }
  container.hidden = false;
  const entry = lifeFor(life, avatar.id);
  const list = el("dl", "stats-list");
  for (const row of statsRows(entry.stats)) {
    const wrap = el("div", "stats-row");
    wrap.dataset.stat = row.key;
    const head = el("div", "stats-row-head");
    head.append(el("dt", "", row.label), el("dd", "", String(row.value)));
    wrap.append(head, el("p", "stats-source", row.source));
    list.appendChild(wrap);
  }
  const nodes = [
    el("h3", "stats-title", "Live statistics"),
    el("p", "stats-owner", `For ${avatar.design.name}, updated as tasks finish in the city.`),
    list,
  ];
  if (entry.lastEvent) {
    const when = entry.lastEvent.at ? new Date(entry.lastEvent.at).toISOString().slice(11, 16) : "";
    nodes.push(el("p", "stats-last", `Last task: ${entry.lastEvent.task}${when ? ` (${when} UTC)` : ""}`));
  }
  container.replaceChildren(...nodes);
}

function refreshOpenStats() {
  if (!certificateModal.hidden) {
    const avatar = existingAvatar() || activeAvatar(store);
    if (avatar) fillStatsPanel(certificateStats, avatar);
  }
  if (!cityRecordModal.hidden) {
    const avatar = store.avatars.find((item) => item.id === cityRecordAvatarId);
    if (avatar) fillStatsPanel(cityRecordStats, avatar);
  }
}

// --- 3D preview lifecycle (one renderer for the page, stopped when panel closes) ---
function ensurePreview() {
  if (previewReady) return;
  previewReady = true;
  preview = createAvatarPreview(avatar3dMount);
  previewFallback = !preview;
  avatar3dMount.hidden = previewFallback;
  avatarFallback.hidden = !previewFallback;
  avatarPreviewNote.hidden = !previewFallback;
}

function renderPreview() {
  ensurePreview();
  if (preview) {
    preview.update(draftDesign);
  } else {
    avatarFallback.innerHTML = createBlockyAvatarSvg(draftDesign, "adult") +
      createBlockyAvatarSvg(draftDesign, "baby");
  }
}

function startPreview() {
  renderPreview();
  if (preview) preview.start();
}

function stopPreview() {
  if (preview) preview.stop();
}

// --- Avatar creator panel ---
function renderInterests(limitReached = false) {
  for (const btn of interestButtons) {
    btn.setAttribute("aria-pressed", String(draftInterests.includes(btn.dataset.interestId)));
  }
  const count = draftInterests.length;
  interestStatus.textContent = limitReached
    ? `Limit reached: ${INTEREST_LIMIT} of ${INTEREST_LIMIT} chosen.`
    : `${count} of ${INTEREST_LIMIT} chosen`;
  interestStatus.classList.toggle("is-limit", limitReached);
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
  renderInterests();
  renderPreview();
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

function setPanelView(view) {
  const isAvatar = view !== "connect";
  avatarPanel.hidden = !isAvatar;
  connectPanel.hidden = isAvatar;
  panelAvatarBtn.classList.toggle("is-active", isAvatar);
  panelConnectBtn.classList.toggle("is-active", !isAvatar);
  panelAvatarBtn.setAttribute("aria-pressed", String(isAvatar));
  panelConnectBtn.setAttribute("aria-pressed", String(!isAvatar));
  avatarTitle.textContent = isAvatar
    ? (editing && editing.id ? "Your avatar" : "Create your avatar")
    : "Connect your agent";
  avatarCard.scrollTop = 0;
  if (avatarModal.hidden) return;
  if (isAvatar) startPreview();
  else stopPreview();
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
  draftInterests = normalizeInterests(avatar.interests);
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
    draftInterests = [];
    avatarSaveBtn.textContent = "Welcome the baby";
    placeCostNote(avatarSwitcher, store.avatars.length > 0);
    setProviderLine(provider);
    recordActions.hidden = true;
    renderSwitcher(null);
    writeForm();
    setAvatarError("");
  }
  if (avatarModal.hidden) showModal(avatarModal, nameInput, { keepFocus });
  else avatarCard.scrollTop = 0;
  setPanelView("avatar");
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
      interests: draftInterests,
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

function buildIdCardArticle(avatar, card) {
  const article = el("article", "id-card");
  const band = el("header", "id-card-band");
  band.append(el("span", "id-card-city", card.issuedIn), el("span", "id-card-kind", "Avatar ID"));
  const main = el("div", "id-card-main");
  const portrait = el("div", "id-card-portrait");
  portrait.setAttribute("aria-hidden", "true");
  portrait.innerHTML = createBlockyAvatarSvg(avatar.design, avatar.stage === "baby" ? "baby" : "adult");
  main.append(portrait, factList([
    ["Name", card.name],
    ["Date of birth", card.dateOfBirth ? card.dateOfBirth.label : NOT_RECORDED],
    ["Provider", card.provider],
    ["Design", card.design],
    ["Interests", card.interests],
    ["Issued in", card.issuedIn],
  ]));
  article.append(band, main, el("footer", "id-card-foot", `Record ${card.recordId}`));
  return article;
}

function renderIdCard(avatar, card) {
  idCardBody.replaceChildren(buildIdCardArticle(avatar, card));
}

function buildCertificateArticle(cert) {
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
  return scroll;
}

function renderCertificate(avatar, cert) {
  certificateBody.replaceChildren(buildCertificateArticle(cert));
  fillStatsPanel(certificateStats, avatar);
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
  renderCertificate(avatar, cert);
  showModal(certificateModal, certificateCloseBtn);
}

// Opened from the avatar's name button in the city: ID card, birth certificate and live stats.
function openAvatarRecord(avatarId) {
  const avatar = store.avatars.find((item) => item.id === avatarId);
  const card = avatar ? buildIdCard(avatar) : null;
  const cert = avatar ? buildCertificate(avatar) : null;
  if (!card || !cert) return;
  cityRecordAvatarId = avatar.id;
  cityRecordTitle.textContent = `${avatar.design.name}: records`;
  cityRecordIdCard.replaceChildren(buildIdCardArticle(avatar, card));
  cityRecordCertificate.replaceChildren(buildCertificateArticle(cert));
  fillStatsPanel(cityRecordStats, avatar);
  if (cityRecordModal.hidden) showModal(cityRecordModal, cityRecordCloseBtn);
}

function openRelationship() {
  if (!existingAvatar()) return;
  renderRelationshipTree();
  showModal(relationshipModal, relationshipCloseBtn);
}

// --- Top-left combined button ---
function renderTopbar() {
  syncWorld();
  const active = activeAvatar(store);
  if (active) {
    openBtn.textContent = active.design.name;
    openBtn.setAttribute("aria-label", `Edit avatar ${active.design.name}`);
    newBtn.hidden = false;
  } else {
    openBtn.textContent = "Create avatar & connect agent";
    openBtn.setAttribute("aria-label", "Create avatar and connect agent");
    newBtn.hidden = true;
  }
}

// --- Connect flow (simulated sign-in), second view of the same panel ---
function setConnectError(message) {
  connectError.textContent = message;
  connectError.hidden = !message;
}

function resetProviderChoice() {
  chosenProvider = null;
  for (const btn of providerButtons) btn.setAttribute("aria-pressed", "false");
  providerStatus.textContent = "";
}

function resetConnectFlow() {
  understandBox.checked = false;
  continueBtn.disabled = true;
  stepDisclaimer.hidden = false;
  stepAccount.hidden = true;
  placeCostNote(connectProviders, store.avatars.length > 0);
  connectNameInput.value = "";
  resetProviderChoice();
  setConnectError("");
}

function openConnect() {
  resetConnectFlow();
  setPanelView("connect");
  if (avatarModal.hidden) showModal(avatarModal, understandBox);
  else understandBox.focus({ preventScroll: true });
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
  resetConnectFlow();
  openCreator({ provider, name }, { keepFocus: true });
}

// --- Wiring ---
function init() {
  fillSelect(hairStyleSelect, HAIR_STYLES);
  fillSelect(hairColorSelect, HAIR_COLORS);
  fillSelect(bodySelect, BODY_TYPES);
  fillSelect(clothesSelect, CLOTHES);
  fillSelect(glassesSelect, GLASSES);
  fillSelect(skinSelect, SKIN_COLORS);
  fillSelect(heightSelect, HEIGHTS);

  for (const item of INTERESTS) {
    const btn = el("button", "interest-btn", item.label);
    btn.type = "button";
    btn.dataset.interestId = item.id;
    btn.setAttribute("aria-pressed", "false");
    interestList.appendChild(btn);
    interestButtons.push(btn);
  }

  renderTopbar();

  openBtn.addEventListener("click", () => {
    const active = activeAvatar(store);
    if (active) openCreator({ avatarId: active.id });
    else openCreator();
  });
  newBtn.addEventListener("click", () => openCreator());

  avatarForm.addEventListener("input", (event) => {
    if (!designFields.has(event.target)) return;
    draftDesign = readFormDesign();
    renderPreview();
  });
  avatarForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveFromCreator();
  });
  interestList.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-interest-id]");
    if (!btn) return;
    const result = toggleInterest(draftInterests, btn.dataset.interestId);
    draftInterests = result.interests;
    renderInterests(result.limitReached);
  });
  panelAvatarBtn.addEventListener("click", () => setPanelView("avatar"));
  panelConnectBtn.addEventListener("click", openConnect);

  avatarCloseBtn.addEventListener("click", () => closeModal(avatarModal));
  avatarCancelBtn.addEventListener("click", () => closeModal(avatarModal));

  openIdCardBtn.addEventListener("click", openIdCard);
  openCertificateBtn.addEventListener("click", openCertificate);
  openTreeBtn.addEventListener("click", openRelationship);
  idCardCloseBtn.addEventListener("click", () => closeModal(idCardModal));
  certificateCloseBtn.addEventListener("click", () => closeModal(certificateModal));
  cityRecordCloseBtn.addEventListener("click", () => closeModal(cityRecordModal));
  relationshipCloseBtn.addEventListener("click", () => closeModal(relationshipModal));

  avatarSwitcher.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-avatar-id]");
    if (chip) selectAvatar(chip.dataset.avatarId);
  });

  understandBox.addEventListener("change", () => {
    continueBtn.disabled = !understandBox.checked;
  });
  continueBtn.addEventListener("click", goToAccountStep);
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

  // City avatar events: intro seen once (stored at intro start, so a reload mid-intro never replays it),
  // finished tasks feed the stats, name button opens records.
  const markSeenFromEvent = (event) => {
    const id = event.detail && event.detail.avatarId;
    if (!id || lifeFor(life, id).introSeen) return;
    saveLifeStore(markIntroSeen(life, id));
  };
  window.addEventListener("citylife:introstart", markSeenFromEvent);
  window.addEventListener("citylife:introdone", markSeenFromEvent);
  window.addEventListener("citylife:activity", (event) => {
    const detail = event.detail || {};
    if (!detail.avatarId || !detail.interestId) return;
    const result = recordActivity(life, detail.avatarId, detail.interestId, Date.now());
    if (!result.event) return;
    saveLifeStore(result.life);
    refreshOpenStats();
  });
  window.addEventListener("citylife:namerecord", (event) => {
    if (event.detail && event.detail.avatarId) openAvatarRecord(event.detail.avatarId);
  });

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
