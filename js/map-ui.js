import {
  GPS_POINTER_STYLES,
  GPS_STARTUP_GRACE_MS,
  getActiveOpenRadius,
  getActivePointerStyle,
  getEquippedTitleObj,
  getLocalDayKey,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
  getWantedTier,
  isEndOfDayPurgeWindow,
  isMagnetActive,
  saveProgress,
  state,
  syncDailyTracker
} from "./state.js";
import {
  bearingDegrees,
  distanceMeters,
  ensureLandmarksCached,
  resolvePlaceLabel
} from "./geo.js";
import {
  closeSheet,
  formatRemainingMs,
  getBuffDetailText,
  getCurrentActiveTab,
  getCurrentWeatherObj,
  openSheet,
  playFeedback,
  registerUiCoreHooks,
  setCurrentActiveTab,
  setGpsWarning,
  showMapPointBuffsSheet,
  showToast,
  syncWeatherVisualEffects,
  updateGpsWarningBanner
} from "./ui-core.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeJsAttr(str) {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/</g, "\\x3c")
    .replace(/>/g, "\\x3e");
}

function hasValidCoords(lat = state.lat, lon = state.lon) {
  return typeof lat === "number" && typeof lon === "number" && !Number.isNaN(lat) && !Number.isNaN(lon);
}

function canUseLivePlayerPosition() {
  return Boolean(state.hasRealGps && hasValidCoords(state.lat, state.lon));
}

function isHostileChestNode(chest) {
  return Boolean(chest && (chest.rarity?.kind === "enemy" || chest.isAmbush || chest.isAdmiral));
}

let baseArrowDeg = 0;
let currentWobbleAmp = 0;
let mapLongPressTimer = null;
let mapLongPressFired = false;
let lastRangeAlertKey = "";
let showMemoryPins = true;
let memoryFilterMode = "all";
let classicRadarFilter = "all";
let wobbleRafId = null;
const markerSlideRafMap = new Map();

var onGetDiceRemainingMs = () => 0;
var onGetFilteredChests = () => (state.chests || []).filter(c => !c.opened);
var onOpenChest = () => {};
var onOpenSupplyPostModal = () => {};
var onOpenTavernModal = () => {};
var onOpenTerritoryModal = () => {};
var onFinalizeEncounter = () => {};
var onGenerateChests = () => {};
var onEnsureSupplyPostsAround = () => {};
var onEnsureTavernNodesAround = () => {};
var onCheckAutoRespawnOnMove = () => {};
var onGetSupplyRemainingMs = () => 0;
var onGetTerritoryDisplayName = t => (t?.customName && t.customName.trim()) ? t.customName.trim() : (t?.name || "Territorio");

export function registerMapUiHooks(hooks = {}) {
  if (typeof hooks.onGetDiceRemainingMs === "function") onGetDiceRemainingMs = hooks.onGetDiceRemainingMs;
  if (typeof hooks.onGetFilteredChests === "function") onGetFilteredChests = hooks.onGetFilteredChests;
  if (typeof hooks.onOpenChest === "function") onOpenChest = hooks.onOpenChest;
  if (typeof hooks.onOpenSupplyPostModal === "function") onOpenSupplyPostModal = hooks.onOpenSupplyPostModal;
  if (typeof hooks.onOpenTavernModal === "function") onOpenTavernModal = hooks.onOpenTavernModal;
  if (typeof hooks.onOpenTerritoryModal === "function") onOpenTerritoryModal = hooks.onOpenTerritoryModal;
  if (typeof hooks.onFinalizeEncounter === "function") onFinalizeEncounter = hooks.onFinalizeEncounter;
  if (typeof hooks.onGenerateChests === "function") onGenerateChests = hooks.onGenerateChests;
  if (typeof hooks.onEnsureSupplyPostsAround === "function") onEnsureSupplyPostsAround = hooks.onEnsureSupplyPostsAround;
  if (typeof hooks.onEnsureTavernNodesAround === "function") onEnsureTavernNodesAround = hooks.onEnsureTavernNodesAround;
  if (typeof hooks.onCheckAutoRespawnOnMove === "function") onCheckAutoRespawnOnMove = hooks.onCheckAutoRespawnOnMove;
  if (typeof hooks.onGetSupplyRemainingMs === "function") onGetSupplyRemainingMs = hooks.onGetSupplyRemainingMs;
  if (typeof hooks.onGetTerritoryDisplayName === "function") onGetTerritoryDisplayName = hooks.onGetTerritoryDisplayName;
}

export function syncDockActiveState() {
  const activeTab = getCurrentActiveTab();
  document.querySelectorAll(".dock-btn").forEach(btn => {
    btn.classList.toggle("active", Boolean(activeTab) && btn.dataset.tab === activeTab);
  });
}

export function getShowMemoryPins() {
  return showMemoryPins;
}

export function setShowMemoryPins(val) {
  showMemoryPins = Boolean(val);
}

export function getMemoryFilterMode() {
  return memoryFilterMode;
}

export function setMemoryFilterMode(mode) {
  memoryFilterMode = mode;
}

export function getTerritoryReachBonus() {
  if (!canUseLivePlayerPosition()) return 0;
  const list = state.territories || [];
  for (const t of list) {
    if (!hasValidCoords(t.lat, t.lon)) continue;
    const rad = getTerritoryRadiusForLevel(t.level || 1);
    if (distanceMeters(state.lat, state.lon, t.lat, t.lon) <= rad) {
      return 22;
    }
  }
  return 0;
}

export function syncMapFloatingButtons(nowTs = Date.now()) {
  const respawnBtn = document.getElementById("respawnBtn");
  const centerBtn = document.getElementById("centerBtn");

  if (centerBtn) {
    centerBtn.classList.remove("is-hidden");
    centerBtn.style.display = "";
    centerBtn.style.visibility = "visible";
    centerBtn.style.opacity = "1";
  }

  if (!respawnBtn) return;
  const remainingMs = typeof onGetDiceRemainingMs === "function" ? onGetDiceRemainingMs(nowTs) : 0;
  const onCooldown = remainingMs > 0;

  const shouldHideDice = onCooldown;
  respawnBtn.classList.toggle("is-hidden", shouldHideDice);
  respawnBtn.classList.toggle("is-cooldown", onCooldown);
  respawnBtn.style.display = shouldHideDice ? "none" : "";
  respawnBtn.style.visibility = shouldHideDice ? "hidden" : "visible";
  respawnBtn.style.opacity = shouldHideDice ? "0" : "1";
  respawnBtn.disabled = onCooldown;
  respawnBtn.setAttribute("aria-disabled", onCooldown ? "true" : "false");
  respawnBtn.title = onCooldown
    ? `Dado en enfriamiento: ${formatRemainingMs(remainingMs)} restantes`
    : "Tirar dado para regenerar encuentros";
}

export function syncDiceVisibility(nowTs = Date.now()) {
  syncMapFloatingButtons(nowTs);
}

export function isPointerUnlocked(styleId) {
  if (styleId === "compass_gold") return true;
  const unlocked = Array.isArray(state.unlockedPointerIds) ? state.unlockedPointerIds : ["compass_gold"];
  return unlocked.includes(styleId);
}

const initialCenter = hasValidCoords(state.lat, state.lon) ? [state.lat, state.lon] : [0, 0];
const initialZoom = hasValidCoords(state.lat, state.lon) ? 16 : 2;

export const map = L.map("map", { zoomControl: false }).setView(initialCenter, initialZoom);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap"
}).addTo(map);

const playerIcon = L.divIcon({
  className: "",
  html: '<div class="player-marker"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});
export const playerMarker = L.marker(initialCenter, {
  icon: playerIcon,
  interactive: false,
  opacity: hasValidCoords(state.lat, state.lon) ? 1 : 0
}).addTo(map);

export function applyPointerVisualStyle() {
  const st = getActivePointerStyle();
  const markerRoot = typeof playerMarker !== "undefined" && playerMarker ? playerMarker.getElement() : null;
  const el = markerRoot?.querySelector(".player-marker");
  if (el) {
    el.style.setProperty("--pointer-color", st.color);
    el.style.setProperty("--pointer-glow", st.glow);
    el.style.setProperty("--pointer-ring", st.ringColor || "#ffffff");
    el.className = `player-marker shape-${escapeHtml(st.shape || "circle")}`;
    el.innerHTML = `<span>${escapeHtml(st.emoji)}</span>`;
  }
  const arrowEl = document.getElementById("compassArrow");
  if (arrowEl) {
    arrowEl.style.color = st.color;
  }
}

export function tryUnlockPointerFromTreasure(chest) {
  if (!chest || isHostileChestNode(chest)) return "";
  if (!Array.isArray(state.unlockedPointerIds)) state.unlockedPointerIds = ["compass_gold"];
  const candidates = GPS_POINTER_STYLES.filter(ps => !ps.starter && !isPointerUnlocked(ps.id));
  if (!candidates.length) return "";

  const rarityId = chest.rarity?.id;
  const rarityBoost = rarityId === "cursed" ? 1.45 : (rarityId === "gold" ? 1.3 : (rarityId === "silver" ? 1.05 : 0.85));
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  for (const cand of shuffled) {
    const chance = Math.min(0.65, (cand.dropChance || 0.15) * rarityBoost);
    if (Math.random() < chance) {
      state.unlockedPointerIds.push(cand.id);
      if (!state.pointerStyleId || state.pointerStyleId === "compass_gold") {
        state.pointerStyleId = cand.id;
        applyPointerVisualStyle();
      }
      return ` · 🎯 ¡Nuevo puntero GPS en tesoro: ${cand.emoji} ${cand.name}!`;
    }
  }
  return "";
}

export const openRadiusCircle = L.circle(initialCenter, {
  radius: hasValidCoords(state.lat, state.lon) ? getActiveOpenRadius() : 0,
  color: "#38bdf8",
  fillColor: "#38bdf8",
  fillOpacity: 0.1,
  weight: 1.5,
  interactive: false
}).addTo(map);

export const accuracyCircle = L.circle(initialCenter, {
  radius: 0,
  color: "#fbbf24",
  fillColor: "#fbbf24",
  fillOpacity: 0.05,
  weight: 1,
  dashArray: "4 4",
  interactive: false
}).addTo(map);

const targetRouteLine = L.polyline([], {
  color: "#fbbf24",
  weight: 3,
  opacity: 0.78,
  dashArray: "7 8",
  interactive: false
}).addTo(map);

const dailyRouteLine = L.polyline([], {
  color: "#38bdf8",
  weight: 3,
  opacity: 0.65,
  interactive: false
}).addTo(map);

const territoryLayerGroup = L.layerGroup().addTo(map);
const memoryLayerGroup = L.layerGroup().addTo(map);
const supplyLayerGroup = L.layerGroup().addTo(map);
const tavernLayerGroup = L.layerGroup().addTo(map);
const chestLayerGroup = L.layerGroup().addTo(map);
const localRadarLayerGroup = L.layerGroup().addTo(map);
const chestMarkerMap = new Map();

function cancelMarkerSlide(markerId) {
  const prevRaf = markerSlideRafMap.get(markerId);
  if (prevRaf !== undefined) {
    cancelAnimationFrame(prevRaf);
    markerSlideRafMap.delete(markerId);
  }
}

function clearAllMarkerSlides() {
  for (const rafId of markerSlideRafMap.values()) {
    cancelAnimationFrame(rafId);
  }
  markerSlideRafMap.clear();
}

function smoothSlideMarker(markerId, marker, targetLat, targetLon, durationMs = 450) {
  cancelMarkerSlide(markerId);
  const currentLatLng = marker.getLatLng();
  const startLat = currentLatLng.lat;
  const startLon = currentLatLng.lng;
  const dLat = targetLat - startLat;
  const dLon = targetLon - startLon;

  if (Math.abs(dLat) < 1e-7 && Math.abs(dLon) < 1e-7) {
    marker.setLatLng([targetLat, targetLon]);
    return;
  }

  const startTime = performance.now();
  const step = now => {
    const elapsed = now - startTime;
    const t = Math.min(1, Math.max(0, elapsed / durationMs));
    const eased = t * (2 - t);
    marker.setLatLng([startLat + dLat * eased, startLon + dLon * eased]);
    if (t < 1) {
      const nextRaf = requestAnimationFrame(step);
      markerSlideRafMap.set(markerId, nextRaf);
    } else {
      markerSlideRafMap.delete(markerId);
    }
  };

  const rafId = requestAnimationFrame(step);
  markerSlideRafMap.set(markerId, rafId);
}

export function collectTreasureFromLocalRadar(chestId) {
  const chest = (state.chests || []).find(c => c.id === chestId && !c.opened);
  if (!chest) return;
  state.localRadarCharges = Math.max(0, (state.localRadarCharges || 0) - 1);
  state.localRadarActiveUntil = 0;
  if (state.localRadarCharges <= 0) {
    localRadarLayerGroup.clearLayers();
  }
  closeSheet();
  saveProgress();
  updateHud();
  onFinalizeEncounter(chest, true, "Recogido mediante Radar Local (1 uso)");
}
window.collectTreasureFromLocalRadar = collectTreasureFromLocalRadar;

export function handleMapLongPress(lat, lon) {
  const charges = state.localRadarCharges || 0;
  if (charges <= 0) {
    showToast("📡 Mantener pulsado en el mapa requiere tener 1 carga activa del Radar Local de Caleta");
    return;
  }
  state.localRadarCenter = { lat, lon };
  state.localRadarRadius = 95;
  localRadarLayerGroup.clearLayers();
  L.circle([lat, lon], {
    radius: 95,
    color: "#38bdf8",
    fillColor: "#38bdf8",
    fillOpacity: 0.14,
    weight: 2,
    dashArray: "6 5",
    interactive: false
  }).addTo(localRadarLayerGroup);

  const nearbyTreasures = (state.chests || []).filter(
    c => !c.opened && !isHostileChestNode(c) && hasValidCoords(c.lat, c.lon) && distanceMeters(lat, lon, c.lat, c.lon) <= 95
  );
  if (!nearbyTreasures.length) {
    showToast("📡 Escaneo local (95 m): no hay tesoros dentro de este radio (carga conservada)");
    return;
  }

  const rowsHtml = nearbyTreasures.map(c => {
    const d = Math.round(distanceMeters(lat, lon, c.lat, c.lon));
    const safeId = escapeJsAttr(c.id);
    const rEmoji = c.rarity?.emoji || "📦";
    const rName = c.rarity?.name || "Tesoro";
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(rEmoji)} ${escapeHtml(c.title)}</div>
          <div class="card-sub">${escapeHtml(rName)} · A ${d} m del centro del radar</div>
        </div>
        <button class="btn-gold" onclick="collectTreasureFromLocalRadar('${safeId}')">Recoger</button>
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">📡 Radar Local de Caleta (95 m · 1 uso)</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Tesoros detectados dentro del radio de 95 m: <strong>${nearbyTreasures.length}</strong> · Cargas: <strong>${charges}</strong>
    </div>
    ${rowsHtml}
  `);
}

map.on("click", e => {
  if (mapLongPressFired) {
    mapLongPressFired = false;
    return;
  }
  if (!e?.latlng) return;
  showMapPointBuffsSheet(e.latlng.lat, e.latlng.lng);
});

map.on("mousedown", e => {
  if (!e?.latlng) return;
  clearTimeout(mapLongPressTimer);
  mapLongPressFired = false;
  mapLongPressTimer = setTimeout(() => {
    mapLongPressFired = true;
    handleMapLongPress(e.latlng.lat, e.latlng.lng);
  }, 550);
});

map.on("mouseup dragstart zoomstart", () => {
  clearTimeout(mapLongPressTimer);
});

map.getContainer().addEventListener("touchstart", e => {
  if (!e.touches || e.touches.length !== 1) return;
  const t = e.touches[0];
  clearTimeout(mapLongPressTimer);
  mapLongPressFired = false;
  mapLongPressTimer = setTimeout(() => {
    const rect = map.getContainer().getBoundingClientRect();
    const ll = map.containerPointToLatLng([t.clientX - rect.left, t.clientY - rect.top]);
    if (ll) {
      mapLongPressFired = true;
      handleMapLongPress(ll.lat, ll.lng);
    }
  }, 550);
}, { passive: true });

map.getContainer().addEventListener("touchmove", () => {
  clearTimeout(mapLongPressTimer);
}, { passive: true });

map.getContainer().addEventListener("touchend", () => {
  clearTimeout(mapLongPressTimer);
}, { passive: true });

export function renderDailyRoute(nowTs = Date.now()) {
  if (!state.showDailyRoute || !state.hasRealGps) {
    dailyRouteLine.setLatLngs([]);
    return;
  }
  const todayKey = getLocalDayKey(nowTs);
  if (state.dailyRouteDay !== todayKey || isEndOfDayPurgeWindow(nowTs)) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
    dailyRouteLine.setLatLngs([]);
    return;
  }
  const pts = (state.dailyRoutePoints || []).filter(p => hasValidCoords(p.lat, p.lon));
  dailyRouteLine.setLatLngs(pts.map(p => [p.lat, p.lon]));
}

export function recordDailyRoutePoint(lat, lon) {
  if (!state.hasRealGps || !state.gpsGraceDone || !hasValidCoords(lat, lon)) return;
  const nowTs = Date.now();
  const todayKey = getLocalDayKey(nowTs);
  if (isEndOfDayPurgeWindow(nowTs)) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
    renderDailyRoute(nowTs);
    return;
  }
  if (state.dailyRouteDay !== todayKey) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
  }
  if (!Array.isArray(state.dailyRoutePoints)) state.dailyRoutePoints = [];
  const last = state.dailyRoutePoints[state.dailyRoutePoints.length - 1];
  if (!last || !hasValidCoords(last.lat, last.lon) || distanceMeters(last.lat, last.lon, lat, lon) >= 6) {
    state.dailyRoutePoints.push({ lat, lon, at: nowTs });
    if (state.dailyRoutePoints.length > 350) {
      state.dailyRoutePoints = state.dailyRoutePoints.slice(-350);
    }
    saveProgress();
  }
  renderDailyRoute(nowTs);
}

export function selectRadarTarget(chestId, lat, lon) {
  state.selectedChestId = chestId;
  saveProgress();
  updateHud();
  closeSheet();
  map.setView([lat, lon], 17);
  showToast("🎯 Objetivo seleccionado en el Log Pose");
}
window.selectRadarTarget = selectRadarTarget;

export function selectRadarStop(postId, lat, lon) {
  closeSheet();
  map.setView([lat, lon], 17);
  setTimeout(() => {
    onOpenSupplyPostModal(postId);
  }, 0);
}
window.selectRadarStop = selectRadarStop;

export function selectRadarTavern(tavernId, lat, lon) {
  closeSheet();
  map.setView([lat, lon], 17);
  setTimeout(() => {
    onOpenTavernModal(tavernId);
  }, 0);
}
window.selectRadarTavern = selectRadarTavern;

export function setClassicRadarFilter(mode = "all") {
  const allowed = ["all", "stop", "enemy", "chest", "tavern"];
  classicRadarFilter = allowed.includes(mode) ? mode : "all";
  openClassicRadarModal();
}
window.setClassicRadarFilter = setClassicRadarFilter;

export function openClassicRadarModal() {
  const hasPos = canUseLivePlayerPosition();
  const openItems = (state.chests || []).filter(c => !c.opened && hasValidCoords(c.lat, c.lon)).map(c => {
    const safeId = escapeJsAttr(c.id);
    const safeLat = Number(c.lat);
    const safeLon = Number(c.lon);
    const dist = hasPos ? Math.round(distanceMeters(state.lat, state.lon, safeLat, safeLon)) : null;
    const isEnemy = isHostileChestNode(c);
    return {
      id: c.id,
      filterKey: isEnemy ? "enemy" : "chest",
      kind: isEnemy ? "Enemigo" : "Cofre",
      glyph: c.chainMeta ? "🗺️" : (c.rarity?.emoji || "📦"),
      title: c.title,
      sub: c.rarity?.name || "Encuentro",
      lat: safeLat,
      lon: safeLon,
      dist,
      selectAction: `selectRadarTarget('${safeId}', ${safeLat}, ${safeLon})`
    };
  });

  const stopItems = (state.supplyPosts || []).filter(p => hasValidCoords(p.lat, p.lon)).map(p => {
    const safeId = escapeJsAttr(p.id);
    const safeLat = Number(p.lat);
    const safeLon = Number(p.lon);
    const dist = hasPos ? Math.round(distanceMeters(state.lat, state.lon, safeLat, safeLon)) : null;
    return {
      id: p.id,
      filterKey: "stop",
      kind: "Parada",
      glyph: p.emoji || "⚓",
      title: p.name,
      sub: "Faro de suministro y conquista",
      lat: safeLat,
      lon: safeLon,
      dist,
      selectAction: `selectRadarStop('${safeId}', ${safeLat}, ${safeLon})`
    };
  });

  const tavernItems = (state.tavernNodes || []).filter(t => hasValidCoords(t.lat, t.lon)).map(t => {
    const safeId = escapeJsAttr(t.id);
    const safeLat = Number(t.lat);
    const safeLon = Number(t.lon);
    const dist = hasPos ? Math.round(distanceMeters(state.lat, state.lon, safeLat, safeLon)) : null;
    return {
      id: t.id,
      filterKey: "tavern",
      kind: "Taberna",
      glyph: t.emoji || "🍻",
      title: t.name,
      sub: "Aliados temporales (2–3 h)",
      lat: safeLat,
      lon: safeLon,
      dist,
      selectAction: `selectRadarTavern('${safeId}', ${safeLat}, ${safeLon})`
    };
  });

  const all = [...openItems, ...stopItems, ...tavernItems].sort((a, b) => (a.dist ?? Number.MAX_SAFE_INTEGER) - (b.dist ?? Number.MAX_SAFE_INTEGER));
  const filtered = classicRadarFilter === "all" ? all : all.filter(x => x.filterKey === classicRadarFilter);

  const filterChips = [
    { key: "all", label: `Todos (${all.length})` },
    { key: "stop", label: `⚓ Paradas (${stopItems.length})` },
    { key: "enemy", label: `⚔️ Enemigos (${openItems.filter(x => x.filterKey === "enemy").length})` },
    { key: "chest", label: `📦 Cofres (${openItems.filter(x => x.filterKey === "chest").length})` },
    { key: "tavern", label: `🍻 Tabernas (${tavernItems.length})` }
  ];

  const filterBarHtml = `
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
      ${filterChips.map(fc => {
        const active = classicRadarFilter === fc.key;
        return `<button class="${active ? "btn-gold" : "btn-ghost"}" style="padding:5px 9px;font-size:12px;" onclick="setClassicRadarFilter('${fc.key}')">${escapeHtml(fc.label)}</button>`;
      }).join("")}
    </div>
  `;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">📡 Radar Clásico (${filtered.length})</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    ${filterBarHtml}
    ${filtered.length
      ? filtered.map(item => `
          <div class="card-row">
            <div>
              <div class="card-title">${escapeHtml(item.glyph)} ${escapeHtml(item.title)} <span class="badge badge-silver">${escapeHtml(item.kind)}</span></div>
              <div class="card-sub">${escapeHtml(item.sub)} · Distancia: <strong>${typeof item.dist === "number" ? `${item.dist} m` : "Sin GPS"}</strong></div>
            </div>
            <button class="btn-gold" onclick="${escapeHtml(item.selectAction)}">Seleccionar</button>
          </div>
        `).join("")
      : `<p class="card-sub">No hay objetivos de este filtro activos ahora mismo.</p>`
    }
  `);
}
window.openClassicRadarModal = openClassicRadarModal;

export function renderTavernNodes() {
  tavernLayerGroup.clearLayers();
  if (!state.hasRealGps) return;
  for (const tav of state.tavernNodes || []) {
    if (!hasValidCoords(tav.lat, tav.lon)) continue;
    const icon = L.divIcon({
      className: "",
      html: `<div class="chest-marker" style="background:rgba(217,119,6,0.92);border-color:#fcd34d;">${escapeHtml(tav.emoji || "🍻")}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    const m = L.marker([tav.lat, tav.lon], { icon }).addTo(tavernLayerGroup);
    m.bindTooltip(`🍻 ${escapeHtml(tav.name || "Taberna")} · Aliados 2–3 h`, { direction: "top" });
    m.on("click", e => {
      L.DomEvent.stopPropagation(e);
      onOpenTavernModal(tav.id);
    });
  }
}

export function renderSupplyPosts() {
  supplyLayerGroup.clearLayers();
  if (!state.hasRealGps) return;
  for (const post of state.supplyPosts || []) {
    if (!hasValidCoords(post.lat, post.lon)) continue;
    const rem = onGetSupplyRemainingMs(post);
    const ready = rem <= 0;
    const stopGlyph = post.emoji || "⚓";
    const bg = ready ? "rgba(14,165,233,0.9)" : "rgba(71,85,105,0.75)";
    const border = ready ? "#7dd3fc" : "#94a3b8";
    const icon = L.divIcon({
      className: "",
      html: `<div class="chest-marker" style="background:${bg};border-color:${border};">${escapeHtml(ready ? stopGlyph : "⏳")}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    const m = L.marker([post.lat, post.lon], { icon }).addTo(supplyLayerGroup);
    m.on("click", e => {
      L.DomEvent.stopPropagation(e);
      onOpenSupplyPostModal(post.id);
    });
  }
}

export function formatMemoryCoords(lat, lon) {
  if (!hasValidCoords(lat, lon)) return "Sin coordenadas guardadas";
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

export function getMemoryPlaceText(item) {
  if (!item) return "Sin ubicación";
  if (item.placeName) return item.placeName;
  if (item.highlightName) return item.highlightName;
  if (hasValidCoords(item.lat, item.lon)) {
    return resolvePlaceLabel(item.lat, item.lon, state.customLandmarks, state.territories).placeName;
  }
  return "Sin ubicación";
}

export function getFilteredMemories() {
  const list = state.openedRecord || [];
  if (memoryFilterMode === "pinned") return list.filter(x => Boolean(x.pinned));
  if (memoryFilterMode === "landmark") return list.filter(x => Boolean(x.highlight || x.highlightName));
  return list;
}

export function renderMemories() {
  memoryLayerGroup.clearLayers();
  if (!showMemoryPins) return;
  const list = getFilteredMemories();
  for (const item of list) {
    if (!hasValidCoords(item.lat, item.lon)) continue;
    const whenStr = item.at
      ? new Date(item.at).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
      : "Recuerdo";
    const glowClass = item.pinned ? " pinned-glow" : (item.highlight ? " landmark-glow" : "");
    const pinGlyph = item.pinned ? "📌" : (item.highlight ? "🏛️" : "📍");
    const placeLine = `<br/><span style="color:#93c5fd;font-size:11px;">📌 ${escapeHtml(getMemoryPlaceText(item))}</span>`;
    const coordsLine = `<br/><span style="color:#cbd5e1;font-size:10.5px;">🌐 ${escapeHtml(formatMemoryCoords(item.lat, item.lon))}</span>`;
    const icon = L.divIcon({
      className: "",
      html: `<div class="memory-marker${glowClass}">${escapeHtml(pinGlyph)}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    L.marker([item.lat, item.lon], { icon })
      .bindPopup(`<strong>${escapeHtml(pinGlyph)} ${escapeHtml(item.title)}</strong><br/><span style="font-size:12px;">${escapeHtml(item.rarity || "Encuentro")} · ${escapeHtml(whenStr)}</span>${placeLine}${coordsLine}`)
      .addTo(memoryLayerGroup);
  }
}

export function focusMemoryLocation(idx) {
  const list = state.openedRecord || [];
  const item = Number.isInteger(idx) && idx >= 0 ? list[idx] : null;
  if (!item || !hasValidCoords(item.lat, item.lon)) {
    showToast("Este recuerdo no tiene ubicación guardada");
    return;
  }
  showMemoryPins = true;
  renderMemories();
  closeSheet();
  map.setView([item.lat, item.lon], 17);
  showToast(`📍 ${item.title} · ${getMemoryPlaceText(item)}`);
}

export function renderTerritories() {
  territoryLayerGroup.clearLayers();
  const hasPos = canUseLivePlayerPosition();
  for (const t of state.territories || []) {
    if (!hasValidCoords(t.lat, t.lon)) continue;
    const rad = getTerritoryRadiusForLevel(t.level || 1);
    t.radius = rad;
    const label = onGetTerritoryDisplayName(t);
    const distKm = hasPos ? distanceMeters(state.lat, state.lon, t.lat, t.lon) / 1000 : 0;
    const distTag = hasPos && distKm >= 2 ? ` · ${Math.round(distKm)} km` : "";
    const circle = L.circle([t.lat, t.lon], {
      radius: rad,
      color: "#10b981",
      fillColor: "#10b981",
      fillOpacity: 0.16,
      weight: 2,
      dashArray: "5 5",
      interactive: true
    })
      .bindTooltip(`🏴‍☠️ ${escapeHtml(label)} (Nv.${t.level || 1} · ${rad}m · +${t.income || 25} 💰)${escapeHtml(distTag)} · Toca para gestionar`, { direction: "top" })
      .addTo(territoryLayerGroup);

    circle.on("click", e => {
      L.DomEvent.stopPropagation(e);
      onOpenTerritoryModal(t.id);
    });
  }
}

export function focusTerritoryMarkerOnMap(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t || !hasValidCoords(t.lat, t.lon)) return;
  closeSheet();
  map.setView([t.lat, t.lon], 17);
  showToast(`📍 Marcador centrado en ${onGetTerritoryDisplayName(t)}`);
}

function buildChestSignature(chest) {
  const isEnemy = isHostileChestNode(chest);
  const rarityId = chest.rarity?.id;
  const glowClass =
    chest.chainMeta ? " gold-glow" :
    isEnemy ? " enemy-glow" :
    rarityId === "gold" ? " gold-glow" :
    rarityId === "cursed" ? " cursed-glow" : "";
  const glyph = chest.chainMeta ? "🗺️" : (chest.isAmbush ? "⚠️" : (chest.rarity?.emoji || "📦"));
  const crewTitle = isEnemy ? (chest.ambushRaider || chest.rarity?.name || chest.title) : "";
  return `${glowClass}|${glyph}|${crewTitle}|${isEnemy ? 1 : 0}`;
}

export function renderChests() {
  if (!state.hasRealGps) {
    clearAllMarkerSlides();
    chestLayerGroup.clearLayers();
    chestMarkerMap.clear();
    return;
  }

  const visibleChests = onGetFilteredChests().filter(c => hasValidCoords(c.lat, c.lon));
  const nextIds = new Set(visibleChests.map(c => c.id));

  for (const [id, marker] of chestMarkerMap.entries()) {
    if (!nextIds.has(id)) {
      cancelMarkerSlide(id);
      chestLayerGroup.removeLayer(marker);
      chestMarkerMap.delete(id);
    }
  }

  for (const chest of visibleChests) {
    const isEnemy = isHostileChestNode(chest);
    const rarityId = chest.rarity?.id;
    const glowClass =
      chest.chainMeta ? " gold-glow" :
      isEnemy ? " enemy-glow" :
      rarityId === "gold" ? " gold-glow" :
      rarityId === "cursed" ? " cursed-glow" : "";
    const glyph = chest.chainMeta ? "🗺️" : (chest.isAmbush ? "⚠️" : (chest.rarity?.emoji || "📦"));
    const crewTitle = isEnemy ? (chest.ambushRaider || chest.rarity?.name || chest.title) : "";
    const sig = buildChestSignature(chest);

    const existing = chestMarkerMap.get(chest.id);
    if (existing && existing._glSig === sig) {
      if (isEnemy && !chest.isAmbush && state.smoothMarker !== false) {
        smoothSlideMarker(chest.id, existing, chest.lat, chest.lon, 480);
      } else {
        existing.setLatLng([chest.lat, chest.lon]);
      }
      continue;
    }
    if (existing) {
      cancelMarkerSlide(chest.id);
      chestLayerGroup.removeLayer(existing);
      chestMarkerMap.delete(chest.id);
    }

    const html = isEnemy
      ? `<div class="enemy-map-pin"><span class="enemy-crew-label">${escapeHtml(crewTitle)}</span><div class="chest-marker${glowClass}">${escapeHtml(glyph)}</div></div>`
      : `<div class="chest-marker${glowClass}">${escapeHtml(glyph)}</div>`;
    const icon = L.divIcon({
      className: "",
      html,
      iconSize: isEnemy ? [120, 48] : [34, 34],
      iconAnchor: isEnemy ? [60, 28] : [17, 17]
    });
    const m = L.marker([chest.lat, chest.lon], { icon }).addTo(chestLayerGroup);
    m._glSig = sig;
    m.on("click", e => {
      L.DomEvent.stopPropagation(e);
      state.selectedChestId = chest.id;
      saveProgress();
      updateHud();
      const rName = chest.rarity?.name || "Encuentro";
      showToast(`${isEnemy ? `${crewTitle} · ` : ""}${chest.title} · ${rName}`);
    });
    chestMarkerMap.set(chest.id, m);
  }
}

export function renderBuffs() {
  const strip = document.getElementById("buffStrip");
  if (!strip) return;
  const now = Date.now();
  const wanted = getWantedTier();
  const shields = state.inventory?.shield || 0;
  const magnetStock = state.inventory?.magnet || 0;
  const magnetRem = Math.max(0, Number(state.magnetExpiresAt || 0) - now);
  const magnetActiveNow = isMagnetActive(now) && magnetRem > 0;
  const terrCount = (state.territories || []).length;
  const curWeather = getCurrentWeatherObj();
  const cyc = getSevenDayCycleInfo();
  const chips = [
    { text: `${curWeather.emoji} ${curWeather.name}`, cls: "weather-tag", detailKey: "weather" },
    { text: `📅 Día ${cyc.dayIndexInCycle + 1}/7 · ${state.dailyStreak}d`, cls: "gold-tag", detailKey: "cycle" },
    { text: `${wanted.emoji} ${wanted.title}`, cls: "", detailKey: "title" },
    {
      text: magnetActiveNow ? `🧲 ${formatRemainingMs(magnetRem)} (x${magnetStock})` : `🧲 5m (x${magnetStock})`,
      cls: "shield-tag",
      detailKey: "magnet"
    }
  ];
  if (shields >= 1) chips.push({ text: `🛡️ x${shields}`, cls: "shield-tag", detailKey: "shield" });
  if (terrCount > 0) chips.push({ text: `🏴‍☠️ ${terrCount} zonas`, cls: "", detailKey: "territories" });
  if (state.activeChain) chips.push({ text: `🗺️ ${state.activeChain.step}/${state.activeChain.totalSteps}`, cls: "gold-tag", detailKey: "summary" });
  if (state.streakCount > 0) chips.push({ text: `🔥 Racha ${state.streakCount}`, cls: "", detailKey: "cycle" });
  if (state.doubleLootCharges > 0) chips.push({ text: `🍶 x2 (${state.doubleLootCharges})`, cls: "gold-tag", detailKey: "rum" });
  if (state.frenzyCharges > 0) chips.push({ text: `🍖 +15% (${state.frenzyCharges})`, cls: "gold-tag", detailKey: "frenzy" });
  if ((state.localRadarCharges || 0) > 0) chips.push({ text: `📡 Radar (${state.localRadarCharges})`, cls: "shield-tag", detailKey: "local_radar" });
  if (state.lootBonusPct > 0) chips.push({ text: `⚓ +${state.lootBonusPct}%`, cls: "", detailKey: "loot_up" });
  strip.innerHTML = chips.map(c => `<span class="buff-tag ${escapeHtml(c.cls)}" data-detail-key="${escapeHtml(c.detailKey)}">${escapeHtml(c.text)}</span>`).join("");
  strip.querySelectorAll("[data-detail-key]").forEach(el => {
    el.onclick = () => {
      showToast(getBuffDetailText(el.dataset.detailKey));
    };
  });
}

export function updateAccuracyBadge() {
  const badge = document.getElementById("accBadge");
  if (!badge) return;
  if (!state.hasRealGps || typeof state.accuracy !== "number") {
    badge.textContent = "SIN GPS";
    badge.className = "acc-bad";
    return;
  }
  const acc = Math.round(state.accuracy);
  badge.textContent = `±${acc}m`;
  badge.className = acc <= state.maxPoorAccuracyMeters ? "acc-ok" : "acc-bad";
}

export function updateQuestAlertDot() {
  const dot = document.getElementById("questDot");
  if (!dot) return;
  const todayKey = getLocalDayKey();
  const hasClaimable = (state.missions || []).some(m => !m.claimed && m.progress >= m.target);
  const cyc = getSevenDayCycleInfo();
  const todayCycleObj = cyc.days.find(d => d.dayKey === todayKey);
  const dailyReady = Boolean(todayCycleObj && !todayCycleObj.claimed);
  dot.classList.toggle("show", hasClaimable || dailyReady);
}

function stopWobbleLoop() {
  if (wobbleRafId !== null) {
    cancelAnimationFrame(wobbleRafId);
    wobbleRafId = null;
  }
}

function startWobbleLoopIfNeeded() {
  if (currentWobbleAmp <= 0) {
    stopWobbleLoop();
    return;
  }
  if (wobbleRafId !== null) return;
  const tick = () => {
    if (currentWobbleAmp <= 0) {
      wobbleRafId = null;
      return;
    }
    const arrowEl = document.getElementById("compassArrow");
    if (arrowEl) {
      const deg = baseArrowDeg + Math.sin(Date.now() / 240) * currentWobbleAmp;
      arrowEl.style.transform = `rotate(${deg}deg)`;
    }
    wobbleRafId = requestAnimationFrame(tick);
  };
  wobbleRafId = requestAnimationFrame(tick);
}

export function updateHud() {
  const berriesEl = document.getElementById("berriesCount");
  if (berriesEl) berriesEl.textContent = (state.berries || 0).toLocaleString("es-ES");
  const gpsStatusEl = document.getElementById("gpsStatus");
  if (gpsStatusEl) gpsStatusEl.textContent = state.hasRealGps ? "GPS" : "Sin GPS";
  const titleObj = getEquippedTitleObj();
  const wanted = getWantedTier();
  const wantedHudEl = document.getElementById("wantedHudText");
  if (wantedHudEl) wantedHudEl.textContent = titleObj.title;
  const wantedChipEl = document.getElementById("wantedChip");
  if (wantedChipEl) {
    wantedChipEl.classList.remove("wanted-lv-0", "wanted-lv-1", "wanted-lv-2", "wanted-lv-3", "wanted-lv-4");
    wantedChipEl.classList.add(`wanted-lv-${Math.min(4, Math.max(0, wanted.level || 0))}`);
  }
  updateAccuracyBadge();
  updateGpsWarningBanner();
  updateQuestAlertDot();
  syncWeatherVisualEffects();
  renderBuffs();
  syncDiceVisibility();

  const hasPos = canUseLivePlayerPosition();
  const openChests = hasPos ? onGetFilteredChests().filter(c => hasValidCoords(c.lat, c.lon)) : [];
  const rank = { cursed: 5, gold: 4, enemy: 3, silver: 2, wood: 1 };
  let target = openChests.find(c => c.id === state.selectedChestId);
  if (!target && openChests.length > 0) {
    if (state.logPoseMode === "hunt") {
      const chainNodes = openChests.filter(c => Boolean(c.chainMeta));
      const pool = chainNodes.length ? chainNodes : openChests;
      target = pool[0];
    } else if (state.logPoseMode === "valuable") {
      target = openChests.reduce((best, curr) => {
        const rb = rank[best.rarity?.id] || 1;
        const rc = rank[curr.rarity?.id] || 1;
        if (rc !== rb) return rc > rb ? curr : best;
        return distanceMeters(state.lat, state.lon, curr.lat, curr.lon) <
               distanceMeters(state.lat, state.lon, best.lat, best.lon) ? curr : best;
      });
    } else if (state.logPoseMode === "enemy") {
      const enemies = openChests.filter(c => isHostileChestNode(c));
      const pool = enemies.length ? enemies : openChests;
      target = pool.reduce((best, curr) =>
        distanceMeters(state.lat, state.lon, curr.lat, curr.lon) <
        distanceMeters(state.lat, state.lon, best.lat, best.lon) ? curr : best
      );
    } else {
      target = openChests.reduce((best, curr) => {
        const dCurr = distanceMeters(state.lat, state.lon, curr.lat, curr.lon);
        const dBest = distanceMeters(state.lat, state.lon, best.lat, best.lon);
        return dCurr < dBest ? curr : best;
      });
    }
    state.selectedChestId = target.id;
  }

  const banner = document.getElementById("encounterBanner");
  const encounterCard = document.getElementById("encounterCard");
  const openRadius = getActiveOpenRadius(getTerritoryReachBonus());

  if (!hasPos || !target) {
    baseArrowDeg = 0;
    currentWobbleAmp = 0;
    stopWobbleLoop();
    const tName = document.getElementById("targetName");
    const tDist = document.getElementById("targetDist");
    const cArrow = document.getElementById("compassArrow");
    if (tName) tName.textContent = !hasPos ? "Esperando señal GPS..." : "Sin objetivos activos";
    if (tDist) tDist.textContent = !hasPos ? "Activa ubicación para navegar" : "Pulsa 🎲 para generar más";
    if (cArrow) cArrow.style.transform = "rotate(0deg)";
    targetRouteLine.setLatLngs([]);
    if (banner) banner.classList.remove("show");
    return;
  }

  targetRouteLine.setLatLngs([[state.lat, state.lon], [target.lat, target.lon]]);
  const activeWeatherStyle = getCurrentWeatherObj();
  const isHostile = isHostileChestNode(target);
  const rarityId = target.rarity?.id;
  targetRouteLine.setStyle({
    color:
      target.chainMeta ? "#fbbf24" :
      isHostile ? "#f87171" :
      rarityId === "cursed" ? "#c084fc" : (activeWeatherStyle.lineColor || "#38bdf8"),
    dashArray: activeWeatherStyle.id === "storm" ? "4 7" : (activeWeatherStyle.id === "florian_fog" ? "2 9" : "7 8")
  });

  const dist = distanceMeters(state.lat, state.lon, target.lat, target.lon);
  const brg = bearingDegrees(state.lat, state.lon, target.lat, target.lon);

  let arrowDeg = brg - 180;
  const headingEl = document.getElementById("headingModeLabel");
  if (state.compassActive && typeof state.deviceHeading === "number") {
    arrowDeg = ((brg - state.deviceHeading + 360) % 360) - 180;
    if (headingEl) headingEl.textContent = "Brújula real";
  } else {
    if (headingEl) headingEl.textContent = "Rumbo mapa";
  }
  const weatherWobble = activeWeatherStyle.wobbleAmp || 0;
  const sakeWobble = (state.sakeSipCount || 0) >= 3 ? 9 : 0;
  baseArrowDeg = arrowDeg;
  currentWobbleAmp = Math.max(weatherWobble, sakeWobble);
  const liveDeg = currentWobbleAmp > 0
    ? baseArrowDeg + Math.sin(Date.now() / 240) * currentWobbleAmp
    : baseArrowDeg;

  const rarityName = target.rarity?.name || "Encuentro";
  const sameLabel = target.title.trim().toLowerCase() === rarityName.trim().toLowerCase();
  const tName = document.getElementById("targetName");
  const tDist = document.getElementById("targetDist");
  const cArrow = document.getElementById("compassArrow");
  if (tName) tName.textContent = sameLabel ? target.title : `${target.title} · ${rarityName}`;
  if (tDist) tDist.textContent = `${Math.round(dist)} m · Rumbo ${Math.round(brg)}°`;
  if (cArrow) cArrow.style.transform = `rotate(${liveDeg}deg)`;
  startWobbleLoopIfNeeded();

  if (dist <= openRadius) {
    const isCursed = rarityId === "cursed";
    if (encounterCard) {
      encounterCard.classList.remove("enemy", "cursed");
      if (isHostile) encounterCard.classList.add("enemy");
      else if (isCursed) encounterCard.classList.add("cursed");
    }

    const eTag = document.getElementById("encounterTag");
    const nLabel = document.getElementById("nearbyChestLabel");
    const oBtn = document.getElementById("openNearbyBtn");
    if (eTag) eTag.textContent = isHostile
      ? "¡COMBATE A LA VISTA!"
      : (isCursed ? "¡PELIGRO Y BOTÍN!" : "¡AL ALCANCE!");
    if (nLabel) nLabel.textContent = `${target.title} (${Math.round(dist)} m)`;
    if (oBtn) {
      oBtn.textContent = isHostile ? "Retar" : "Abrir";
      oBtn.onclick = () => onOpenChest(target.id);
    }
    if (banner) banner.classList.add("show");
    if (state.lastNearbyAlertId !== target.id) {
      state.lastNearbyAlertId = target.id;
      playFeedback("ping");
    }
    const alertKey = `in_${target.id}`;
    if (lastRangeAlertKey !== alertKey) {
      lastRangeAlertKey = alertKey;
      showToast(`🎯 ¡Al alcance de ${target.title}! Pulsa Abrir/Retar o haz clic en el marcador`);
    }
  } else {
    if (banner) banner.classList.remove("show");
    if (state.lastNearbyAlertId === target.id) {
      state.lastNearbyAlertId = null;
    }
    if (lastRangeAlertKey === `in_${target.id}`) {
      lastRangeAlertKey = "";
    }
  }
}

export function applyPositionToMap(lat, lon, accMeters = null) {
  if (!hasValidCoords(lat, lon)) return;
  playerMarker.setOpacity(1);
  playerMarker.setLatLng([lat, lon]);
  openRadiusCircle.setLatLng([lat, lon]);
  openRadiusCircle.setRadius(getActiveOpenRadius(getTerritoryReachBonus()));
  if (typeof accMeters === "number" && accMeters > 0) {
    accuracyCircle.setLatLng([lat, lon]);
    accuracyCircle.setRadius(Math.min(accMeters, 250));
  } else {
    accuracyCircle.setRadius(0);
  }
  recordDailyRoutePoint(lat, lon);
  if (state.followCamera) {
    map.panTo([lat, lon], { animate: state.smoothMarker, duration: 0.35 });
  }
}

export function setPosition(lat, lon, real = false, accMeters = null) {
  if (!hasValidCoords(lat, lon)) return;

  if (real && typeof accMeters === "number") {
    if (state.bestAccuracy === null || accMeters < state.bestAccuracy) {
      state.bestAccuracy = accMeters;
    }
    const isPoor = accMeters > state.maxPoorAccuracyMeters;
    if (isPoor) {
      setGpsWarning(`Señal GPS imprecisa (±${Math.round(accMeters)} m). Muévete a cielo abierto para mayor precisión.`);
    } else {
      setGpsWarning("");
    }
    if (
      state.filterPoorGps &&
      isPoor &&
      state.bestAccuracy !== null &&
      state.bestAccuracy <= 40 &&
      canUseLivePlayerPosition()
    ) {
      state.accuracy = accMeters;
      updateHud();
      return;
    }
  } else if (!real) {
    setGpsWarning("Esperando señal GPS real del dispositivo.");
  }

  const hadLivePos = canUseLivePlayerPosition();
  const moved = hadLivePos ? distanceMeters(state.lat, state.lon, lat, lon) : 0;

  if (real && hadLivePos && moved > 25000 && typeof accMeters === "number" && accMeters > state.maxPoorAccuracyMeters) {
    setGpsWarning(`Salto brusco de ubicación (${Math.round(moved / 1000)} km · ±${Math.round(accMeters)} m). Posible fallo de señal.`);
  }

  if (real && state.smoothMarker && hadLivePos && moved < state.minMoveJitterMeters) {
    state.accuracy = accMeters;
    accuracyCircle.setLatLng([state.lat, state.lon]);
    if (typeof accMeters === "number") accuracyCircle.setRadius(Math.min(accMeters, 250));
    updateHud();
    return;
  }

  state.lat = lat;
  state.lon = lon;
  state.hasRealGps = Boolean(real);
  state.accuracy = accMeters;
  applyPositionToMap(lat, lon, accMeters);

  if (real && state.gpsGraceDone) {
    void onEnsureSupplyPostsAround(lat, lon);
    void onEnsureTavernNodesAround(lat, lon);
    renderTavernNodes();
    if (hadLivePos && moved > 0) {
      onCheckAutoRespawnOnMove(lat, lon);
    }
  }
  updateHud();
}

export function handleOrientation(e) {
  let heading = null;
  if (typeof e.webkitCompassHeading === "number" && !Number.isNaN(e.webkitCompassHeading)) {
    heading = e.webkitCompassHeading;
  } else if (typeof e.alpha === "number") {
    heading = (360 - e.alpha) % 360;
  }
  if (typeof heading === "number" && !Number.isNaN(heading)) {
    state.deviceHeading = heading;
    state.compassActive = true;
    updateHud();
  }
}

export function enableDeviceCompass() {
  if (typeof DeviceOrientationEvent !== "undefined" &&
      typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission().then(res => {
      if (res === "granted") {
        window.addEventListener("deviceorientationabsolute", handleOrientation, true);
        window.addEventListener("deviceorientation", handleOrientation, true);
        state.compassActive = true;
        updateHud();
        showToast("Brújula del móvil activada");
      }
    }).catch(() => {});
  } else if ("ondeviceorientationabsolute" in window || "ondeviceorientation" in window) {
    window.addEventListener("deviceorientationabsolute", handleOrientation, true);
    window.addEventListener("deviceorientation", handleOrientation, true);
    state.compassActive = true;
    updateHud();
  }
}

export function startGpsWatch() {
  state.gpsStartedAt = Date.now();
  state.gpsGraceDone = false;

  if (!("geolocation" in navigator)) {
    setGpsWarning("Este navegador no soporta geolocalización GPS.");
    updateHud();
    return;
  }

  let initialCentered = false;
  let initialGenerated = false;

  setTimeout(() => {
    state.gpsGraceDone = true;
    if (canUseLivePlayerPosition()) {
      void onEnsureSupplyPostsAround(state.lat, state.lon);
      void onEnsureTavernNodesAround(state.lat, state.lon);
      renderTavernNodes();
      if (!initialGenerated) {
        initialGenerated = true;
        void onGenerateChests(8, false);
      }
      renderDailyRoute();
    }
    updateHud();
  }, GPS_STARTUP_GRACE_MS);

  navigator.geolocation.watchPosition(
    pos => {
      const acc = typeof pos.coords.accuracy === "number" ? pos.coords.accuracy : null;
      setPosition(pos.coords.latitude, pos.coords.longitude, true, acc);
      if (!initialCentered && canUseLivePlayerPosition()) {
        initialCentered = true;
        map.setView([state.lat, state.lon], 16);
      }
      if (canUseLivePlayerPosition()) {
        void ensureLandmarksCached(state.lat, state.lon);
        renderTerritories();
        if (state.gpsGraceDone && !initialGenerated) {
          initialGenerated = true;
          void onGenerateChests(8, false);
        }
      }
    },
    err => {
      console.warn("GPS error:", err.message);
      setGpsWarning(`Sin señal GPS (${err.message || "ubicación no disponible"}). Comprueba los permisos del navegador.`);
      updateHud();
    },
    { enableHighAccuracy: true, maximumAge: 1500, timeout: 12000 }
  );
}

export async function toggleFullscreenMode() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      showToast("⛶ Pantalla completa activada");
    } else {
      await document.exitFullscreen();
      showToast("Saliste de pantalla completa");
    }
  } catch (_) {
    showToast("Tu navegador no permitió cambiar pantalla completa aquí");
  }
}

export function startMapUiLoops() {
  setInterval(() => {
    const nowTs = Date.now();
    syncDailyTracker(nowTs);
    if (isEndOfDayPurgeWindow(nowTs) && (state.dailyRoutePoints || []).length > 0) {
      state.dailyRoutePoints = [];
      saveProgress();
    }
    renderDailyRoute(nowTs);
    syncDiceVisibility(nowTs);
    renderBuffs();
  }, 1000);
}

registerUiCoreHooks({
  onSyncDockActiveState: syncDockActiveState,
  onAfterSheetOpen: () => {
    syncDockActiveState();
    updateGpsWarningBanner();
    syncMapFloatingButtons();
  },
  onAfterSheetClose: () => {
    if (!getCurrentActiveTab() || getCurrentActiveTab() === "chests") {
      setCurrentActiveTab(null);
    }
    syncDockActiveState();
    updateGpsWarningBanner();
    syncMapFloatingButtons();
    updateHud();
  },
  onWeatherVisualSync: weather => {
    openRadiusCircle.setRadius(canUseLivePlayerPosition() ? getActiveOpenRadius(getTerritoryReachBonus()) : 0);
    openRadiusCircle.setStyle({
      color: weather.circleColor || "#38bdf8",
      fillColor: weather.circleColor || "#38bdf8",
      fillOpacity: weather.id === "florian_fog" ? 0.16 : 0.1,
      weight: weather.id === "storm" ? 2.2 : 1.5,
      dashArray: weather.id === "florian_fog" ? "4 6" : (weather.id === "storm" ? "6 5" : null)
    });
  },
  onTerritoryReachBonus: getTerritoryReachBonus,
  onResolvePlaceLabel: resolvePlaceLabel,
  onDistanceMeters: distanceMeters,
  onPointerStyleChange: applyPointerVisualStyle,
  onHudSync: updateHud
});