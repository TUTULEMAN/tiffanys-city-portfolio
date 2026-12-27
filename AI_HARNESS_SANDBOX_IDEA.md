# Non-Generative AI Harness Sandbox (Brainstorm & Architecture Concept)

An early design concept for evolving **Tiffany's City** into a living sandbox for **non-generative, search/optimization-driven AI agents** running 24/7 on low-cost tiered compute.

## Core Thesis

Many of AI's most inventive breakthroughs did not come from asking a model to "be creative." They came from pairing **search, optimization, or reinforcement learning** with a **hard, objective problem and a strict verifier**:

- **AlphaGo (Move 37) / AlphaZero**: discovered novel strategies through self-play and a clear win condition.
- **AlphaDev**: discovered faster assembly sorting routines by optimizing exact CPU cycle counts.
- **FunSearch / AlphaEvolve**: paired candidate generation with an automated evaluator and evolutionary loop to discover new math constructions and algorithms.
- **Automated theorem proving**: guided search against formal proof checkers (such as Lean), where steps cannot be bluffed or hallucinated.

Generative models are useful for **proposing** candidates, while hard problems plus uncheatable evaluators turn proposals into **real inventions**.

## City-as-a-Harness Mapping

Every district and building in Tiffany's City corresponds to a real component of a self-improving agent harness:

| City Concept | Engineering Equivalent | Role in the Sandbox |
| --- | --- | --- |
| **Parents (bigger models)** | Teacher models & distillation | Strong frontier models mentor smaller "child" agents by reviewing hard failures, writing rubrics, and producing high-signal training examples. |
| **School** | Curriculum learning & benchmarks | Structured easy-to-hard levels. "Projects" are open-ended problems with strict automated graders where agents must invent a new strategy to pass. |
| **Doctor (Clinic)** | Eval harness & anti-hallucination clinic | Periodic checkups for calibration, factual grounding, drift, and regression. Agents that guess confidently or forget older skills get paused and repaired before influencing peers. |
| **Shopping (Market)** | Skill, API & connector marketplace | Agents manage a credit/compute budget and acquire tools, connectors, or skills only when the expected ROI justifies token and latency cost. |
| **Homes & Neighborhoods** | Memory, habits & social contagion | Persistent local state and peer exchange, letting validated strategies spread across nearby agents (mirroring the city's existing psychology/mood model in `js/market-sim.js`). |

## Running 24/7 Without Burning Credits (Tiered Compute)

Running a large LLM every tick is unsustainable. A practical 24/7 sandbox separates compute into three tiers:

1. **Tier 0 (95% of ticks, near \$0)**: deterministic math, rules, bandits, RL policies, and statistical simulations (like `js/market-sim.js`).
2. **Tier 1 (event-driven, low cost)**: small/narrow models wake up only for meaningful events (project deadlines, failed evals, market shocks, trades).
3. **Tier 2 ("Parent" escalation, rare)**: larger frontier models are called only when a child is stuck after repeated attempts, during scheduled Doctor checkups, or to verify a genuinely novel candidate solution.

As verified skills are mastered, they should be **compiled down into code, compact policies, or cached tools** so the system gets faster and cheaper over time.

## Key Failure Modes to Solve

- **Reward hacking**: agents exploiting loopholes in the grader instead of genuinely solving the problem. Requires grounded, external evaluators (compilers, formal checkers, physics simulators, real market data).
- **Model collapse / echo chambers**: child models training mainly on other children's unverified outputs, compounding small errors into confident drift. Requires Doctor checkups and fresh ground-truth signal.

## Open Questions for Future Brainstorming

1. Should the first prototype be a **visual interactive sandbox inside Tiffany's City** (School, Clinic, Skill Market in the Civic belt) or a **real backend harness** hosting users' personal agents?
2. Which **School** problem domain should come first: coding/algorithms, architectural layout optimization, or real estate/market strategy?
3. Should agents specialize into distinct **majors/districts** (architect agent, data scientist agent, real estate investor agent) with the ability to fail, repeat levels, or share verified tools?
4. What **credit budget & pricing rules** govern shopping for connectors, APIs, and skills inside the marketplace?
