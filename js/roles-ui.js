// Tiffany's City - world roles UI (pass 1B-3).
// Sends role data and lines to the city scene and renders the founding council sheet.
import {
  RESIDENTS, OFFICERS, LEAKS, SERVICE_DOOR, LAWS,
  WALK_SPEED, WORK_SECONDS, HOME_SECONDS, OFFICER_SPEED, RESPOND_SECONDS,
  councilState,
} from "./roles.js";

const councilBtn = document.getElementById("council-btn");
const councilSheet = document.getElementById("council-sheet");
const closeCouncilBtn = document.getElementById("close-council-btn");
const seatsEl = document.getElementById("council-seats");
const lawsEl = document.getElementById("council-laws");
const viewport = document.getElementById("viewport");
const timelineSheet = document.getElementById("timeline-sheet");
const marketSheet = document.getElementById("market-sheet");

function renderCouncil() {
  if (!seatsEl || !lawsEl) return;
  seatsEl.textContent = "";
  for (const seat of councilState()) {
    const li = document.createElement("li");
    li.className = "council-seat";
    li.dataset.seat = seat.seatId;

    const head = document.createElement("div");
    head.className = "council-seat-head";
    const title = document.createElement("strong");
    title.className = "council-seat-title";
    title.textContent = seat.title;
    const status = document.createElement("span");
    status.className = "council-seat-status";
    status.textContent = seat.open ? "Open" : "Held";
    head.append(title, status);

    const duty = document.createElement("p");
    duty.className = "council-seat-duty";
    duty.textContent = seat.duty;
    const note = document.createElement("p");
    note.className = "council-seat-note";
    note.textContent = seat.open ? "Reserved for a human founder." : `Held by ${seat.heldBy}.`;

    li.append(head, duty, note);
    seatsEl.appendChild(li);
  }
  lawsEl.textContent = "";
  for (const law of LAWS) {
    const li = document.createElement("li");
    li.textContent = law;
    lawsEl.appendChild(li);
  }
}

function syncDrawer() {
  if (!viewport) return;
  const anyOpen = [councilSheet, timelineSheet, marketSheet]
    .some((el) => el && el.classList.contains("is-open"));
  if (anyOpen) viewport.dataset.drawer = "open";
  else delete viewport.dataset.drawer;
}

let councilOpener = null;
let councilInerted = [];

function clearCouncilInert() {
  for (const el of councilInerted) el.inert = false;
  councilInerted = [];
}

function setCouncilInert(layer) {
  clearCouncilInert();
  for (const el of layer.parentElement.children) {
    if (el === layer || el.inert) continue;
    el.inert = true;
    councilInerted.push(el);
  }
}

function councilFocusables() {
  return Array.from(councilSheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((el) => !el.disabled && el.getClientRects().length > 0);
}

function openCouncil() {
  if (!councilSheet) return;
  if (timelineSheet && timelineSheet.classList.contains("is-open")) {
    document.getElementById("close-timeline-btn")?.click();
  }
  if (marketSheet && marketSheet.classList.contains("is-open")) {
    document.getElementById("close-market-btn")?.click();
  }
  const active = document.activeElement;
  councilOpener = active instanceof HTMLElement && active !== document.body ? active : councilBtn;
  councilSheet.classList.add("is-open");
  councilSheet.setAttribute("aria-hidden", "false");
  if (councilBtn) councilBtn.setAttribute("aria-expanded", "true");
  setCouncilInert(councilSheet);
  if (closeCouncilBtn) closeCouncilBtn.focus({ preventScroll: true });
  syncDrawer();
}

function closeCouncil() {
  if (!councilSheet || !councilSheet.classList.contains("is-open")) return;
  councilSheet.classList.remove("is-open");
  councilSheet.setAttribute("aria-hidden", "true");
  if (councilBtn) councilBtn.setAttribute("aria-expanded", "false");
  clearCouncilInert();
  syncDrawer();
  const opener = councilOpener;
  councilOpener = null;
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
}

function sendRoles() {
  if (!window.CityLife || typeof window.CityLife.setRoles !== "function") return false;
  window.CityLife.setRoles({
    residents: RESIDENTS,
    officers: OFFICERS,
    leaks: LEAKS,
    serviceDoor: SERVICE_DOOR,
    timing: {
      walkSpeed: WALK_SPEED,
      workSeconds: WORK_SECONDS,
      homeSeconds: HOME_SECONDS,
      officerSpeed: OFFICER_SPEED,
      respondSeconds: RESPOND_SECONDS,
    },
  });
  return true;
}

renderCouncil();
if (councilBtn) {
  councilBtn.addEventListener("click", () => {
    if (councilSheet.classList.contains("is-open")) closeCouncil();
    else openCouncil();
  });
}
if (closeCouncilBtn) closeCouncilBtn.addEventListener("click", closeCouncil);
window.addEventListener("keydown", (event) => {
  if (!councilSheet || !councilSheet.classList.contains("is-open")) return;
  if (event.key === "Escape") {
    if (document.querySelector(".onboarding-layer:not([hidden])")) return;
    closeCouncil();
    return;
  }
  if (event.key !== "Tab") return;
  const items = councilFocusables();
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!councilSheet.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
});
if (!sendRoles()) window.addEventListener("load", sendRoles);
