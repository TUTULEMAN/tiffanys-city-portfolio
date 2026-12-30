/* Tiffany's City: Cloudflare Workers API Gateway (Phase 1+ Scaffold)
 * Routes REST requests between the Three.js frontend, BYO devices, Redis (90s leases),
 * Postgres + pgvector, R2 object storage, and the n8n / Courthouse pipelines.
 *
 * Fail-closed rules:
 * - Untrusted self-reports (tier: "self") always score 0 points.
 * - Server assigns serverNowMs on all heartbeats.
 * - ADMIN_KILL_SWITCH pauses mutating agent ticks cleanly.
 */

function parseAllowedOrigins(env) {
  return String(env.CORS_ALLOWED_ORIGINS || "https://tutuleman.github.io")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = parseAllowedOrigins(env);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] || "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(request, env),
    },
  });
}

async function redisCommand(env, cmdArray) {
  if (!env.REDIS_URL || !env.REDIS_TOKEN) return null;
  const res = await fetch(env.REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmdArray),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  }

  // Health probe
  if (url.pathname === "/health" && method === "GET") {
    return json({
      ok: true,
      service: "tiffanys-city-api",
      killSwitch: String(env.ADMIN_KILL_SWITCH || "false") === "true",
      hasRedis: Boolean(env.REDIS_URL && env.REDIS_TOKEN),
      hasR2: Boolean(env.ARTIFACTS_BUCKET),
      hasDb: Boolean(env.DATABASE_URL),
      serverNowMs: Date.now(),
    }, 200, request, env);
  }

  const killActive = String(env.ADMIN_KILL_SWITCH || "false") === "true";

  // 90-second presence lease heartbeat (matches presenceLabel in js/registry.js)
  if (url.pathname === "/api/heartbeat" && method === "POST") {
    if (killActive) {
      return json({ ok: false, error: "paused_by_kill_switch" }, 503, request, env);
    }
    const body = await request.json().catch(() => ({}));
    if (!body.residentId) {
      return json({ ok: false, error: "residentId_required" }, 400, request, env);
    }
    const serverNowMs = Date.now();
    const ttl = Math.max(30, Number(env.LEASE_TTL_SECONDS || 90));
    await redisCommand(env, ["SETEX", `lease:${body.residentId}`, ttl, String(serverNowMs)]);
    return json({ ok: true, residentId: body.residentId, serverNowMs, ttlSeconds: ttl }, 200, request, env);
  }

  // Append-only verified events (fail-closed: self-reports score 0)
  if (url.pathname === "/api/events" && method === "POST") {
    if (killActive) {
      return json({ ok: false, error: "paused_by_kill_switch" }, 503, request, env);
    }
    const body = await request.json().catch(() => ({}));
    const tier = ["self", "checker", "system"].includes(body.tier) ? body.tier : "self";
    const accepted = tier === "self" ? false : Boolean(body.accepted);
    const points = tier === "self" ? 0 : Math.max(0, Number(body.points || 0));
    const eventRecord = {
      id: `evt_${crypto.randomUUID()}`,
      tier,
      accepted,
      points,
      createdAtMs: Date.now(),
      note: tier === "self" ? "unverified_self_report_scores_zero" : "recorded",
    };
    return json(eventRecord, 201, request, env);
  }

  // Residents stub (swap to Postgres query once DATABASE_URL is provisioned)
  if (url.pathname === "/api/residents" && method === "GET") {
    return json({ items: [], source: env.DATABASE_URL ? "db_ready" : "unconfigured" }, 200, request, env);
  }

  if (url.pathname === "/api/residents" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (!body.id || !body.displayName) {
      return json({ ok: false, error: "id_and_displayName_required" }, 400, request, env);
    }
    return json({ ok: true, resident: { ...body, updatedAtMs: Date.now() } }, 201, request, env);
  }

  // Feed read
  if (url.pathname === "/api/feed" && method === "GET") {
    return json({ items: [], nextCursor: null }, 200, request, env);
  }

  // City & market snapshots
  if (url.pathname === "/api/city" && method === "GET") {
    return json({ cityId: url.searchParams.get("cityId") || "tiffanys-city", serverNowMs: Date.now() }, 200, request, env);
  }

  if (url.pathname === "/api/market-snapshot" && method === "POST") {
    return json({ ok: true, savedAtMs: Date.now() }, 200, request, env);
  }

  // R2 Artifact metadata upload
  if (url.pathname === "/api/artifacts" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const artifactId = `art_${crypto.randomUUID()}`;
    return json({
      artifactId,
      r2Key: `artifacts/${artifactId}`,
      size: Number(body.size || 0),
      storedInR2: Boolean(env.ARTIFACTS_BUCKET),
    }, 201, request, env);
  }

  return json({ ok: false, error: "not_found" }, 404, request, env);
}

export default {
  fetch: handleRequest,
};
