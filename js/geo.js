import { POI_CACHE_KEY, POI_MATCH_METERS } from "./state.js";

const osmCandidatesCache = new Map();
const shopStopCache = new Map();
const tavernCache = new Map();

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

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
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360;
}

export function randomPointAround(lat, lon, minM, maxM) {
  const dist = minM + Math.random() * (maxM - minM);
  const angle = Math.random() * 2 * Math.PI;
  const dLat = (dist * Math.cos(angle)) / 111320;
  const dLon = (dist * Math.sin(angle)) / (111320 * Math.cos(toRad(lat)));
  return { lat: lat + dLat, lon: lon + dLon };
}

export async function fetchOsmCandidates(lat, lon, radius) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${radius}`;
  const cached = osmCandidatesCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
    return cached.pts;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["highway"~"crossing|turning_circle|bus_stop"](around:${radius},${lat},${lon});
      way["highway"~"footway|path|pedestrian|residential|tertiary|unclassified"](around:${radius},${lat},${lon});
      node["amenity"~"bench|fountain|parking"](around:${radius},${lat},${lon});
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
      if (typeof cLat === "number" && typeof cLon === "number") {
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
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${radius}`;
  const cached = shopStopCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
    return cached.stops;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["shop"~"supermarket|hairdresser"](around:${radius},${lat},${lon});
      way["shop"~"supermarket|hairdresser"](around:${radius},${lat},${lon});
      node["amenity"~"pizza"](around:${radius},${lat},${lon});
      way["amenity"~"pizza"](around:${radius},${lat},${lon});
      node["amenity"="restaurant"]["cuisine"~"pizza",i](around:${radius},${lat},${lon});
      way["amenity"="restaurant"]["cuisine"~"pizza",i](around:${radius},${lat},${lon});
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
      if (typeof sLat !== "number" || typeof sLon !== "number") continue;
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
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return [];
  }
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${radius}`;
  const cached = tavernCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 12 * 60 * 1000) {
    return cached.taverns;
  }

  const query = `
    [out:json][timeout:8];
    (
      node["amenity"~"pub|bar|biergarten"](around:${radius},${lat},${lon});
      way["amenity"~"pub|bar|biergarten"](around:${radius},${lat},${lon});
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
      if (typeof tLat !== "number" || typeof tLon !== "number") continue;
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
    const safeZones = Array.isArray(zones)
      ? zones.slice(0, 25).map(z => ({
          ...z,
          pois: Array.isArray(z?.pois) ? z.pois.slice(0, 40) : []
        }))
      : [];
    localStorage.setItem(POI_CACHE_KEY, JSON.stringify(safeZones));
  } catch (_) {}
}

export async function ensureLandmarksCached(lat, lon) {
  const zones = loadPoiCache();
  const now = Date.now();
  const freshZone = zones.find(
    z => typeof z.lat === "number" &&
         typeof z.lon === "number" &&
         distanceMeters(lat, lon, z.lat, z.lon) < 1500 &&
         (now - (z.cachedAt || 0)) < 7 * 24 * 60 * 60 * 1000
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
      if (typeof pLat === "number" && typeof pLon === "number") {
        pois.push({ name, lat: pLat, lon: pLon });
      }
    }
    const entry = { lat, lon, cachedAt: Date.now(), pois };
    savePoiCache([entry, ...zones]);
    return pois;
  } catch (_) {
    return zones.flatMap(z => z.pois || []);
  }
}

export function findNearbyLandmark(lat, lon) {
  const zones = loadPoiCache();
  let best = null;
  for (const z of zones) {
    for (const p of z.pois || []) {
      const d = distanceMeters(lat, lon, p.lat, p.lon);
      if (d <= POI_MATCH_METERS && (!best || d < best.dist)) {
        best = { name: p.name, dist: Math.round(d) };
      }
    }
  }
  return best;
}

export function findNearbyLandmarkWithCustom(lat, lon, customLandmarks = []) {
  const osmPoi = findNearbyLandmark(lat, lon);
  let best = osmPoi;
  for (const cp of customLandmarks || []) {
    if (typeof cp.lat !== "number" || typeof cp.lon !== "number") continue;
    const d = distanceMeters(lat, lon, cp.lat, cp.lon);
    if (d <= POI_MATCH_METERS && (!best || d < best.dist)) {
      best = { name: cp.name || "Punto marcado", dist: Math.round(d) };
    }
  }
  return best;
}

export function resolvePlaceLabel(lat, lon, customLandmarks = [], territories = []) {
  if (typeof lat !== "number" || typeof lon !== "number") {
    return { placeName: "Ubicación sin registrar", coordsText: "Sin coordenadas" };
  }
  const coordsText = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  const landmark = findNearbyLandmarkWithCustom(lat, lon, customLandmarks);
  if (landmark?.name) {
    return { placeName: `${landmark.name} (${landmark.dist} m)`, coordsText };
  }
  const nearTerr = (territories || []).find(t => typeof t.lat === "number" && typeof t.lon === "number" && distanceMeters(lat, lon, t.lat, t.lon) <= 180);
  if (nearTerr?.name) {
    const labelName = nearTerr.customName?.trim() || nearTerr.name;
    return { placeName: `Cerca de ${labelName}`, coordsText };
  }
  return { placeName: `Coordenadas ${coordsText}`, coordsText };
}