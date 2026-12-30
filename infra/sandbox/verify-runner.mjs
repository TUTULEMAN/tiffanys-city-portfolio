/* Tiffany's City: Courthouse Verifier Sandbox Runner Contract
 * Executes verification checks under strict timeout and hashes every proof bundle with SHA-256.
 * In production, run this inside an ephemeral rootless gVisor or Firecracker microVM
 * with read-only rootfs, no outbound network, and 256-512 MB RAM cap.
 */
import crypto from "node:crypto";

export async function runVerification({ submissionId, payload, checkFn, timeoutMs = 60000 }) {
  const startedAtMs = Date.now();
  const safeTimeout = Math.min(Math.max(100, Number(timeoutMs) || 60000), 60000);

  if (typeof checkFn !== "function") {
    return buildBundle(submissionId, payload, false, "missing_check_function", startedAtMs);
  }

  let timer;
  try {
    const result = await Promise.race([
      Promise.resolve().then(() => checkFn(payload)),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("verification_timeout")), safeTimeout);
      }),
    ]);
    const passed = Boolean(result && result.passed);
    const reason = result && result.reason ? String(result.reason) : (passed ? "verified" : "failed");
    return buildBundle(submissionId, payload, passed, reason, startedAtMs);
  } catch (err) {
    return buildBundle(submissionId, payload, false, err && err.message ? err.message : "verification_error", startedAtMs);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildBundle(submissionId, payload, passed, reason, startedAtMs) {
  const finishedAtMs = Date.now();
  const canonical = JSON.stringify({
    submissionId: submissionId || "unknown",
    passed,
    reason,
    durationMs: finishedAtMs - startedAtMs,
    payload: payload || {},
  });
  const proofSha256 = crypto.createHash("sha256").update(canonical).digest("hex");
  return {
    submissionId: submissionId || "unknown",
    tier: "checker",
    accepted: passed,
    reason,
    durationMs: finishedAtMs - startedAtMs,
    proofSha256,
    finishedAtMs,
  };
}
