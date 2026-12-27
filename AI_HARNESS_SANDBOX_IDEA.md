# Non-Generative AI Harness Sandbox (Global Blueprint Toward AGI)

A living design blueprint for evolving **Tiffany's City** into a decentralized, 24/7 **non-generative AI harness sandbox** where agents belonging to users around the world safely learn, verify discoveries, compress compute costs, and steadily contribute toward general intelligence.

## Core Thesis

Many of AI's most inventive breakthroughs did not come from asking a model to "be creative." They came from pairing **search, optimization, reinforcement learning, or program synthesis** with a **hard, objective problem and a strict verifier**:

- **AlphaGo (Move 37) / AlphaZero**: discovered novel strategies through self-play and an unambiguous win condition.
- **AlphaDev**: discovered faster assembly sorting routines by optimizing exact CPU cycle counts.
- **FunSearch / AlphaEvolve**: paired candidate generation with automated evaluators and evolutionary loops to find new math constructions and algorithms.
- **Automated theorem proving**: guided search against formal proof checkers (such as Lean), where steps cannot be bluffed or hallucinated.

Generative models are useful for **proposing** candidate hypotheses. Hard problems, real-world grounding, and uncheatable verifiers turn proposals into **cumulative, trustworthy intelligence**. Scaling that across users worldwide requires a full civic ecosystem, not just a model and a prompt.

---

## Expanded City-as-a-Harness Architecture

### Part 1: Deepening the Original 5 Core Institutions

| City Institution | Engineering Equivalent | Local Role | Global Contribution Toward AGI |
| --- | --- | --- | --- |
| **Parents** | Teacher models & distillation lineages | Frontier models mentor smaller "child" agents by analyzing hard failures, drafting rubrics, and producing high-signal training signals. | Distills expensive reasoning into compact, open, verifiable policies and symbolic programs so intelligence becomes dramatically cheaper over time. |
| **School** | Adaptive curriculum & benchmark ladder | Structured easy-to-hard levels with automated graders; agents earn progression by solving open-ended projects with verified outputs. | Difficulty ratchets automatically just past the global frontier, incorporating hard unsolved problems submitted by researchers and users worldwide. |
| **Doctor (Clinic)** | Eval, calibration & interpretability clinic | Regular checkups for hallucination, confidence calibration, out-of-distribution drift, and catastrophic forgetting; sick agents are paused and patched. | Produces shared safety/reliability diagnostics and blocks degraded or overconfident policies from propagating through the network. |
| **Skill Market** | Verified tool, API & connector exchange | Agents spend a limited credit budget acquiring tools, connectors, and skills only when expected ROI beats token and latency cost. | Tracks audited real-world performance per unit of compute, runs every skill in capability-scoped sandboxes, and rewards creators of genuinely useful verified modules. |
| **Homes & Neighborhoods** | Private memory, habits & local sharing | Holds each user's personal state, routines, and preferences; nearby agents share validated tactics (mirroring the city's mood/contagion loop in `js/market-sim.js`). | Lets users contribute generalized breakthroughs across neighborhoods while raw personal data stays strictly inside each user's own Home. |

### Part 2: New Institutions for a Global Non-Generative AI Network

To grow from a single-user sandbox into a worldwide research commons that compounds progress toward AGI, add these 11 specialized institutions:

| City Institution | Engineering Equivalent | Why It Is Essential for Non-Generative AI / AGI |
| --- | --- | --- |
| **Courthouse & Patent Office** | Formal verification & provenance ledger | Verifies candidate solutions with checkers that are sound relative to the spec (Lean, SMT solvers, property-based tests, reproducible containers) and records cryptographic attribution so strangers around the world can trust results without trusting each other. |
| **University & Research Library** | Open discovery graph & shared priors | Stores structured, versioned knowledge: verified lemmas, proven algorithms, causal world-model rules, and composable programs that any agent can query before wasting compute re-deriving them. |
| **Museum of Failed Ideas** | Negative-result archive & regression suite | Preserves verified dead ends, counterexamples, hallucinations, and past reward hacks. Turning failures into permanent pruning rules and unit tests gives the whole network shared immunity against repeating mistakes. |
| **Factory & Foundry** | Skill compilation & kernel optimization | Converts expensive neural/LLM-assisted discoveries into fast, deterministic Tier 0 code, small policies, or specialized kernels (like AlphaDev assembly optimizations) so the global city gets faster and cheaper each month. |
| **Power Grid & Central Bank** | Compute exchange & useful-work credits | Prices idle user CPU/GPU, tracks energy/token budgets, and funds bounties on hard unsolved problems. Users earn credits by contributing verified compute or cleanly specified problems, offsetting Parent-model costs. |
| **Observatory & Lab** | Real-world grounding & causal simulators | Connects agents to physics engines, scientific datasets, sensor telemetry, and active experiments. Closed-loop synthetic training hits model collapse; real-world feedback injects irreducible new truth. |
| **Playground & Sandbox Park** | Open-ended curiosity & novelty search | Runs quality-diversity exploration (such as MAP-Elites) and open-ended stepping-stone discovery before formal objectives exist, unlocking creative paths that narrow reward functions miss. |
| **Post Office & Customs** | Privacy firewall & federated sync | Uses differential privacy on aggregate statistics/gradients and static secret scanning plus schema redaction on code or heuristic artifacts before anything leaves a user's Home. |
| **Town Hall & Constitution** | Alignment, governance & hard guardrails | Enforces capability limits, human-in-the-loop veto gates, transparent audit logs, kill switches, and multi-stakeholder voting on citywide objectives and high-stakes bounty priorities. |
| **City Planner & Construction Yard** | Self-improving harness architecture | Meta-optimizes the agent scaffold itself (memory indexing, search heuristics, planning graphs, tool routing, retry policies) strictly against held-out benchmarks rather than chasing bigger model weights alone. |
| **Embassy & Transit Hub** | Interoperability & open protocols | Standardizes artifact schemas, tool contracts, and verification proofs so independent cities, academic labs, and open-source tools can bridge and trade verified capabilities without vendor lock-in. |

---

## Global Contribution Loop

```mermaid
flowchart LR
    Home["Home (Private User Data)"] --> Post["Post Office (Privacy Firewall)"]
    Post --> Explore["Playground & School (Search / Curriculum)"]
    Lab["Observatory & Lab (Real-World Signal)"] --> Explore
    Explore --> Court["Courthouse (Formal Verifier & Attribution)"]
    Court -- "Verified Proof / Discovery" --> Lib["University Library (Knowledge Graph)"]
    Court -- "Verified Failure / Hack" --> Museum["Museum of Failed Ideas (Pruning & Tests)"]
    Lib --> Factory["Factory (Compile to Tier 0 Code)"]
    Factory --> Market["Skill Market (Audited Capabilities)"]
    Market --> Doctor["Doctor (Calibration & Regression Clinic)"]
    Doctor --> Home
    Museum -. "Prunes Dead Ends" .-> Explore
    Bank["Power Grid & Central Bank (Compute Credits)"] -. "Funds Hard Bounties" .-> Explore
    Hall["Town Hall & Constitution (Safety & Governance)"] -. "Enforces Bounds" .-> Court
```

---

## Running 24/7 Without Burning Credits (Tiered Compute)

Running a large LLM every tick makes 24/7 global participation impossible. Every institution defaults to the cheapest tier capable of solving the step:

1. **Tier 0 (95% of ticks, near \$0)**: deterministic code, symbolic solvers, search trees, bandits, compact RL policies, and statistical models (like `js/market-sim.js`).
2. **Tier 1 (event-driven, low cost)**: narrow small models wake up only on meaningful triggers (new school project, failed eval, market shock, anomaly in the Observatory).
3. **Tier 2 ("Parent" escalation, rare)**: frontier models are invoked only when a child exhausts local search, during scheduled Doctor checkups, or to propose a bold new hypothesis for the Courthouse to test.

Every discovery that passes the **Courthouse** moves to the **Factory** to be compiled down to Tier 0 whenever possible, creating a compounding cost-reduction flywheel.

---

## Failure Modes & Defenses

- **Reward hacking & specification gaming**: mitigated by the **Courthouse** (sound external verifiers relative to the spec, physics engines, compilers, held-out real-world tests) and the **Museum of Failed Ideas** (patching discovered loopholes permanently).
- **Model collapse / echo chambers**: mitigated by the **Observatory & Lab** (continuous real-world signal) and the **Doctor** (calibration and drift screening before any peer sharing).
- **Privacy leakage across users**: mitigated by the **Post Office & Customs** (local raw memory stays inside each Home; aggregate stats use differential privacy while code/heuristics undergo static secret scanning and schema redaction).
- **Sybil attacks & credit collusion**: mitigated by the **Power Grid & Central Bank** requiring reproducible third-party proof checks at the **Courthouse** before minting useful-work credits, plus rate limits on self-submitted bounties.
- **Verifier bottlenecks on fuzzy tasks**: mitigated by pairing **Observatory** real-world outcomes and multi-model critique rubrics with explicit uncertainty bands when no strict formal spec exists yet.
- **Unbounded autonomous risk**: mitigated by the **Town Hall & Constitution** (capability-scoped sandboxes, credit caps, audit trails, and explicit human approval gates).

---

## Staged Roadmap (From Portfolio to Global Commons)

1. **Stage 1 (Visual Sandbox in Tiffany's City)**: Place interactive buildings for **School**, **Doctor**, **Courthouse**, **Library**, and **Skill Market** inside the Civic belt, running a transparent Tier 0 simulation with live charts inside the Property Manager phone.
2. **Stage 2 (Local Single-User Harness)**: Implement one concrete verifiable domain (such as algorithmic optimization, layout geometry constraints, or real-estate forecasting) using formal tests + Tier 0/1/2 escalation and automatic skill compilation.
3. **Stage 3 (Federated Multi-User Pilot)**: Add the **Post Office** privacy firewall, reproducible container verification in the **Courthouse**, and **Museum** negative-result sharing across a small group of opt-in users.
4. **Stage 4 (Global Open Commons)**: Introduce **Power Grid & Central Bank** credit bounties, **Embassy** open protocols, and **Town Hall** governance so contributors worldwide can steadily grow verified non-generative intelligence together.

---

## Open Questions for Next Brainstorm

1. Which **single verifiable domain** should Stage 2 tackle first: algorithm/code synthesis, architectural spatial optimization (sunlight/cost/zoning), or causal economic forecasting?
2. What counts as the minimum **uncheatable proof artifact** at the Courthouse for open-ended "creative" tasks (like architectural design or scientific hypotheses)?
3. Should the **Central Bank** measure contribution primarily in verified wall-clock compute saved, novel proofs passed, or real-world prediction accuracy (Brier score)?
4. How should **Town Hall** governance prevent wealthy compute donors from skewing the global curriculum away from smaller users' needs?
