import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  AGING_RULE, AGING_TIERS, AGING_TIER_COUNT, getAgingTier, getAgentGateInput,
} from "../js/aging.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(path.join(root, "js/aging.js"), "utf8");

// --- The 8 tiers from the criteria file, in order ---
const expected = [
  ["infant", 1, "Infant", "0-1", "Grounded reflex"],
  ["toddler", 2, "Toddler", "1-3", "Verified tool-making"],
  ["child", 3, "Child", "3-7", "Long-horizon planning"],
  ["adolescent", 4, "Adolescent", "7-12", "Certified finite search"],
  ["teen", 5, "Teen", "12-18", "Combinatorial construction"],
  ["young-adult", 6, "Young adult", "18-25", "Algorithm discovery"],
  ["adult", 7, "Adult", "25-40", "Open formal proof"],
  ["elder", 8, "Elder", "40+", "Grounded lab campaign"],
];
{
  assert.equal(AGING_TIER_COUNT, 8);
  assert.equal(AGING_TIERS.length, 8, "the ladder has exactly 8 tiers");
  assert.equal(Object.isFrozen(AGING_TIERS), true, "the ladder is frozen");
  assert.deepEqual(AGING_TIERS.map((tier) => [tier.id, tier.order, tier.name, tier.ages, tier.milestone]), expected);
  assert.equal(new Set(AGING_TIERS.map((tier) => tier.id)).size, 8, "tier ids are unique");
  for (const tier of AGING_TIERS) {
    assert.equal(Object.isFrozen(tier), true, `${tier.id} is frozen`);
    for (const field of ["problem", "whyModelFails", "verifier", "example", "costAndSafety"]) {
      assert.equal(typeof tier[field], "string");
      assert.ok(tier[field].trim().length > 20, `${tier.id}.${field} has real text`);
    }
  }
  const allText = JSON.stringify(AGING_TIERS);
  for (const phrase of [
    "50 interaction episodes", "CLEVER", "Sokoban", "UNSAT certificate", "cap set of at least 1,104 points",
    "sorting network for 17 inputs", "Formal Conjectures", "wet-lab bench",
  ]) {
    assert.ok(allText.includes(phrase), `criteria text present: ${phrase}`);
  }
}

// --- The rule: only the current task and verifier feedback reach the agent ---
{
  assert.ok(AGING_RULE.includes("only the current task and verifier feedback"), "rule names the only allowed input");
  assert.ok(AGING_RULE.includes("Do not tell it the mission or the later tiers."), "rule hides mission and later tiers");
}

// --- Accessor fails closed on a missing or unknown tier ---
{
  assert.equal(getAgingTier("infant").name, "Infant");
  assert.equal(getAgingTier("young-adult").milestone, "Algorithm discovery");
  assert.equal(getAgingTier("elder").ages, "40+");
  for (const bad of ["", "unknown", "Infant", "infant ", null, undefined, 1, {}, [], "constructor", "__proto__", "toString"]) {
    assert.throws(() => getAgingTier(bad), /Unknown aging tier/, `missing tier fails closed: ${String(bad)}`);
  }
}

// --- Agent input contains only task and verifier feedback ---
{
  const input = getAgentGateInput("infant", {
    task: "  Push the block to the goal.  ",
    verifierFeedback: "Failed 3 of 100 seeds.",
    tier: "elder",
    milestone: "Grounded lab campaign",
    mission: "AGI",
    futureTiers: ["elder"],
  });
  assert.deepEqual(Object.keys(input), ["task", "verifierFeedback"], "only task and feedback are returned");
  assert.deepEqual(input, { task: "Push the block to the goal.", verifierFeedback: "Failed 3 of 100 seeds." });
  assert.equal(Object.isFrozen(input), true, "agent input is frozen");
  const text = JSON.stringify(input);
  assert.ok(!/infant|toddler|elder|tier|milestone|mission|future/i.test(text), "no tier, mission or future data leaks");
  assert.equal(getAgentGateInput("child", { task: "Plan the boxes.", verifierFeedback: "" }).verifierFeedback, "",
    "empty verifier feedback is valid");

  assert.throws(() => getAgentGateInput("unknown", { task: "x", verifierFeedback: "" }), /Unknown aging tier/,
    "missing tier fails closed");
  assert.throws(() => getAgentGateInput("infant", { task: "x" }), /Verifier feedback is required/);
  assert.throws(() => getAgentGateInput("infant", { task: "", verifierFeedback: "" }), /Current task is required/);
  assert.throws(() => getAgentGateInput("infant", { task: "   ", verifierFeedback: "" }), /Current task is required/);
  assert.throws(() => getAgentGateInput("infant", { task: 5, verifierFeedback: "" }), /Current task is required/);
  assert.throws(() => getAgentGateInput("infant", { task: "x", verifierFeedback: null }), /Verifier feedback is required/);
  assert.throws(() => getAgentGateInput("infant"), /Current task is required/, "missing input fails closed");
}

// --- Data module only: no browser, storage, network, console, or side effects ---
{
  assert.ok(!/\bconsole\s*\./.test(source), "aging.js writes nothing to the console");
  assert.ok(!/\bdocument\b/.test(source) && !/\bwindow\b/.test(source), "aging.js has no DOM access");
  assert.ok(!/\blocalStorage\b|\bsessionStorage\b/.test(source), "aging.js has no storage access");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(source), "aging.js makes no network calls");
  assert.deepEqual([...source.matchAll(/export function (\w+)/g)].map((match) => match[1]),
    ["getAgingTier", "getAgentGateInput"], "only the two read accessors are exported as functions");
}

console.log("all aging tests pass");
