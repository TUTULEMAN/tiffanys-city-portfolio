/* Tiffany's City: Tier 0/1 CPU Agent Worker (Hetzner / Fly.io ~$6/mo)
 * Runs deterministic city ticks on CPU without idle GPU burn.
 * Honors ADMIN_KILL_SWITCH and HARD_MONTHLY_BUDGET_USD before any Tier 2 escalation.
 */

import { sanitizeInWorldLine, containsMetaLeak, IN_WORLD_POLICY_NOTE } from "../../js/roles.js";

const TICK_MS = Math.max(1000, Number(process.env.TICK_INTERVAL_MS || 2000));
const HARD_MONTHLY_BUDGET_USD = Math.max(0, Number(process.env.HARD_MONTHLY_BUDGET_USD || 5));
const MAX_DAILY_TIER2_USD = HARD_MONTHLY_BUDGET_USD / 30;
const KILL_SWITCH = String(process.env.ADMIN_KILL_SWITCH || "false") === "true";

let running = true;
let tickCount = 0;

export function canEscalateTier2(dailySpendUsd, limitUsd = MAX_DAILY_TIER2_USD) {
  return Number(dailySpendUsd || 0) < Number(limitUsd || 0);
}

export function guardWorkerSpeech(text, fallback) {
  return {
    text: sanitizeInWorldLine(text, fallback),
    blockedLeak: containsMetaLeak(text),
    policy: IN_WORLD_POLICY_NOTE,
  };
}

export async function runTick() {
  if (KILL_SWITCH) {
    return { ok: true, skipped: "kill_switch_active", tickCount };
  }
  tickCount += 1;
  const serverNowMs = Date.now();
  // Wire Redis lease sweep & Postgres snapshot sync here once credentials are configured.
  return {
    ok: true,
    tickCount,
    serverNowMs,
    tier: "tier0_cpu",
    dailyTier2CapUsd: Number(MAX_DAILY_TIER2_USD.toFixed(4)),
  };
}

function handleStop(signal) {
  running = false;
  process.stdout.write(JSON.stringify({ event: "worker_stopping", signal, tickCount }) + "\n");
}

async function main() {
  process.on("SIGTERM", () => handleStop("SIGTERM"));
  process.on("SIGINT", () => handleStop("SIGINT"));
  process.stdout.write(JSON.stringify({
    event: "worker_started",
    tickMs: TICK_MS,
    killSwitch: KILL_SWITCH,
    hardMonthlyBudgetUsd: HARD_MONTHLY_BUDGET_USD,
  }) + "\n");

  while (running) {
    const result = await runTick();
    if (result.tickCount === 1 || result.tickCount % 30 === 0 || result.skipped) {
      process.stdout.write(JSON.stringify(result) + "\n");
    }
    await new Promise((r) => setTimeout(r, TICK_MS));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
