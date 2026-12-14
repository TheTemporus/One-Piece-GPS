import { POI_CACHE_KEY, POI_MATCH_METERS } from "./state.js";

const osmCandidatesCache = new Map();
const shopStopCache = new Map();
const tavernCache = new Map();

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const POI_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function isValidLatLon(lat, lon) {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function toRad(deg) {
  return deg * DEG_TO_RAD;
}

async function fetchWithTimeout(url, timeoutMs = 5500) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, controller ? { signal: controller.signal } : undefined);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function distanceMeters(lat1, lon1, lat2, lon2) {
  if (!isValidLatLon(lat1, lon1) || !isValidLatLon(lat2, lon2)) return 999999;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDegrees(lat1, lon1, lat2, lon2) {
  if (!isValidLatLon(lat1, lon1) || !isValidLatLon(lat2, lon2)) return 0;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360;
}

export function randomPointAround(lat, lon, minM, maxM) {
  const safeMin = Math.max(0, Number(minM) || 0);
  const safeMax = Math.max(safeMin, Number(maxM) || safeMin);
  const dist = safeMin + Math.random() * (safeMax - safeMin);
  const angle = Math.random() * 2 * Math.PI;
  const dLat = (dist * Math.cos(angle)) / 111320;
  const cosLat = Math.max(0.1, Math.cos(toRad(lat)));
  const dLon = (dist * Math.sin(angle)) / (111320 * cosLat);
  return { lat: lat + dLat, lon: lon + dLon };
}

export async function fetchOsmCandidates(lat, lon, radius) {
  if (!isValidLatLon(lat, lon)) return [];
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const safeRadius = Math.max(100, Math.min(3000, Number(radius) || 650));
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${safeRadius}`;
  const cached = osmCandidatesCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
    return cached.pts;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["highway"~"crossing|turning_circle|bus_stop"](around:${safeRadius},${lat},${lon});
      way["highway"~"footway|path|pedestrian|residential|tertiary|unclassified"](around:${safeRadius},${lat},${lon});
      node["amenity"~"bench|fountain|parking"](around:${safeRadius},${lat},${lon});
    );
    out center 60;
  `;
  try {
    const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) throw new Error("Overpass no disponible");
    const data = await res.json();
    const pts = [];
    for (const el of data.elements || []) {
      const cLat = el.lat ?? el.center?.lat;
      const cLon = el.lon ?? el.center?.lon;
      if (isValidLatLon(cLat, cLon)) {
        pts.push({ lat: cLat, lon: cLon });
      }
    }
    osmCandidatesCache.set(cacheKey, { pts, at: Date.now() });
    return pts;
  } catch (_) {
    return [];
  }
}

export async function fetchShopStopCandidates(lat, lon, radius = 950) {
  if (!isValidLatLon(lat, lon)) return [];
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const safeRadius = Math.max(150, Math.min(3000, Number(radius) || 950));
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${safeRadius}`;
  const cached = shopStopCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
    return cached.stops;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["shop"~"supermarket|hairdresser"](around:${safeRadius},${lat},${lon});
      way["shop"~"supermarket|hairdresser"](around:${safeRadius},${lat},${lon});
      node["amenity"~"pizza"](around:${safeRadius},${lat},${lon});
      way["amenity"~"pizza"](around:${safeRadius},${lat},${lon});
      node["amenity"="restaurant"]["cuisine"~"pizza",i](around:${safeRadius},${lat},${lon});
      way["amenity"="restaurant"]["cuisine"~"pizza",i](around:${safeRadius},${lat},${lon});
    );
    out center 35;
  `;
  try {
    const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) throw new Error("Overpass shops unavailable");
    const data = await res.json();
    const stops = [];
    for (const el of data.elements || []) {
      const sLat = el.lat ?? el.center?.lat;
      const sLon = el.lon ?? el.center?.lon;
      if (!isValidLatLon(sLat, sLon)) continue;
      const tags = el.tags || {};
      const rawName = tags.name || tags["name:es"] || tags["name:en"] || "";
      let kind = "pizza";
      let emoji = "🍕";
      let labelPrefix = "Pizzería";
      if (tags.shop === "supermarket") {
        kind = "supermarket";
        emoji = "🛒";
        labelPrefix = "Supermercado";
      } else if (tags.shop === "hairdresser") {
        kind = "hairdresser";
        emoji = "✂️";
        labelPrefix = "Peluquería";
      }
      const cleanName = rawName ? `${labelPrefix} · ${rawName}` : `${labelPrefix} de barrio`;
      stops.push({
        name: cleanName,
        lat: sLat,
        lon: sLon,
        stopKind: kind,
        emoji
      });
    }
    shopStopCache.set(cacheKey, { stops, at: Date.now() });
    return stops;
  } catch (_) {
    return [];
  }
}

export async function fetchTavernCandidates(lat, lon, radius = 900) {
  if (!isValidLatLon(lat, lon)) return [];
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const safeRadius = Math.max(150, Math.min(3000, Number(radius) || 900));
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${safeRadius}`;
  const cached = tavernCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 12 * 60 * 1000) {
    return cached.taverns;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["amenity"~"pub|bar|biergarten"](around:${safeRadius},${lat},${lon});
      way["amenity"~"pub|bar|biergarten"](around:${safeRadius},${lat},${lon});
    );
    out center 25;
  `;
  try {
    const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) throw new Error("Overpass tavern unavailable");
    const data = await res.json();
    const taverns = [];
    for (const el of data.elements || []) {
      const tLat = el.lat ?? el.center?.lat;
      const tLon = el.lon ?? el.center?.lon;
      if (!isValidLatLon(tLat, tLon)) continue;
      const tags = el.tags || {};
      const rawName = tags.name || tags["name:es"] || tags["name:en"] || "";
      taverns.push({
        name: rawName ? `Taberna · ${rawName}` : "Taberna de la Caleta",
        lat: tLat,
        lon: tLon
      });
    }
    tavernCache.set(cacheKey, { taverns, at: Date.now() });
    return taverns;
  } catch (_) {
    return [];
  }
}

export function loadPoiCache() {
  try {
    const raw = localStorage.getItem(POI_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

export function savePoiCache(zones) {
  try {
    const now = Date.now();
    const safeZones = Array.isArray(zones)
      ? zones
          .filter(z => z && isValidLatLon(z.lat, z.lon) && (now - (z.cachedAt || 0)) < POI_MAX_AGE_MS * 2)
          .slice(0, 25)
          .map(z => ({
            lat: z.lat,
            lon: z.lon,
            cachedAt: Number(z.cachedAt) || now,
            pois: Array.isArray(z?.pois)
              ? z.pois.filter(p => p && isValidLatLon(p.lat, p.lon)).slice(0, 40)
              : []
          }))
      : [];
    localStorage.setItem(POI_CACHE_KEY, JSON.stringify(safeZones));
  } catch (_) {}
}

export async function ensureLandmarksCached(lat, lon) {
  if (!isValidLatLon(lat, lon)) return [];
  const zones = loadPoiCache();
  const now = Date.now();
  const freshZone = zones.find(
    z => isValidLatLon(z.lat, z.lon) &&
         distanceMeters(lat, lon, z.lat, z.lon) < 1500 &&
         (now - (z.cachedAt || 0)) < POI_MAX_AGE_MS
  );
  if (freshZone) return freshZone.pois || [];

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return zones.flatMap(z => z.pois || []);
  }

  const query = `
    [out:json][timeout:8];
    (
      node["tourism"~"attraction|museum|viewpoint|artwork"](around:1200,${lat},${lon});
      way["tourism"~"attraction|museum|viewpoint"](around:1200,${lat},${lon});
      node["historic"~"monument|memorial|castle|ruins|archaeological_site"](around:1200,${lat},${lon});
      way["historic"~"monument|memorial|castle|ruins"](around:1200,${lat},${lon});
    );
    out center 40;
  `;
  try {
    const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) throw new Error("Overpass POI error");
    const data = await res.json();
    const pois = [];
    for (const el of data.elements || []) {
      const pLat = el.lat ?? el.center?.lat;
      const pLon = el.lon ?? el.center?.lon;
      const name = el.tags?.name || el.tags?.["name:es"] || el.tags?.["name:en"] || "Punto destacado";
      if (isValidLatLon(pLat, pLon)) {
        pois.push({ name, lat: pLat, lon: pLon });
      }
    }
    const dedupedZones = zones.filter(
      z => !isValidLatLon(z.lat, z.lon) || distanceMeters(lat, lon, z.lat, z.lon) >= 400
    );
    const entry = { lat, lon, cachedAt: now, pois };
    savePoiCache([entry, ...dedupedZones]);
    return pois;
  } catch (_) {
    return zones.flatMap(z => z.pois || []);
  }
}

export function findNearbyLandmark(lat, lon) {
  if (!isValidLatLon(lat, lon)) return null;
  const zones = loadPoiCache();
  let best = null;
  for (const z of zones) {
    for (const p of z.pois || []) {
      if (!isValidLatLon(p?.lat, p?.lon)) continue;
      const d = distanceMeters(lat, lon, p.lat, p.lon);
      if (d <= POI_MATCH_METERS && (!best || d < best.dist)) {
        best = { name: p.name || "Punto destacado", dist: Math.round(d) };
      }
    }
  }
  return best;
}

export function findNearbyLandmarkWithCustom(lat, lon, customLandmarks = []) {
  if (!isValidLatLon(lat, lon)) return null;
  const osmPoi = findNearbyLandmark(lat, lon);
  let best = osmPoi;
  for (const cp of customLandmarks || []) {
    if (!isValidLatLon(cp?.lat, cp?.lon)) continue;
    const d = distanceMeters(lat, lon, cp.lat, cp.lon);
    if (d <= POI_MATCH_METERS && (!best || d < best.dist)) {
      best = { name: cp.name || "Punto marcado", dist: Math.round(d) };
    }
  }
  return best;
}

export function resolvePlaceLabel(lat, lon, customLandmarks = [], territories = []) {
  if (!isValidLatLon(lat, lon)) {
    return { placeName: "Ubicación sin registrar", coordsText: "Sin coordenadas" };
  }
  const coordsText = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  const landmark = findNearbyLandmarkWithCustom(lat, lon, customLandmarks);
  if (landmark?.name) {
    return { placeName: `${landmark.name} (${landmark.dist} m)`, coordsText };
  }
  const nearTerr = (territories || []).find(
    t => isValidLatLon(t?.lat, t?.lon) && distanceMeters(lat, lon, t.lat, t.lon) <= 180
  );
  if (nearTerr?.name) {
    const labelName = nearTerr.customName?.trim() || nearTerr.name;
    return { placeName: `Cerca de ${labelName}`, coordsText };
  }
  return { placeName: `Coordenadas ${coordsText}`, coordsText };
}