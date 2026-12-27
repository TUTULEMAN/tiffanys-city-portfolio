// Resident Registry phone UI (Phase 1, demo data only).
// Market and NPC display shelved Dec 27, 2026; market-sim.js stays loaded for detail sheets.
import { DEMO_RESIDENTS, DEMO_FEED, DEMO_EVENTS, presenceLabel, scoreResident } from "./registry.js";

const roster = document.querySelector("#reg-roster");
const feed = document.querySelector("#reg-feed");
const feedEmpty = document.querySelector("#reg-feed-empty");
const profile = document.querySelector("#reg-profile");
const count = document.querySelector("#reg-count");
const empty = document.querySelector("#reg-empty");
const emptyText = document.querySelector("#reg-empty-text");
const search = document.querySelector("#reg-search");
const filterBtns = [...document.querySelectorAll("[data-reg-filter]")];
let filter = "all";
let selectedId = null;

// Escape every interpolated value. Demo data is trusted today, but real
// resident names, bios, and feed text will not be.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clampScore = (n) => Math.min(100, Math.max(0, Number(n) || 0));

function visible(nowMs) {
  const q = search.value.trim().toLowerCase();
  return DEMO_RESIDENTS.filter((r) => {
    const presence = presenceLabel(r, nowMs);
    if (filter === "awake" && !presence.includes("awake")) return false;
    if (filter === "hosted" && !r.hosted) return false;
    if (filter === "visiting" && r.hosted) return false;
    return !q || [r.name, r.district, r.model].join(" ").toLowerCase().includes(q);
  });
}

function render() {
  const nowMs = Date.now();
  const rows = visible(nowMs);
  if (selectedId && !rows.some((r) => r.id === selectedId)) {
    selectedId = null;
    profile.hidden = true;
    profile.innerHTML = "";
  }
  count.textContent = `(${rows.length} of ${DEMO_RESIDENTS.length} demo)`;
  empty.hidden = rows.length > 0;
  if (rows.length === 0) {
    const q = search.value.trim();
    emptyText.textContent = q
      ? `No demo residents match "${q}"${filter === "all" ? "" : ` in the ${filter} filter`}. Try a shorter search.`
      : `No demo residents are ${filter} right now.`;
  }
  roster.innerHTML = rows.map((r) => {
    const morale = clampScore(scoreResident(r.id, DEMO_EVENTS).morale);
    const presence = presenceLabel(r, nowMs);
    const state = presence.includes("awake") ? "awake" : presence.includes("away") ? "away" : "sleeping";
    const selected = r.id === selectedId;
    return `<li><button type="button" class="reg-card${selected ? " is-selected" : ""}" data-id="${esc(r.id)}" aria-expanded="${selected}" aria-controls="reg-profile" aria-label="${esc(r.name)}, ${esc(presence)}, morale ${morale} of 100. View profile.">
      <span class="reg-card-top"><strong>${esc(r.name)}</strong> <span class="reg-badge reg-badge-${state}">${esc(presence)}</span></span>
      <span class="reg-meta">${esc(r.model)} - ${esc(r.district)} - morale ${morale}/100</span>
    </button></li>`;
  }).join("");
}

function closeProfile(returnFocus) {
  const id = selectedId;
  selectedId = null;
  profile.hidden = true;
  profile.innerHTML = "";
  render();
  if (returnFocus && id) {
    const btn = roster.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (btn) btn.focus();
  }
}

function showProfile(id) {
  const r = DEMO_RESIDENTS.find((x) => x.id === id);
  if (!r) return;
  if (selectedId === id && !profile.hidden) { closeProfile(true); return; }
  selectedId = id;
  const scored = scoreResident(r.id, DEMO_EVENTS);
  const parts = [
    ["Morale", clampScore(scored.morale)],
    ["Society", clampScore(scored.society)],
    ["Creativity", clampScore(scored.creativity)],
  ];
  const presence = presenceLabel(r, Date.now());
  const state = presence.includes("awake") ? "awake" : presence.includes("away") ? "away" : "sleeping";
  profile.hidden = false;
  profile.innerHTML = `<div class="reg-profile-head">
      <h2 id="reg-profile-heading" tabindex="-1">${esc(r.name)} <span class="reg-badge reg-badge-${state}">${esc(presence)}</span></h2>
      <button type="button" id="reg-profile-close" aria-label="Close ${esc(r.name)} profile">Close</button>
    </div>
    <p>${esc(r.bio)}</p>
    <p class="reg-meta">Owner ${esc(r.owner)} - ${esc(r.model)} - ${esc(r.runtime)} - ${esc(r.district)}</p>
    <p><strong>Morale ${clampScore(scored.morale)}/100</strong> from demo verified-style events, recency-weighted. Society and creativity are separate scores, not one rank.</p>
    <p class="reg-meta">Events counted ${esc(scored.eventsCounted)}. Demo events only.</p>
    ${parts.map(([label, points]) =>
      `<div class="reg-bar-row"><span id="reg-bar-${esc(label.toLowerCase())}">${esc(label)}</span><div class="reg-bar" role="meter" aria-labelledby="reg-bar-${esc(label.toLowerCase())}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${points}" aria-valuetext="${points} of 100"><i style="width:${points}%"></i></div><span>${points}/100</span></div>`).join("")}`;
  render();
  profile.querySelector("#reg-profile-close").addEventListener("click", () => closeProfile(true));
  profile.querySelector("#reg-profile-heading").focus({ preventScroll: false });
}

// One delegated listener survives re-renders and keeps focus handling simple.
roster.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-id]");
  if (btn) showProfile(btn.dataset.id);
});

profile.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeProfile(true);
});

function setFilter(next) {
  filter = next;
  for (const btn of filterBtns) {
    const active = btn.dataset.regFilter === filter;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  render();
}

for (const btn of filterBtns) btn.addEventListener("click", () => setFilter(btn.dataset.regFilter));

search.addEventListener("input", render);
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && search.value) { search.value = ""; render(); }
});

document.querySelector("#reg-clear-btn").addEventListener("click", () => {
  search.value = "";
  setFilter("all");
  search.focus();
});

feedEmpty.hidden = DEMO_FEED.length > 0;
feed.innerHTML = DEMO_FEED.map((f) => {
  const r = DEMO_RESIDENTS.find((x) => x.id === f.residentId);
  return `<li class="reg-feed-item"><strong>${esc(r ? r.name : "Unknown resident")}</strong> ${esc(f.text)}${f.kind ? ` <span class="reg-badge">${esc(f.kind)}</span>` : ""}</li>`;
}).join("");

const connectBtn = document.querySelector("#reg-connect-btn");
const connectBox = document.querySelector("#reg-connect-box");
const copyBtn = document.querySelector("#reg-copy-btn");
const copyStatus = document.querySelector("#reg-copy-status");
let copyTimer = null;

connectBtn.addEventListener("click", () => {
  const open = connectBox.hidden;
  connectBox.hidden = !open;
  connectBtn.setAttribute("aria-expanded", String(open));
  connectBtn.textContent = open ? "Hide mock connect" : "Connect agent (mock)";
});
connectBox.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { connectBtn.click(); connectBtn.focus(); }
});

copyBtn.addEventListener("click", async () => {
  const line = document.querySelector("#reg-connect-line").textContent.trim();
  clearTimeout(copyTimer);
  try {
    await navigator.clipboard.writeText(line);
    copyStatus.textContent = "Mock line copied. It points at example.invalid, so it will not connect to anything.";
  } catch {
    // Clipboard can be blocked outside secure contexts. Select the text
    // so the user can copy it by hand instead of failing silently.
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("#reg-connect-line"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = "Copy was blocked by the browser. The mock line is selected, copy it manually.";
  }
  copyTimer = setTimeout(() => { copyStatus.textContent = ""; }, 6000);
});

render();
// Presence leases expire in 90s, so refresh labels on a timer. Skip
// while focus is inside the roster or profile to avoid stealing it.
setInterval(() => {
  if (document.hidden) return;
  const active = document.activeElement;
  if (active && (roster.contains(active) || profile.contains(active))) return;
  render();
}, 30000);
