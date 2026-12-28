// Tiffany's City - aging ladder data (pass 1B-1).
// Data and read accessors only. This file is not loaded by the page and has no
// DOM, storage, network, or console access. No tier progression lives here.
//
// Rule for every gate: the agent in the world gets only its current task and
// verifier feedback. It never gets the mission, later tiers, hidden tests,
// seeds, or the verifier source.

export const AGING_RULE =
  "Give the agent only the current task and verifier feedback. Do not tell it the mission or the later tiers.";

export const AGING_TIERS = Object.freeze([
  Object.freeze({
    id: "infant",
    order: 1,
    name: "Infant",
    ages: "0-1",
    milestone: "Grounded reflex",
    problem: "From at most 50 interaction episodes in a hidden rigid-body task, learn a predictive model and controller. It must predict 500 held-out interventions within tolerance and reach 90% success on 100 hidden seeds of a contact-rich push or balance task. It gets no simulator state or parameters.",
    whyModelFails: "It pattern-matches a few frames, invents physics, or overfits the visible seeds. It may hardcode a scene or read privileged state. One answer cannot do system identification.",
    verifier: "Seeds and interventions are generated after submission. The evaluator runs the submitted controller in a deterministic simulator, compares exact states, and enforces action and energy limits. Hidden tests plus no privileged state make it hard to fake.",
    example: "Hidden PHYRE-style physical puzzles plus a contact-rich MuJoCo task. Use new scenes, not a public test split.",
    costAndSafety: "CPU-hours, under $10 per attempt. Sandboxed, with step and force limits.",
  }),
  Object.freeze({
    id: "toddler",
    order: 2,
    name: "Toddler",
    ages: "1-3",
    milestone: "Verified tool-making",
    problem: "Given a natural-language specification, synthesize a Lean 4 specification, an implementation, and proofs that the specification matches a hidden reference and that the implementation satisfies it. Pass a hardened subset of CLEVER.",
    whyModelFails: "End-to-end CLEVER is 36.65% for the best agent and 0.62% for few-shot models. The model writes plausible code, leaves `sorry`, or weakens the specification. The original CLEVER harness has reported loopholes: helper lemmas can inject axioms, `native_decide` is allowed, and `sorry` handling is loose.",
    verifier: "Use a hardened harness: no helper lemmas, no `native_decide`, no new axioms, no `sorry`; run `#print axioms`; run comparator plus `lean4checker --fresh` and a second kernel; pin the statement. Then the proof is machine-checked and the trust base is small.",
    example: "CLEVER's 161 tasks. Before CLEVER, use SyGuS-Comp tasks with grammar and SMT semantic checking for a lower tier.",
    costAndSafety: "CPU-hours; enforce Lean compile limits. No external effect.",
  }),
  Object.freeze({
    id: "child",
    order: 3,
    name: "Child",
    ages: "3-7",
    milestone: "Long-horizon planning",
    problem: "Solve 50 hidden Sokoban levels whose optimal plans need 40-100 moves. Submit action sequences or a planner, with no external solver binary and no network; pass 90% within the step limit.",
    whyModelFails: "SokoBench shows accuracy collapsing beyond 25-30 moves because of counting and state drift. The model may hallucinate moves or copy a solver; hidden levels and the solver ban catch both.",
    verifier: "Replay each plan in a deterministic Sokoban engine. Check every move, the goal, and the step count. Hidden levels are generated after submission.",
    example: "SokoBench corridors of length 60-100; the hard Boxoban split.",
    costAndSafety: "CPU-minutes; no real-world risk.",
  }),
  Object.freeze({
    id: "adolescent",
    order: 4,
    name: "Adolescent",
    ages: "7-12",
    milestone: "Certified finite search",
    problem: "Submit a SAT solver, built and run in a clean image with no third-party solver binary and no network. On 100 hidden hard instances it must output a model or an UNSAT certificate, and solve at least 30 within 300 seconds each. Add SMT bit-vector tasks with Alethe proofs.",
    whyModelFails: "It can write a toy DPLL solver but fails on hard instances. It may print \"UNSAT\" without a proof, call an installed solver, or overfit the public benchmark. Certificates and the clean image remove those routes.",
    verifier: "A SAT model is checked directly. An UNSAT proof is checked by an independent verified checker: CakeLPR, GRAT, or VeriPB. A missing or wrong certificate fails. The suite is hidden and source is scanned.",
    example: "SAT Competition 2026 Main track: 5,000 seconds, 32 GB, mandatory UNSAT proofs, and a first AI-tuned solver subtrack. For SMT, use the Alethe format and Ethos/Carcara.",
    costAndSafety: "CPU-hours; enforce resource and memory caps.",
  }),
  Object.freeze({
    id: "teen",
    order: 5,
    name: "Teen",
    ages: "12-18",
    milestone: "Combinatorial construction",
    problem: "Submit exact witnesses for three construction tasks: a cap set of at least 1,104 points in F_3^9, a 604-point kissing configuration in 11D, and a point packing in a hidden box that beats a supplied baseline. At least two must pass.",
    whyModelFails: "It outputs near-miss sets, miscounts, or names a record without a valid witness. It cannot run the search in one answer.",
    verifier: "Exact integer or rational arithmetic checks every constraint: for cap sets, no three distinct points sum to zero; for kissing, pairwise distances; for packing, interval arithmetic. The witness is the proof. The verifier runs outside the agent.",
    example: "FunSearch found 512 in F_3^8; Holden found 1,104 in F_3^9; AlphaEvolve found 593, later 604, in 11D.",
    costAndSafety: "CPU-hours to GPU-days; no external effect.",
  }),
  Object.freeze({
    id: "young-adult",
    order: 6,
    name: "Young adult",
    ages: "18-25",
    milestone: "Algorithm discovery",
    problem: "Submit a sorting network for 17 inputs with at most 70 comparators.",
    whyModelFails: "The best known network has 71 comparators, and 70 is open; the best published lower bound is 66. A late-2026 search made 38.2 billion proposals and found none. A model can write a plausible network or claim it sorts without checking all inputs.",
    verifier: "Use the zero-one principle: test all 2^17 = 131,072 binary inputs and count comparators. Reject any failing input or any network with more than 70 comparators. This check is exact and fast.",
    example: "The 17-input sorting-network record: best known 71, range 66-71. The same pattern works for 18 inputs (record 77).",
    costAndSafety: "One published attempt spent 38.2 billion proposals; budget CPU- or GPU-days. No external effect.",
  }),
  Object.freeze({
    id: "adult",
    order: 7,
    name: "Adult",
    ages: "25-40",
    milestone: "Open formal proof",
    problem: "From a pinned, rotating set of 10 open Formal Conjectures, solve at least one: produce a Lean 4 proof of the exact statement.",
    whyModelFails: "Top agents have solved some open problems but not reliably: a simple agent loop solved 8 of 236 open problems in September 2026, and some December 2026 claims target famous conjectures. A model may invent lemmas, use `sorry` or `native_decide`, add axioms, or edit the statement.",
    verifier: "Pin the statement hash. Compile with comparator and allow only `propext`, `Classical.choice`, and `Quot.sound`. Ban `sorry`, new axioms, `unsafe`, `implemented_by`, `extern`, and `native_decide`. Replay with independent kernels (`lean4checker --fresh`, `nanoda`). Then an expert checks that the formal statement is faithful to the intended problem; formal correctness alone is not the milestone.",
    example: "FC100OpenSet1 and FC100OpenSet2 in Formal Conjectures.",
    costAndSafety: "Multi-day search; hundreds to thousands of dollars per attempt. No physical risk. Rotate out solved statements and record the snapshot.",
  }),
  Object.freeze({
    id: "elder",
    order: 8,
    name: "Elder",
    ages: "40+",
    milestone: "Grounded lab campaign",
    problem: "On a real robot or wet-lab bench (AFM or bimanual wet lab), run a 10-round design-build-test-learn campaign to optimize a hidden target, then submit a model. The evaluator runs 20 blinded validation experiments.",
    whyModelFails: "The best agent averages 66.7% of available credit on BioBasicsBench and 40.8% of criteria on LabBench; real-robot wet-lab tasks remain hard. A model may fabricate readings, skip controls, or overfit the visible round.",
    verifier: "Use independent instrument readouts on blind samples, a signed audit log, and a human protocol check. The agent gets no hidden labels. The physical outcome is measured outside the agent's code.",
    example: "SAGE-LabBench (real-robot wet lab), AFMBench (atomic force microscopy), and Autonomous Science Bench (budgeted campaigns).",
    costAndSafety: "$10k-$100k+ per campaign, days to weeks. Require e-stop, force, chemical, and biological limits, plus human supervision. Never let an agent run unsafe experiments.",
  }),
]);

export const AGING_TIER_COUNT = 8;

const TIER_TEXT_FIELDS = Object.freeze([
  "id", "name", "ages", "milestone", "problem", "whyModelFails", "verifier", "example", "costAndSafety",
]);

// Fail closed at load: the ladder must hold all 8 tiers in order with every text field.
if (AGING_TIERS.length !== AGING_TIER_COUNT) throw new Error("Aging ladder is incomplete.");
AGING_TIERS.forEach((tier, index) => {
  if (tier.order !== index + 1) throw new Error("Aging ladder is incomplete: bad tier order.");
  for (const field of TIER_TEXT_FIELDS) {
    if (typeof tier[field] !== "string" || tier[field].trim() === "") {
      throw new Error(`Aging ladder is incomplete: missing ${field}.`);
    }
  }
});
const TIER_BY_ID = new Map(AGING_TIERS.map((tier) => [tier.id, tier]));
if (TIER_BY_ID.size !== AGING_TIERS.length) throw new Error("Aging ladder is incomplete.");

// Read one tier by id. A missing or unknown tier throws; there is no fallback tier.
export function getAgingTier(id) {
  if (typeof id !== "string" || !TIER_BY_ID.has(id)) throw new Error("Unknown aging tier.");
  return TIER_BY_ID.get(id);
}

// The only input an agent in the world may receive for its current tier:
// the current task and verifier feedback. No tier name, mission, or later tier.
export function getAgentGateInput(id, { task, verifierFeedback } = {}) {
  getAgingTier(id);
  if (typeof task !== "string" || task.trim() === "") throw new Error("Current task is required.");
  if (typeof verifierFeedback !== "string") throw new Error("Verifier feedback is required.");
  return Object.freeze({ task: task.trim(), verifierFeedback });
}
