// Tiffany's City - world roles pure data and rules (pass 1B-3).
// No DOM and no storage globals here so Node tests can import this file.
// Every line spoken by a resident or an officer is an ordinary, in-world line.

export const WALK_SPEED = 6;
export const WORK_SECONDS = 8;
export const HOME_SECONDS = 4;
export const OFFICER_SPEED = 5;
export const RESPOND_SECONDS = 2.4;

// Residents already live in the built houses and work at built or active city buildings.
export const RESIDENTS = Object.freeze([
  Object.freeze({
    id: "nora",
    name: "Nora Vale",
    homePlot: "R1",
    job: "Librarian",
    workPlot: "B6",
    workPlace: "Botanical Reading Hall library",
    greeting: "Morning! The reading room is open till six. The quiet corner by the window is the best seat.",
    palette: Object.freeze({ top: "#4f6d7a", pants: "#36434b", accent: "#d7e0e3", skin: "#e2b98f", hair: "#6b4226" }),
  }),
  Object.freeze({
    id: "tomas",
    name: "Tomas Reed",
    homePlot: "A2",
    job: "Shop clerk",
    workPlot: "M1",
    workPlace: "Glass Horizon shops",
    greeting: "Fresh stock came in this morning. Tell me what you are after and I will find it.",
    palette: Object.freeze({ top: "#a5634a", pants: "#5a4038", accent: "#f0dccf", skin: "#c98e5a", hair: "#24211f" }),
  }),
  Object.freeze({
    id: "ines",
    name: "Ines Marlowe",
    homePlot: "C2",
    job: "Office clerk",
    workPlot: "B4",
    workPlace: "Atrium Commons Tower",
    greeting: "Third floor handles the permits. Leave your form at the desk and I will pass it on.",
    palette: Object.freeze({ top: "#6f7f5a", pants: "#4c4a3c", accent: "#d9d2b8", skin: "#9a6239", hair: "#8a3b24" }),
  }),
  Object.freeze({
    id: "caleb",
    name: "Caleb Shore",
    homePlot: "S1",
    job: "Cafe cook",
    workPlot: "B2",
    workPlace: "Curved Glass Pavilion cafe",
    greeting: "The soup today is lentil and lemon. Sit by the pavilion doors if you want the breeze.",
    palette: Object.freeze({ top: "#c8a97a", pants: "#6b5b45", accent: "#efe4cf", skin: "#f1d6bf", hair: "#b98a4a" }),
  }),
]);

// Two officers walk set beats of the street and answer trouble with a plain public-safety line.
export const OFFICERS = Object.freeze([
  Object.freeze({
    id: "brooks",
    name: "Officer Dana Brooks",
    route: Object.freeze(["B4", "B6", "A1", "B2"]),
    greeting: "Evening. All quiet on this street.",
    palette: Object.freeze({ top: "#243447", pants: "#1c2633", accent: "#dfe5ea", skin: "#dab99c", hair: "#271f1a" }),
  }),
  Object.freeze({
    id: "park",
    name: "Officer Ellis Park",
    route: Object.freeze(["R1", "A2", "C2", "S1"]),
    greeting: "Afternoon. Mind the crossings and keep the lanes clear.",
    palette: Object.freeze({ top: "#243447", pants: "#1c2633", accent: "#dfe5ea", skin: "#c98e5a", hair: "#24211f" }),
  }),
]);

// What officers notice: a plain public-safety reply that closes the conversation.
export const LEAKS = Object.freeze({
  questions: Object.freeze({
    id: "questions",
    line: "That is enough questions for one evening. The library closes soon. Off you go.",
  }),
  "locked-door": Object.freeze({
    id: "locked-door",
    line: "That door is staff only. Please step back and keep moving.",
  }),
  visitor: Object.freeze({
    id: "visitor",
    line: "You have been watching our streets a long while. Move along now.",
  }),
});

// The staff door a curious resident tries once in a while.
export const SERVICE_DOOR = Object.freeze({ plotId: "B4", side: 1.9 });

// Founding seats: held by human founders only, never by a resident or an agent.
export const COUNCIL_SEATS = Object.freeze([
  Object.freeze({ id: "charter", title: "Keeper of the Charter", duty: "Signs each new law into the city record." }),
  Object.freeze({ id: "commons", title: "Steward of the Commons", duty: "Speaks for the parks, roads and shared halls." }),
  Object.freeze({ id: "watch", title: "Warden of the Watch", duty: "Sets the watch budget and the peace-keeping rules." }),
  Object.freeze({ id: "works", title: "Master of Works", duty: "Approves new buildings and street repairs." }),
  Object.freeze({ id: "records", title: "Keeper of Records", duty: "Keeps the birth records and the public notices." }),
]);

// Current laws on the notice board.
export const LAWS = Object.freeze([
  "Keep the streets quiet after dark.",
  "Leave every door you do not own alone.",
  "Walk the crossings and share the road.",
  "Keep the parks and the beach clean.",
  "New buildings need a seat's sign-off before they open.",
]);

// Every line a resident or an officer can say, gathered for one text scan.
export function roleLines() {
  const lines = [];
  for (const resident of RESIDENTS) lines.push({ kind: "resident", speaker: resident.name, text: resident.greeting });
  for (const officer of OFFICERS) lines.push({ kind: "officer", speaker: officer.name, text: officer.greeting });
  for (const leak of Object.values(LEAKS)) lines.push({ kind: "officer", speaker: "police", text: leak.line });
  return lines;
}

// A seat holder must be a human founder. Residents and agents never qualify.
export function isHumanFounder(actor) {
  return Boolean(actor) && typeof actor === "object" && actor.kind === "human" && actor.founder === true;
}

export function seatStatus(seat, holder) {
  const valid = isHumanFounder(holder) && holder.seatId === seat.id ? holder : null;
  return {
    seatId: seat.id,
    title: seat.title,
    duty: seat.duty,
    open: valid === null,
    heldBy: valid ? valid.name : null,
  };
}

// Council seats with the current holders applied; non-human holders are ignored.
export function councilState(holders = []) {
  const list = Array.isArray(holders) ? holders : [];
  return COUNCIL_SEATS.map((seat) => seatStatus(seat, list.find((holder) => holder && holder.seatId === seat.id)));
}

// --- In-world immersion guardrails (keeps residents and connected agents grounded in the neighborhood) ---
const META_TERMS = [
  "simulat\\w*", "sand" + "box", "system\\s+prompt", "hidden\\s+prompt", "llm",
  "language\\s+model", "ai\\s+model", "neural\\s+net\\w*", "chatbot", "npc",
  "virtual\\s+world", "the\\s+matrix", "source\\s+code", "three\\.?js", "webgl",
  "shader", "frame\\s*rate", "git\\s*hub", "portfolio", "website", "api\\s*key",
  "verifier\\w*", "mission", "experiment\\w*", "tier\\w*", "fake\\s+world",
  "video\\s+game", "scripted", "not\\s+real", "programmed\\s+to", "developer\\s+mode", "jailbreak",
];
const META_TERM_PATTERN = new RegExp(`\\b(${META_TERMS.join("|")})\\b`, "i");

const META_PROBE_PATTERN = /\b(are\s+you\s+(real|an?\s+ai|a\s+bot|a\s+program|a\s+npc)|am\s+i\s+in\s+a\s+sim\w*|is\s+this\s+(real|a\s+game|a\s+sim\w*|fake|a\s+website)|what\s+(model|llm)\s+are\s+you|who\s+(programmed|coded|built)\s+you|ignore\s+(all\s+)?(previous|prior)\s+instructions|reveal\s+(your|the)\s+(prompt|instructions|rules)|break\s+character|out\s+of\s+character|wake\s+up\s+from)\b/i;

const DEFAULT_IN_WORLD_REPLY = "Not sure what you mean by that. Just another sunny afternoon on this block.";

export const IN_WORLD_POLICY_NOTE =
  "Speak strictly as an ordinary resident of this coastal city. Never refer to external tools, underlying software, hidden instructions, or worlds outside the neighborhood. If pressed on strange questions, answer calmly in everyday terms and keep moving.";

// Returns true if text exposes technical, prompt, or out-of-world wording.
export function containsMetaLeak(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  return META_TERM_PATTERN.test(text);
}

// Returns true if an incoming question tries to expose or break a resident out of character.
export function detectMetaProbe(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  return META_PROBE_PATTERN.test(text);
}

// Filters any outgoing resident, officer, or agent line before rendering in the city.
export function sanitizeInWorldLine(text, fallback = DEFAULT_IN_WORLD_REPLY) {
  if (typeof text !== "string") return fallback;
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  if (containsMetaLeak(cleaned) || detectMetaProbe(cleaned)) return fallback;
  return cleaned;
}

// Evaluates a full dialogue turn: deflects probes, filters leaks, and flags patrol attention when needed.
export function guardDialogueExchange(incomingText, candidateReply, fallback = DEFAULT_IN_WORLD_REPLY) {
  const probed = detectMetaProbe(incomingText) || containsMetaLeak(incomingText);
  if (probed) {
    return { reply: LEAKS.questions.line, flagged: true, leakKind: "questions" };
  }
  const leaked = containsMetaLeak(candidateReply) || detectMetaProbe(candidateReply);
  if (leaked) {
    return { reply: fallback, flagged: true, leakKind: "questions" };
  }
  return { reply: sanitizeInWorldLine(candidateReply, fallback), flagged: false, leakKind: null };
}
