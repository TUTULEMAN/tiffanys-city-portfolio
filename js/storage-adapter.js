/* Tiffany's City: Async Storage Adapter (Phase 0 localStorage <-> Phase 1+ Remote API)
 * Keeps UI modules and pure scoring logic decoupled from persistence.
 * Default stays offline localStorage ($0/mo) until a live API baseUrl is configured.
 */

const DEFAULT_KEYS = Object.freeze({
  residents: "tiffanys-city.residents.v1",
  feed: "tiffanys-city.feed.v1",
  market: "tiffanys-city.market.v1",
  artifacts: "tiffanys-city.artifacts.v1",
});

function readJson(storage, key, fallback) {
  try {
    const raw = storage && storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  try {
    if (storage) storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function createLocalStorageAdapter(storage) {
  const store = storage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);

  return {
    mode: "local",

    async listResidents(districtFilter) {
      const list = readJson(store, DEFAULT_KEYS.residents, []);
      if (!districtFilter) return list;
      return list.filter((r) => r.district === districtFilter);
    },

    async getResident(id) {
      const list = readJson(store, DEFAULT_KEYS.residents, []);
      return list.find((r) => r.id === id) || null;
    },

    async saveResident(resident) {
      if (!resident || !resident.id) throw new Error("resident.id is required");
      const list = readJson(store, DEFAULT_KEYS.residents, []);
      const idx = list.findIndex((r) => r.id === resident.id);
      const next = { ...resident, updatedAtMs: Date.now() };
      if (idx >= 0) list[idx] = next;
      else list.push(next);
      writeJson(store, DEFAULT_KEYS.residents, list);
      return next;
    },

    async heartbeat(residentId, payload) {
      const serverNowMs = Date.now();
      const list = readJson(store, DEFAULT_KEYS.residents, []);
      const idx = list.findIndex((r) => r.id === residentId);
      if (idx >= 0) {
        list[idx] = { ...list[idx], lastSeenMs: serverNowMs, status: payload && payload.status ? payload.status : "awake" };
        writeJson(store, DEFAULT_KEYS.residents, list);
      }
      return { ok: true, serverNowMs };
    },

    async listFeed(limit = 30, cursor = 0) {
      const feed = readJson(store, DEFAULT_KEYS.feed, []);
      const start = Math.max(0, Number(cursor) || 0);
      const items = feed.slice(start, start + limit);
      const nextCursor = start + limit < feed.length ? start + limit : null;
      return { items, nextCursor };
    },

    async appendEvent(event) {
      const feed = readJson(store, DEFAULT_KEYS.feed, []);
      const record = {
        id: event && event.id ? event.id : `evt_${Date.now()}`,
        tier: event && event.tier ? event.tier : "self",
        accepted: event && event.tier && event.tier !== "self" ? Boolean(event.accepted) : false,
        points: event && event.tier && event.tier !== "self" ? Number(event.points || 0) : 0,
        createdAtMs: Date.now(),
        payload: event || {},
      };
      feed.unshift(record);
      writeJson(store, DEFAULT_KEYS.feed, feed.slice(0, 500));
      return { id: record.id, tier: record.tier, accepted: record.accepted, points: record.points };
    },

    async loadCitySnapshot(cityId = "tiffanys-city") {
      const market = readJson(store, DEFAULT_KEYS.market, null);
      return { cityId, market, loadedAtMs: Date.now() };
    },

    async saveMarketSnapshot(snapshot) {
      const savedAtMs = Date.now();
      writeJson(store, DEFAULT_KEYS.market, { ...snapshot, savedAtMs });
      return { ok: true, savedAtMs };
    },

    async putArtifact(meta, blob) {
      const artifacts = readJson(store, DEFAULT_KEYS.artifacts, {});
      const artifactId = `art_${Date.now()}`;
      artifacts[artifactId] = { artifactId, meta: meta || {}, size: blob ? Number(blob.size || 0) : 0, sha256: null, url: null };
      writeJson(store, DEFAULT_KEYS.artifacts, artifacts);
      return artifacts[artifactId];
    },

    async getArtifact(artifactId) {
      const artifacts = readJson(store, DEFAULT_KEYS.artifacts, {});
      return artifacts[artifactId] || null;
    },
  };
}

export function createRemoteApiAdapter(options = {}) {
  const baseUrl = String(options.baseUrl || "").replace(/\/+$/, "");
  const getToken = typeof options.getToken === "function" ? options.getToken : async () => null;
  const fetchFn = options.fetchFn || (typeof globalThis !== "undefined" ? globalThis.fetch : null);

  if (!baseUrl) throw new Error("createRemoteApiAdapter requires baseUrl");
  if (!fetchFn) throw new Error("fetch is not available in this environment");

  async function request(path, init = {}) {
    const token = await getToken();
    const headers = {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetchFn(`${baseUrl}${path}`, { ...init, headers });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`API ${res.status} ${path}: ${errText || res.statusText}`);
    }
    return res.json();
  }

  return {
    mode: "remote",

    async listResidents(districtFilter) {
      const qs = districtFilter ? `?district=${encodeURIComponent(districtFilter)}` : "";
      return request(`/api/residents${qs}`);
    },

    async getResident(id) {
      return request(`/api/residents/${encodeURIComponent(id)}`);
    },

    async saveResident(resident) {
      return request("/api/residents", { method: "POST", body: JSON.stringify(resident) });
    },

    async heartbeat(residentId, payload) {
      return request("/api/heartbeat", {
        method: "POST",
        body: JSON.stringify({ residentId, ...(payload || {}) }),
      });
    },

    async listFeed(limit = 30, cursor = "") {
      const qs = `?limit=${encodeURIComponent(limit)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      return request(`/api/feed${qs}`);
    },

    async appendEvent(event) {
      return request("/api/events", { method: "POST", body: JSON.stringify(event) });
    },

    async loadCitySnapshot(cityId = "tiffanys-city") {
      return request(`/api/city?cityId=${encodeURIComponent(cityId)}`);
    },

    async saveMarketSnapshot(snapshot) {
      return request("/api/market-snapshot", { method: "POST", body: JSON.stringify(snapshot) });
    },

    async putArtifact(meta, blob) {
      return request("/api/artifacts", {
        method: "POST",
        body: JSON.stringify({ meta: meta || {}, size: blob ? Number(blob.size || 0) : 0 }),
      });
    },

    async getArtifact(artifactId) {
      return request(`/api/artifacts/${encodeURIComponent(artifactId)}`);
    },
  };
}

export function createStorageAdapter(options = {}) {
  if (options.mode === "remote" && options.baseUrl) {
    return createRemoteApiAdapter(options);
  }
  return createLocalStorageAdapter(options.storage);
}
