import {
  AMBUSH_COOLDOWN_MS,
  AUTO_SPAWN_INTERVAL_MS,
  CREW_DEX_POOL,
  ENEMY_TEMPLATES,
  GPS_POINTER_STYLES,
  ITEM_CATALOG,
  LOGPOSE_MODES,
  MAP_NODE_FILTERS,
  MAX_ACTIVE_NODES,
  MAX_MEMORY_BASE,
  MAX_TERRITORIES,
  RELIC_CATALOG,
  SEA_WEATHER_EVENTS,
  SHOP_ITEMS,
  DEVIL_FRUIT_CATALOG,
  ENDGAME_GOALS,
  FLASH_BOUNTY_TEMPLATES,
  FUNNY_ACHIEVEMENTS,
  UNIFIED_TITLES_AND_ACHIEVEMENTS,
  STORAGE_KEY,
  SUPPLY_COOLDOWN_MS,
  applyLoadedSave,
  defaultMissions,
  exportSaveData,
  DICE_COOLDOWN_MS,
  getActiveOpenRadius,
  getActivePointerStyle,
  getDevilFruitBonuses,
  getEquippedTitleObj,
  getLocalDayKey,
  getLowerProfileCost,
  getEndgameProgress,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
  getWantedTier,
  hasCrewPerk,
  rotateSeaWeatherIfNeeded,
  loadSave,
  pruneMemoriesSmart,
  saveProgress,
  state,
  syncDailyTracker
} from "./state.js";
import {
  bearingDegrees,
  distanceMeters,
  ensureLandmarksCached,
  fetchOsmCandidates,
  fetchShopStopCandidates,
  randomPointAround,
  resolvePlaceLabel
} from "./geo.js";
import { clearActiveMinigame, startRandomMinigame } from "./minigames.js";

const BUSTER_CALL_COOLDOWN_MS = 18 * 60 * 1000;
let lastRandomBusterCallAt = 0;
let baseArrowDeg = 0;
let currentWobbleAmp = 0;
let compassTapCount = 0;
let activePokestopTimer = null;
let mapLongPressTimer = null;
let mapLongPressFired = false;
let lastRangeAlertKey = "";

// ==========================================
// 1. GESTIÓN DEL DADO (COOLDOWN, VISIBILIDAD Y ESTADO)
// ==========================================
function getDiceRemainingMs(nowTs = Date.now()) {
  const lastRoll = Number(state.lastDiceRollAt || 0);
  if (!Number.isFinite(lastRoll) || lastRoll <= 0) return 0;
  // Evita que un reloj atrasado o un valor futuro bloquee el dado indefinidamente
  const elapsed = nowTs - lastRoll;
  if (elapsed < 0) {
    state.lastDiceRollAt = 0;
    return 0;
  }
  return Math.max(0, DICE_COOLDOWN_MS - elapsed);
}

let currentActiveTab = null;

function isSheetOpen() {
  const backdrop = document.getElementById("modalBackdrop");
  return Boolean(backdrop && backdrop.classList.contains("open"));
}

function syncDockActiveState() {
  document.querySelectorAll(".dock-btn").forEach(btn => {
    btn.classList.toggle("active", Boolean(currentActiveTab) && btn.dataset.tab === currentActiveTab);
  });
}

function syncMapFloatingButtons(nowTs = Date.now()) {
  const respawnBtn = document.getElementById("respawnBtn");
  const centerBtn = document.getElementById("centerBtn");

  if (centerBtn) {
    centerBtn.classList.remove("is-hidden");
    centerBtn.style.display = "";
    centerBtn.style.visibility = "visible";
    centerBtn.style.opacity = "1";
  }

  if (!respawnBtn) return;
  const remainingMs = getDiceRemainingMs(nowTs);
  const onCooldown = remainingMs > 0;

  // Cuando el dado está en cooldown no debe mostrarse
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

function syncDiceVisibility(nowTs = Date.now()) {
  syncMapFloatingButtons(nowTs);
}


// ==========================================
// 1B. FILTRO ANTI-MAR (OVERPASS + OSM) Y PATRULLA DE ENEMIGOS
// ==========================================
const ENEMY_PATROL_INTERVAL_MS = 4500;
const WATER_CHECK_RADIUS_M = 28;
const OVERPASS_TIMEOUT_MS = 2200;
const waterCheckCache = new Map();

function offsetLatLonMeters(lat, lon, distMeters, bearingDeg) {
  const R = 6378137;
  const brng = (bearingDeg * Math.PI) / 180;
  const dByR = distMeters / R;
  const lat1 = (lat * Math.PI) / 180;
  const lon1 = (lon * Math.PI) / 180;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(dByR) +
    Math.cos(lat1) * Math.sin(dByR) * Math.cos(brng)
  );
  const lon2 = lon1 + Math.atan2(
    Math.sin(brng) * Math.sin(dByR) * Math.cos(lat1),
    Math.cos(dByR) - Math.sin(lat1) * Math.sin(lat2)
  );
  return {
    lat: (lat2 * 180) / Math.PI,
    lon: (lon2 * 180) / Math.PI
  };
}

async function hasWaterNearPointOverpass(lat, lon, radiusM = WATER_CHECK_RADIUS_M) {
  const key = `${lat.toFixed(4)}_${lon.toFixed(4)}_${radiusM}`;
  if (waterCheckCache.has(key)) {
    const cached = waterCheckCache.get(key);
    if (Date.now() - cached.at < 10 * 60 * 1000) return cached.hasWater;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
  try {
    const query = `[out:json][timeout:2];(way(around:${radiusM},${lat},${lon})["natural"="water"];way(around:${radiusM},${lat},${lon})["waterway"];relation(around:${radiusM},${lat},${lon})["natural"="water"];);out ids 1;`;
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal
    });
    if (!res.ok) return false;
    const data = await res.json();
    const found = Array.isArray(data?.elements) && data.elements.length > 0;
    waterCheckCache.set(key, { hasWater: found, at: Date.now() });
    return found;
  } catch (_) {
    // Si Overpass tarda o falla, no bloqueamos la generación ni el juego
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function isLikelyOnLand(lat, lon, osmPool = []) {
  if (typeof lat !== "number" || typeof lon !== "number" || Number.isNaN(lat) || Number.isNaN(lon)) {
    return false;
  }
  if (Array.isArray(osmPool) && osmPool.length > 0) {
    const nearRoad = osmPool.some(pt => distanceMeters(lat, lon, pt.lat, pt.lon) <= 32);
    if (nearRoad) {
      const waterNearRoad = await hasWaterNearPointOverpass(lat, lon, WATER_CHECK_RADIUS_M);
      return !waterNearRoad;
    }
  }
  const hasWater = await hasWaterNearPointOverpass(lat, lon, WATER_CHECK_RADIUS_M);
  return !hasWater;
}

async function pickLandPointAround(centerLat, centerLon, minR = 65, maxR = 260, osmPool = null) {
  let pool = Array.isArray(osmPool) ? osmPool : [];
  if (!pool.length && state.snapToOsm) {
    try {
      pool = await fetchOsmCandidates(centerLat, centerLon, Math.max(maxR, 300));
    } catch (_) {
      pool = [];
    }
  }

  // Priorizamos candidatos de calles/caminos de OSM dentro del rango
  const roadCandidates = pool.filter(pt => {
    const d = distanceMeters(centerLat, centerLon, pt.lat, pt.lon);
    return d >= Math.min(25, minR * 0.5) && d <= maxR;
  });

  const shuffledRoads = [...roadCandidates].sort(() => Math.random() - 0.5);
  for (const cand of shuffledRoads.slice(0, 5)) {
    if (await isLikelyOnLand(cand.lat, cand.lon, pool)) {
      return { lat: cand.lat, lon: cand.lon };
    }
  }

  // Probamos puntos aleatorios comprobando que no haya agua cerca en Overpass
  let fallbackPt = randomPointAround(centerLat, centerLon, minR, maxR);
  for (let attempt = 0; attempt < 4; attempt++) {
    const candidate = randomPointAround(centerLat, centerLon, minR, maxR);
    fallbackPt = candidate;
    if (await isLikelyOnLand(candidate.lat, candidate.lon, pool)) {
      return candidate;
    }
  }
  return fallbackPt;
}

function stepEnemiesPatrol() {
  if (!Array.isArray(state.chests) || !state.chests.length) return;
  const maxLeashRadius = Math.max((state.radiusMeters || 650) + 140, 720);
  let movedAny = false;

  for (const node of state.chests) {
    if (!node || node.opened) continue;
    const isEnemy = node.rarity?.kind === "enemy" || Boolean(node.isAmbush);
    if (!isEnemy) continue;

    const stepMeters = 8 + Math.random() * 10; // ~8 a 18 metros
    const randomBearing = Math.random() * 360;
    let nextPt = offsetLatLonMeters(node.lat, node.lon, stepMeters, randomBearing);

    // Mantiene un margen razonable alrededor de tu posición para no perderse lejos
    const distFromPlayer = distanceMeters(state.lat, state.lon, nextPt.lat, nextPt.lon);
    if (distFromPlayer > maxLeashRadius) {
      const bearingBackToPlayer = bearingDegrees(node.lat, node.lon, state.lat, state.lon);
      nextPt = offsetLatLonMeters(node.lat, node.lon, Math.min(stepMeters, distFromPlayer - maxLeashRadius * 0.8), bearingBackToPlayer);
    }

    node.lat = nextPt.lat;
    node.lon = nextPt.lon;
    movedAny = true;
  }

  if (movedAny) {
    renderChests();
    updateHud();
  }
}

function clearPokestopTimer() {
  if (activePokestopTimer) {
    clearTimeout(activePokestopTimer);
    activePokestopTimer = null;
  }
}

function triggerSecretEgg(eggId, label, bonusBerries = 0) {
  if (!Array.isArray(state.secretEggsFound)) state.secretEggsFound = [];
  const isFirstTime = !state.secretEggsFound.includes(eggId);
  if (isFirstTime) {
    state.secretEggsFound.push(eggId);
    if (bonusBerries > 0) state.berries += bonusBerries;
    playFeedback("open");
    saveProgress();
    updateHud();
    showToast(`🥚 ¡Easter Egg (${state.secretEggsFound.length}): ${label}${bonusBerries ? ` +${bonusBerries} 💰` : ""}!`);
    return true;
  }
  showToast(`🥚 ${label}`);
  return false;
}

function getCurrentWeatherObj() {
  return SEA_WEATHER_EVENTS.find(w => w.id === state.weatherId) || SEA_WEATHER_EVENTS[0];
}

function syncWeatherVisualEffects() {
  const weather = getCurrentWeatherObj();
  for (const w of SEA_WEATHER_EVENTS) {
    document.body.classList.toggle(`weather-${w.id}`, w.id === weather.id);
  }
  if (typeof openRadiusCircle !== "undefined" && openRadiusCircle) {
    openRadiusCircle.setRadius(getActiveOpenRadius());
    openRadiusCircle.setStyle({
      color: weather.circleColor || "#38bdf8",
      fillColor: weather.circleColor || "#38bdf8",
      fillOpacity: weather.id === "florian_fog" ? 0.16 : 0.1,
      weight: weather.id === "storm" ? 2.2 : 1.5,
      dashArray: weather.id === "florian_fog" ? "4 6" : (weather.id === "storm" ? "6 5" : null)
    });
  }
}

function getBuffDetailText(kind) {
  const weather = getCurrentWeatherObj();
  const wanted = getWantedTier();
  const titleObj = getEquippedTitleObj();
  const fruitBonuses = getDevilFruitBonuses();
  const relicBonuses = getRelicBonuses();
  const crewCount = (state.collectedCrew || []).length;
  const terrCount = (state.territories || []).length;
  const activeRadius = getActiveOpenRadius();

  if (kind === "weather") {
    return `${weather.emoji} ${weather.name} (cambia cada 15 min): ${weather.desc} · Botín x${(weather.berryMult || 1).toFixed(2)} · Frutas x${(weather.fruitDropMult || 1).toFixed(2)}`;
  }
  if (kind === "cycle") {
    const cyc = getSevenDayCycleInfo();
    return `📅 Ciclo de 7 días (Día ${cyc.dayIndexInCycle + 1}/7, inicio ${cyc.cycleStartKey}) · Racha diaria: ${state.dailyStreak}d · Racha victorias: ${state.streakCount}`;
  }
  if (kind === "title") {
    return `🏅 Título "${titleObj.title}": ${titleObj.perkText} · ${titleObj.desc}`;
  }
  if (kind === "shield") {
    const qty = state.inventory.shield || 0;
    return `🛡️ Escudo de Tripulación (x${qty}): Anula 1 derrota en minijuegos, trampas o emboscadas y evita perder racha.`;
  }
  if (kind === "magnet") {
    const qty = state.inventory.magnet || 0;
    const chg = state.magnetCharges || 0;
    return `🧲 Imán de Tesoros (en bolsa: x${qty} · cargas activas: ${chg}): Suma +35 m al alcance de apertura durante 3 encuentros.`;
  }
  if (kind === "rum") {
    return `🍶 Sake de Binks (${state.doubleLootCharges} victoria(s) restantes): Duplica (x2) las Berries obtenidas al ganar.`;
  }
  if (kind === "frenzy") {
    return `🍖 Cebo de Marea Salvaje (${state.frenzyCharges} victoria(s) restantes): +20% Berries extra en tus próximas victorias.`;
  }
  if (kind === "local_radar") {
    const active = state.localRadarActiveUntil && Date.now() < state.localRadarActiveUntil;
    return `📡 Radar Local de Caleta (${active ? "ACTIVO" : "en bolsa: x" + (state.inventory.local_radar || 0)}): Mantén pulsado un punto del mapa para escanear 95 m y recoger tesoros dentro de ese radio.`;
  }
  if (kind === "loot_up") {
    return `⚓ Mejora de Capitán: +${state.lootBonusPct}% de Berries base permanentes.`;
  }
  if (kind === "territories") {
    return `🏴‍☠️ Territorios (${terrCount}): Se conquistan solo ganando a enemigos, dan tributo 1 vez al día estando en la zona y amplían tu alcance si estás dentro.`;
  }
  return `📏 Alcance actual: ${activeRadius} m · Wanted: ${wanted.title} (x${(wanted.lootMult || 1).toFixed(2)}) · Tripulación: ${crewCount} · Frutas: ${fruitBonuses.ownedCount} · Reliquias: ${relicBonuses.ownedCount}`;
}

function getActiveBuffSummaryList() {
  const weather = getCurrentWeatherObj();
  const wanted = getWantedTier();
  const titleObj = getEquippedTitleObj();
  const fruitBonuses = getDevilFruitBonuses();
  const relicBonuses = getRelicBonuses();
  const crewCount = (state.collectedCrew || []).length;
  const terrCount = (state.territories || []).length;
  const activeRadius = getActiveOpenRadius();

  const lines = [
    `🌦️ <strong>Clima (${weather.emoji} ${weather.name} · rota cada 15 min):</strong> ${weather.desc} · Botín x${(weather.berryMult || 1).toFixed(2)} · Frutas x${(weather.fruitDropMult || 1).toFixed(2)} · Riesgo x${(weather.penaltyMult || 1).toFixed(2)}`,
    `📏 <strong>Alcance actual:</strong> ${activeRadius} m (base 35 m${weather.bonusRadius ? ` ${weather.bonusRadius > 0 ? "+" : ""}${weather.bonusRadius} m clima` : ""}${state.magnetCharges > 0 ? " +35 m imán" : ""}${hasCrewPerk("nami_log") ? " +4 m Nami" : ""}${relicBonuses.radiusBonus ? ` +${relicBonuses.radiusBonus} m reliquias` : ""}${getTerritoryReachBonus() ? " +22 m en territorio" : ""})`,
    `🏅 <strong>Título (${titleObj.title}):</strong> ${titleObj.perkText} · ${titleObj.desc}`,
    `👑 <strong>Wanted (${wanted.emoji} ${wanted.title} · Nv.${wanted.level}):</strong> Recompensa ${(wanted.bounty || 0).toLocaleString("es-ES")} · Botín x${(wanted.lootMult || 1).toFixed(2)} · Riesgo x${(wanted.penaltyMult || 1).toFixed(2)}`
  ];

  if (state.doubleLootCharges > 0) {
    lines.push(`🍶 <strong>Sake de Binks:</strong> x2 Berries en ${state.doubleLootCharges} victoria(s) restante(s).`);
  }
  if (state.frenzyCharges > 0) {
    lines.push(`🍖 <strong>Cebo de Marea Salvaje:</strong> +20% Berries en ${state.frenzyCharges} victoria(s) restante(s).`);
  }
  if (state.magnetCharges > 0) {
    lines.push(`🧲 <strong>Imán de Tesoros:</strong> +35 m de alcance en ${state.magnetCharges} encuentro(s) restante(s).`);
  }
  if (state.localRadarActiveUntil && Date.now() < state.localRadarActiveUntil) {
    lines.push(`📡 <strong>Radar Local de Caleta:</strong> Activo. Mantén pulsado un punto del mapa para escanear 95 m.`);
  }
  if (state.lootBonusPct > 0) {
    lines.push(`⚓ <strong>Mejora de Capitán:</strong> +${state.lootBonusPct}% Berries base.`);
  }
  if (crewCount > 0) {
    lines.push(`🏴‍☠️ <strong>Tripulación (${crewCount}):</strong> +${Math.min(20, crewCount * 2)}% botín por emblemas + bonos de rol activos.`);
  }
  if (fruitBonuses.ownedCount > 0) {
    lines.push(`🍎 <strong>Frutas (${fruitBonuses.ownedCount}):</strong> +${fruitBonuses.lootBonusPct}% botín · -${fruitBonuses.penaltyReductionPct}% riesgo · Frutas x${fruitBonuses.fruitDropBoost.toFixed(2)}.`);
  }
  if (relicBonuses.ownedCount > 0) {
    lines.push(`🏺 <strong>Reliquias (${relicBonuses.ownedCount}):</strong> +${relicBonuses.lootBonusPct}% botín · -${relicBonuses.penaltyReductionPct}% riesgo.`);
  }
  if (terrCount > 0) {
    const protectedCount = (state.openedRecord || []).filter(m => m.pinned || m.highlight).length;
    lines.push(`🏝️ <strong>Zonas y recuerdos:</strong> ${terrCount} territorio(s) conquistado(s) · +${Math.min(15, Math.floor(protectedCount / 2))}% botín por recuerdos fijados/destacados.`);
  }
  return lines;
}

function showWantedAndProfileSheet() {
  const titleObj = getEquippedTitleObj();
  const wanted = getWantedTier();
  const lowerCost = getLowerProfileCost();
  const canLower = state.wantedScore > 0;
  const buffLines = getActiveBuffSummaryList();

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">🏴‍☠️ Wanted y Perfil</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-row" style="border-color:rgba(251,191,36,0.45);background:rgba(251,191,36,0.08);">
      <div>
        <div class="card-title">${wanted.emoji} ${wanted.title} (Nivel ${wanted.level} · ${state.wantedScore} pts)</div>
        <div class="card-sub">Recompensa: <strong>${(wanted.bounty || 0).toLocaleString("es-ES")}</strong> · Botín <strong>x${(wanted.lootMult || 1).toFixed(2)}</strong> · Riesgo <strong>x${(wanted.penaltyMult || 1).toFixed(2)}</strong></div>
        <div class="card-sub">Título equipado: <strong>"${titleObj.title}"</strong> · ${titleObj.perkText}</div>
      </div>
      <span class="badge badge-gold">Nv.${wanted.level}</span>
    </div>
    <div class="card-row" style="border-color:rgba(125,211,252,0.35);background:rgba(15,23,42,0.75);">
      <div>
        <div class="card-title">🕶️ Bajar perfil de Wanted</div>
        <div class="card-sub">${canLower ? `Reduce -2 pts de Wanted y suaviza el riesgo de enemigos/emboscadas. Coste escalado: <strong>${lowerCost} 💰</strong>.` : "Ya tienes 0 puntos de Wanted (perfil mínimo)."}</div>
      </div>
      <button class="btn-gold" ${(!canLower || state.berries < lowerCost) ? "disabled" : ""} onclick="lowerWantedProfile()">Bajar (${lowerCost}💰)</button>
    </div>
    <div class="section-label">Bufos y efectos activos</div>
    ${buffLines.map(line => `<div class="card-row"><div class="card-sub" style="color:var(--text);margin:0;">${line}</div></div>`).join("")}
    <div class="control-row">
      <button class="btn-secondary" onclick="closeSheet(); document.querySelector('.dock-btn[data-tab=bag]')?.click();">Ver equipo y títulos</button>
      <button class="btn-gold" onclick="closeSheet()">Cerrar</button>
    </div>
  `);
}

function showMapPointBuffsSheet(lat, lon) {
  const weather = getCurrentWeatherObj();
  const placeInfo = resolvePlaceLabel(lat, lon, state.customLandmarks, state.territories);
  const distToPlayer = Math.round(distanceMeters(state.lat, state.lon, lat, lon));
  const activeRadius = getActiveOpenRadius();
  const inReach = distToPlayer <= activeRadius;
  const nearTerr = (state.territories || []).find(
    t => typeof t.lat === "number" && typeof t.lon === "number" && distanceMeters(lat, lon, t.lat, t.lon) <= (t.radius || getTerritoryRadiusForLevel(t.level || 1))
  );
  const buffLines = getActiveBuffSummaryList();

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">🗺️ Bufos en el mapa</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-row">
      <div>
        <div class="card-title">📌 ${placeInfo.placeName}</div>
        <div class="card-sub">🌐 ${placeInfo.coordsText} · A <strong>${distToPlayer} m</strong> de ti · Alcance: <strong>${activeRadius} m</strong> (${inReach ? "✅ Dentro del radio" : "⏳ Fuera del radio"})</div>
        ${nearTerr ? `<div class="card-sub" style="color:#6ee7b7;">🏴‍☠️ Dentro de <strong>${nearTerr.customName?.trim() || nearTerr.name}</strong> (Nv.${nearTerr.level || 1}, +${nearTerr.income || 25} Berries de tributo)</div>` : ""}
      </div>
      <span class="badge badge-gold">${weather.emoji} ${weather.name}</span>
    </div>
    <div class="section-label">Efectos activos que aplican aquí</div>
    ${buffLines.map(line => `<div class="card-row"><div class="card-sub" style="color:var(--text);margin:0;">${line}</div></div>`).join("")}
    <div class="control-row">
      <button class="btn-gold" onclick="closeSheet()">Cerrar</button>
    </div>
  `);
}

// ==========================================
// 2. GESTIÓN DEL PINCHO / AVISO GPS Y MARCADORES
// ==========================================
function updateGpsWarningBanner() {
  const banner = document.getElementById("gpsWarningBanner");
  const textEl = document.getElementById("gpsWarningText");
  if (!banner || !textEl) return;
  const msg = String(state.gpsWarningText || "").trim();
  if (msg) {
    textEl.textContent = msg;
    banner.classList.add("show");
    banner.classList.remove("is-hidden");
    banner.style.display = "";
    banner.style.visibility = "visible";
    banner.style.opacity = "1";
    document.body.classList.add("has-gps-warning");
  } else {
    textEl.textContent = "";
    banner.classList.remove("show");
    document.body.classList.remove("has-gps-warning");
  }
}

function setGpsWarning(msg = "") {
  const nextMsg = String(msg || "").trim();
  if (state.gpsWarningText === nextMsg) {
    updateGpsWarningBanner();
    return;
  }
  state.gpsWarningText = nextMsg;
  updateGpsWarningBanner();
}

function equipTitleById(titleId) {
  const def = UNIFIED_TITLES_AND_ACHIEVEMENTS.find(t => t.id === titleId);
  if (!def || !def.check(state)) {
    showToast("Ese título aún está bloqueado");
    return;
  }
  state.equippedTitleId = def.id;
  saveProgress();
  updateHud();
  renderInventorySheet();
  showToast(`🏅 Título equipado: "${def.title}"`);
}

function isPointerUnlocked(styleId) {
  if (styleId === "compass_gold") return true;
  const unlocked = Array.isArray(state.unlockedPointerIds) ? state.unlockedPointerIds : ["compass_gold"];
  return unlocked.includes(styleId);
}

function tryUnlockPointerFromTreasure(chest) {
  if (!chest || chest.rarity?.kind === "enemy") return "";
  if (!Array.isArray(state.unlockedPointerIds)) state.unlockedPointerIds = ["compass_gold"];
  const candidates = GPS_POINTER_STYLES.filter(ps => !ps.starter && !isPointerUnlocked(ps.id));
  if (!candidates.length) return "";

  const rarityBoost = chest.rarity?.id === "cursed" ? 1.45 : (chest.rarity?.id === "gold" ? 1.3 : (chest.rarity?.id === "silver" ? 1.05 : 0.85));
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

function setGpsPointerStyle(styleId) {
  const st = GPS_POINTER_STYLES.find(p => p.id === styleId);
  if (!st) return;
  if (!isPointerUnlocked(st.id)) {
    showToast("🔒 Este puntero se desbloquea encontrando tesoros en el mapa");
    return;
  }
  state.pointerStyleId = st.id;
  applyPointerVisualStyle();
  saveProgress();
  updateHud();
  renderConfigSheet();
  showToast(`${st.emoji} Puntero GPS: ${st.name}`);
}

function applyPointerVisualStyle() {
  const st = getActivePointerStyle();
  const markerRoot = typeof playerMarker !== "undefined" && playerMarker ? playerMarker.getElement() : null;
  const el = markerRoot?.querySelector(".player-marker");
  if (el) {
    el.style.setProperty("--pointer-color", st.color);
    el.style.setProperty("--pointer-glow", st.glow);
    el.style.setProperty("--pointer-ring", st.ringColor || "#ffffff");
    el.className = `player-marker shape-${st.shape || "circle"}`;
    el.innerHTML = `<span>${st.emoji}</span>`;
  }
  const arrowEl = document.getElementById("compassArrow");
  if (arrowEl) {
    arrowEl.style.color = st.color;
  }
}

function unlockFunnyAchievement(achId) {
  if (!Array.isArray(state.unlockedFunnyIds)) state.unlockedFunnyIds = [];
  if (state.unlockedFunnyIds.includes(achId)) return;
  const def = FUNNY_ACHIEVEMENTS.find(a => a.id === achId);
  if (!def) return;
  state.unlockedFunnyIds.push(achId);
  const matchingTitle = UNIFIED_TITLES_AND_ACHIEVEMENTS.find(t => t.id.endsWith(achId.replace("fa_", "")));
  if (matchingTitle && (!state.equippedTitleId || state.equippedTitleId === "ut_grumete")) {
    state.equippedTitleId = matchingTitle.id;
  }
  playFeedback("open");
  showToast(`🤪 ¡Logro y título desbloqueados: ${def.title}!`);
}

function checkEasterEggs(contextEvent = "tick") {
  const now = new Date();
  const hour = now.getHours();
  if (state.berries === 56 && state.lastEasterKey !== "berries_56") {
    state.lastEasterKey = "berries_56";
    showToast("👒 ¡56 Berries exactos! Gomu Gomu no... ¡suerte de capitán!");
  } else if (state.streakCount === 5 && state.lastEasterKey !== "streak_5") {
    state.lastEasterKey = "streak_5";
    showToast("🔥 ¡5 victorias seguidas! Hasta la Marina anda mirando el reloj.");
  } else if (contextEvent === "open" && (hour >= 1 && hour <= 5) && state.lastEasterKey !== "night_owl") {
    state.lastEasterKey = "night_owl";
    showToast("🦉 Turno de madrugada: los vigías del mar se han quedado dormidos.");
  }
}

async function triggerBusterCall() {
  const now = Date.now();
  state.busterCallUntil = now + 4 * 60 * 1000;
  for (let i = 0; i < 2; i++) {
    const pt = await pickLandPointAround(state.lat, state.lon, 65, 220);
    const enc = pickEncounter("enemy");
    state.chests.unshift({
      id: `buster_${now}_${i}`,
      title: `🚨 Buster Call: ${enc.name}`,
      lat: pt.lat,
      lon: pt.lon,
      rarity: { ...enc, mult: enc.mult * 1.25, penalty: Math.round(enc.penalty * 1.25) },
      opened: false,
      isBusterCall: true
    });
  }
  state.chests = state.chests.slice(0, MAX_ACTIVE_NODES);
  renderChests();
  updateHud();
  saveProgress();
  playFeedback("trap");
  showToast("🚨 ¡BUSTER CALL ALEATORIO! ¡2 patrullas extra con botín x1.25 durante 4 min!");
}

function maybeTriggerRandomBusterCall() {
  const now = Date.now();
  if (state.busterCallUntil && now < state.busterCallUntil) return;
  if (now - lastRandomBusterCallAt < BUSTER_CALL_COOLDOWN_MS) return;
  if (Math.random() < 0.16) {
    lastRandomBusterCallAt = now;
    triggerBusterCall();
  }
}

function triggerDenDenMushiFlash() {
  if (state.flashBounty && Date.now() < state.flashBounty.expiresAt && !state.flashBounty.completed) {
    return;
  }
  const tpl = FLASH_BOUNTY_TEMPLATES[Math.floor(Math.random() * FLASH_BOUNTY_TEMPLATES.length)];
  state.flashBounty = {
    id: tpl.id,
    title: tpl.title,
    desc: tpl.desc,
    target: tpl.target,
    progress: 0,
    reward: tpl.reward,
    kind: tpl.kind,
    expiresAt: Date.now() + tpl.durationMs,
    completed: false
  };
  playFeedback("ping");
  saveProgress();
  showToast(`📞 ¡Puru puru puru! Encargo aleatorio (3 min): ${tpl.desc} (+${tpl.reward} 💰)`);
}

function tryCollectDevilFruit(chest) {
  if (!Array.isArray(state.devilFruits)) state.devilFruits = [];
  const isEnemy = chest.rarity.kind === "enemy";
  const sourceKey = isEnemy ? "enemy" : chest.rarity.id;
  const eligible = DEVIL_FRUIT_CATALOG.filter(f => f.sources.includes(sourceKey));
  if (!eligible.length) return "";

  const weatherObjDrop = getCurrentWeatherObj();
  const weatherBoost = weatherObjDrop.fruitDropMult || 1.0;
  const fruitBonuses = getDevilFruitBonuses(chest);
  const picked = eligible[Math.floor(Math.random() * eligible.length)];
  const roll = Math.random();
  if (roll > Math.min(0.68, picked.chance * weatherBoost * fruitBonuses.fruitDropBoost)) return "";

  const existing = state.devilFruits.find(d => d.id === picked.id);
  if (!existing) {
    state.devilFruits.unshift({
      id: picked.id,
      count: 1,
      awakened: false,
      foundAt: Date.now(),
      fromLabel: chest.title
    });
    if (state.devilFruits.length >= 5) unlockFunnyAchievement("fa_fruit_collector");
    return ` · 🍎 ¡Fruta del Diablo: ${picked.emoji} ${picked.name}!`;
  }
  existing.count = (existing.count || 1) + 1;
  if (existing.count >= 2 && !existing.awakened) {
    existing.awakened = true;
    return ` · ✨ ¡${picked.name} DESPERTADA!`;
  }
  return ` · 🍎 +1 ${picked.name} (x${existing.count})`;
}

function cancelMinigame() {
  clearActiveMinigame();
  clearPokestopTimer();
  state.allInStake = 0;
  closeSheet();
  showToast("Encuentro aplazado (sigue en el mapa)");
}

function playFeedback(type = "ping") {
  if (!state.soundFeedback) return;
  try {
    if ("vibrate" in navigator) {
      if (type === "open") navigator.vibrate([40, 30, 70]);
      else if (type === "trap") navigator.vibrate([120, 50, 120]);
      else navigator.vibrate(35);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = playFeedback._ctx || (playFeedback._ctx = new AudioCtx());
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === "open") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === "trap") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "weather") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.2);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  } catch (_) {}
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

const map = L.map("map", { zoomControl: false }).setView([state.lat, state.lon], 16);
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
const playerMarker = L.marker([state.lat, state.lon], { icon: playerIcon, interactive: false }).addTo(map);

const openRadiusCircle = L.circle([state.lat, state.lon], {
  radius: getActiveOpenRadius(),
  color: "#38bdf8",
  fillColor: "#38bdf8",
  fillOpacity: 0.1,
  weight: 1.5,
  interactive: false
}).addTo(map);

const accuracyCircle = L.circle([state.lat, state.lon], {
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
const chestLayerGroup = L.layerGroup().addTo(map);
const localRadarLayerGroup = L.layerGroup().addTo(map);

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
    const ll = map.containerPointToLatLng([t.clientX - map.getContainer().getBoundingClientRect().left, t.clientY - map.getContainer().getBoundingClientRect().top]);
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

function handleMapLongPress(lat, lon) {
  const radarActive = Boolean(state.localRadarActiveUntil && Date.now() < state.localRadarActiveUntil);
  if (!radarActive) {
    showToast("📡 Mantener pulsado en el mapa requiere tener activo el Radar Local de Caleta (comprable en Tienda/Equipo)");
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
    c => !c.opened && c.rarity?.kind !== "enemy" && distanceMeters(lat, lon, c.lat, c.lon) <= 95
  );
  if (!nearbyTreasures.length) {
    showToast("📡 Escaneo local (95 m): no hay tesoros dentro de este radio");
    return;
  }

  const rowsHtml = nearbyTreasures.map(c => {
    const d = Math.round(distanceMeters(lat, lon, c.lat, c.lon));
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${c.rarity.emoji} ${c.title}</div>
          <div class="card-sub">${c.rarity.name} · A ${d} m del centro del radar</div>
        </div>
        <button class="btn-gold" onclick="collectTreasureFromLocalRadar('${c.id}')">Recoger</button>
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">📡 Radar Local de Caleta (95 m)</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Tesoros detectados dentro del radio de 95 m: <strong>${nearbyTreasures.length}</strong>
    </div>
    ${rowsHtml}
  `);
}

function collectTreasureFromLocalRadar(chestId) {
  const chest = (state.chests || []).find(c => c.id === chestId && !c.opened);
  if (!chest) return;
  closeSheet();
  finalizeEncounter(chest, true, "Recogido mediante Radar Local");
}

function renderDailyRoute() {
  if (!state.showDailyRoute) {
    dailyRouteLine.setLatLngs([]);
    return;
  }
  const todayKey = getLocalDayKey();
  if (state.dailyRouteDay !== todayKey) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
  }
  const pts = (state.dailyRoutePoints || []).filter(p => typeof p.lat === "number" && typeof p.lon === "number");
  dailyRouteLine.setLatLngs(pts.map(p => [p.lat, p.lon]));
}

function recordDailyRoutePoint(lat, lon) {
  const todayKey = getLocalDayKey();
  if (state.dailyRouteDay !== todayKey) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
  }
  if (!Array.isArray(state.dailyRoutePoints)) state.dailyRoutePoints = [];
  const last = state.dailyRoutePoints[state.dailyRoutePoints.length - 1];
  if (!last || distanceMeters(last.lat, last.lon, lat, lon) >= 6) {
    state.dailyRoutePoints.push({ lat, lon, at: Date.now() });
    if (state.dailyRoutePoints.length > 600) {
      state.dailyRoutePoints = state.dailyRoutePoints.slice(-600);
    }
  }
  renderDailyRoute();
}

function openClassicRadarModal() {
  const openItems = (state.chests || []).filter(c => !c.opened).map(c => ({
    id: c.id,
    kind: c.rarity?.kind === "enemy" ? "Enemigo" : "Tesoro",
    glyph: c.chainMeta ? "🗺️" : c.rarity.emoji,
    title: c.title,
    sub: c.rarity.name,
    lat: c.lat,
    lon: c.lon,
    dist: Math.round(distanceMeters(state.lat, state.lon, c.lat, c.lon)),
    selectAction: `selectRadarTarget('${c.id}', ${c.lat}, ${c.lon})`
  }));

  const stopItems = (state.supplyPosts || []).map(p => ({
    id: p.id,
    kind: "Encuentro / Faro",
    glyph: p.emoji || "⚓",
    title: p.name,
    sub: "Punto de encuentro y suministros",
    lat: p.lat,
    lon: p.lon,
    dist: Math.round(distanceMeters(state.lat, state.lon, p.lat, p.lon)),
    selectAction: `selectRadarStop('${p.id}', ${p.lat}, ${p.lon})`
  }));

  const all = [...openItems, ...stopItems].sort((a, b) => a.dist - b.dist);

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">📡 Radar Clásico (${all.length})</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Tesoros, enemigos y puntos de encuentro ordenados por distancia:
    </div>
    ${all.length
      ? all.map(item => `
          <div class="card-row">
            <div>
              <div class="card-title">${item.glyph} ${item.title} <span class="badge badge-silver">${item.kind}</span></div>
              <div class="card-sub">${item.sub} · Distancia: <strong>${item.dist} m</strong></div>
            </div>
            <button class="btn-gold" onclick="${item.selectAction}">Seleccionar</button>
          </div>
        `).join("")
      : `<p class="card-sub">No hay objetivos ni encuentros activos ahora mismo.</p>`
    }
  `);
}

function selectRadarTarget(chestId, lat, lon) {
  state.selectedChestId = chestId;
  saveProgress();
  updateHud();
  closeSheet();
  map.setView([lat, lon], 17);
  showToast("🎯 Objetivo seleccionado en el Log Pose");
}

function selectRadarStop(postId, lat, lon) {
  closeSheet();
  map.setView([lat, lon], 17);
  openSupplyPostModal(postId);
}

let showMemoryPins = true;
let memoryFilterMode = "all";

function formatRemainingMs(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${min}:${String(remSec).padStart(2, "0")}`;
}

function getSupplyRemainingMs(post) {
  if (!post || !post.lastSpinAt) return 0;
  return Math.max(0, SUPPLY_COOLDOWN_MS - (Date.now() - post.lastSpinAt));
}

async function ensureSupplyPostsAround(lat, lon) {
  const existing = state.supplyPosts || [];
  const nearbyCount = existing.filter(p => distanceMeters(lat, lon, p.lat, p.lon) < 950).length;
  if (nearbyCount >= 3) {
    renderSupplyPosts();
    return;
  }

  let osmStops = [];
  try {
    osmStops = await fetchShopStopCandidates(lat, lon, 950);
  } catch (_) {
    osmStops = [];
  }
  const fallbackNames = ["Faro de Avituallamiento", "Muelle de Suministros", "Atalaya del Grand Line", "Puesto de Logística"];
  const toCreate = 3 - nearbyCount;

  for (let i = 0; i < toCreate; i++) {
    const candidate = osmStops[i];
    if (candidate) {
      existing.unshift({
        id: `post_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: candidate.name,
        lat: candidate.lat,
        lon: candidate.lon,
        stopKind: candidate.stopKind || "pizza",
        emoji: candidate.emoji || "🍕",
        lastSpinAt: 0
      });
    } else {
      const pt = randomPointAround(lat, lon, 90, 340);
      existing.unshift({
        id: `post_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: `${fallbackNames[(existing.length + i) % fallbackNames.length]} #${existing.length + i + 1}`,
        lat: pt.lat,
        lon: pt.lon,
        stopKind: "harbor",
        emoji: "⚓",
        lastSpinAt: 0
      });
    }
  }
  state.supplyPosts = existing.slice(0, 24);
  saveProgress();
  renderSupplyPosts();
}

function getStopEggBonus(post) {
  const low = String(post?.name || "").toLowerCase();
  if (post?.stopKind === "pizza" || low.includes("pizzer") || low.includes("pizza")) {
    return {
      eggId: "stop_meat_feast",
      label: "¡Carne en hueso para Luffy! Festín de pizzería",
      bonusBerries: 25
    };
  }
  if (post?.stopKind === "hairdresser" || low.includes("peluquer")) {
    return {
      eggId: "stop_sanji_haircut",
      label: "¡Peinado de gala para Sanji! Estilo impecable en la peluquería",
      bonusBerries: 20
    };
  }
  if (post?.stopKind === "supermarket" || low.includes("supermercado")) {
    return {
      eggId: "stop_nami_sale",
      label: "¡Nami encontró una oferta flash en el supermercado!",
      bonusBerries: 22
    };
  }
  return null;
}

function spinSupplyPost(postId) {
  const post = (state.supplyPosts || []).find(p => p.id === postId);
  if (!post) return;
  const dist = distanceMeters(state.lat, state.lon, post.lat, post.lon);
  const openRadius = getActiveOpenRadius() + 15;
  if (dist > openRadius) {
    showToast(`Acércate a la parada (${Math.round(dist)} m / máx. ${openRadius} m)`);
    return;
  }
  const rem = getSupplyRemainingMs(post);
  if (rem > 0) {
    showToast(`Parada en enfriamiento · Vuelve en ${formatRemainingMs(rem)}`);
    return;
  }

  const arena = document.getElementById("pokestopArena");
  const medallion = document.getElementById("pokestopMedallion");
  const subEl = document.getElementById("pokestopSub");
  const sparklesEl = document.getElementById("pokestopSparkles");
  const resultEl = document.getElementById("pokestopResult");

  if (!medallion || medallion.dataset.spinning === "1") return;
  medallion.dataset.spinning = "1";
  clearPokestopTimer();

  if (arena) arena.classList.add("spinning");
  medallion.classList.remove("is-pop");
  medallion.classList.add("is-spinning");
  if (subEl) subEl.textContent = "GIRANDO...";
  if (sparklesEl) {
    sparklesEl.classList.remove("burst");
    sparklesEl.textContent = "✦ 🪙 ✨ 🌊 ✦";
  }
  if (resultEl) resultEl.innerHTML = `<span class="card-sub">Soltando botín de la parada...</span>`;
  playFeedback("ping");

  activePokestopTimer = setTimeout(() => {
    activePokestopTimer = null;
    post.lastSpinAt = Date.now();
    state.postsSpunToday = (state.postsSpunToday || 0) + 1;
    const sanjiBonus = hasCrewPerk("sanji_sake") ? 15 : 0;
    const relicPostBonus = getRelicBonuses().postBonus || 0;
    const eggBonus = getStopEggBonus(post);
    const extraEggBerries = eggBonus && !(state.secretEggsFound || []).includes(eggBonus.eggId) ? eggBonus.bonusBerries : 0;
    const berriesGain = 40 + Math.floor(Math.random() * 30) + sanjiBonus + relicPostBonus + extraEggBerries;
    state.berries += berriesGain;

    let itemMsg = "";
    let itemEmoji = "💰";
    const roll = Math.random();
    if (roll < 0.45) {
      state.inventory.magnet = (state.inventory.magnet || 0) + 1;
      itemMsg = " + 🧲 Imán";
      itemEmoji = "🧲";
    } else if (roll < 0.85) {
      state.inventory.rum = (state.inventory.rum || 0) + 1;
      itemMsg = " + 🍶 Sake";
      itemEmoji = "🍶";
    } else {
      state.inventory.shield = (state.inventory.shield || 0) + 1;
      itemMsg = " + 🛡️ Escudo";
      itemEmoji = "🛡️";
    }

    if (eggBonus) {
      triggerSecretEgg(eggBonus.eggId, eggBonus.label, 0);
    }

    updateMissionProgress(null, false, false);
    playFeedback("open");
    saveProgress();
    updateHud();
    renderSupplyPosts();

    if (arena) arena.classList.remove("spinning");
    if (medallion) {
      medallion.dataset.spinning = "0";
      medallion.classList.remove("is-spinning");
      medallion.classList.add("is-pop");
      const glyphEl = medallion.querySelector(".med-glyph");
      if (glyphEl) glyphEl.textContent = itemEmoji;
    }
    if (subEl) subEl.textContent = "LISTO (15m)";
    if (sparklesEl) {
      sparklesEl.classList.add("burst");
      sparklesEl.textContent = `💰 +${berriesGain}${itemMsg}`;
    }
    if (resultEl) {
      resultEl.innerHTML = `
        <div class="card-title" style="color:#6ee7b7;">¡Botín recogido: +${berriesGain} Berries${itemMsg}!</div>
        <div class="card-sub">Enfriamiento de 15 min activado · ${eggBonus ? `🥚 ${eggBonus.label}` : "Parada girada al estilo Poképarada"}</div>
      `;
    }
    showToast(`⚓ ${post.name}: +${berriesGain} Berries${itemMsg}`);
  }, 1150);
}

function openSupplyPostModal(postId) {
  const post = (state.supplyPosts || []).find(p => p.id === postId);
  if (!post) return;
  clearPokestopTimer();
  const d = Math.round(distanceMeters(state.lat, state.lon, post.lat, post.lon));
  const openRadius = getActiveOpenRadius() + 15;
  const inReach = d <= openRadius;
  const rem = getSupplyRemainingMs(post);
  const ready = rem <= 0;
  const glyph = post.emoji || "⚓";

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">${glyph} ${post.name}</h3>
      <button class="close-btn" onclick="cancelMinigame()">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Distancia: <strong>${d} m</strong> (alcance: ${openRadius} m) · ${ready ? "✅ Lista para girar" : `⏳ Enfriamiento: ${formatRemainingMs(rem)}`}
    </div>
    <div class="pokestop-arena" id="pokestopArena">
      <div class="pokestop-halo"></div>
      <div class="pokestop-sparkles" id="pokestopSparkles">${ready ? "✦ ⚓ ✨" : "⏳ 15:00"}</div>
      <div class="pokestop-medallion" id="pokestopMedallion" data-spinning="0" onclick="${ready && inReach ? `spinSupplyPost('${post.id}')` : ""}">
        <span class="med-glyph">${ready ? glyph : "⏳"}</span>
        <span class="med-sub" id="pokestopSub">${!inReach ? "LEJOS" : (ready ? "TOCA / GIRA" : formatRemainingMs(rem))}</span>
      </div>
      <div id="pokestopResult">
        <div class="card-sub">${!inReach ? `Acércate a menos de ${openRadius} m para hacer girar esta parada.` : (ready ? "Pulsa el medallón para girarlo y soltar el botín." : `Vuelve en ${formatRemainingMs(rem)} para recoger suministros.`)}</div>
      </div>
    </div>
    <div class="control-row">
      <button class="btn-gold" style="flex:1;" ${(!ready || !inReach) ? "disabled" : ""} onclick="spinSupplyPost('${post.id}')">${!inReach ? `Acércate (${d} m)` : (ready ? "🎡 Girar medallón" : `Enfriamiento (${formatRemainingMs(rem)})`)}</button>
      <button class="btn-secondary" onclick="closeSheet()">Cerrar</button>
    </div>
  `);
}

function renderSupplyPosts() {
  supplyLayerGroup.clearLayers();
  for (const post of state.supplyPosts || []) {
    const rem = getSupplyRemainingMs(post);
    const ready = rem <= 0;
    const stopGlyph = post.emoji || "⚓";
    const icon = L.divIcon({
      className: "",
      html: `<div class="chest-marker" style="background:${ready ? "rgba(14,165,233,0.9)" : "rgba(71,85,105,0.75)"};border-color:${ready ? "#7dd3fc" : "#94a3b8"};">${ready ? stopGlyph : "⏳"}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    const m = L.marker([post.lat, post.lon], { icon }).addTo(supplyLayerGroup);
    m.on("click", e => {
      L.DomEvent.stopPropagation(e);
      openSupplyPostModal(post.id);
    });
  }
}

function tryCatchCrewMember(chest) {
  if (!Array.isArray(state.collectedCrew)) state.collectedCrew = [];
  const isEnemy = chest.rarity.kind === "enemy";
  const isRareOrBetter = chest.rarity.id === "gold" || chest.rarity.id === "cursed" || chest.chainMeta?.isFinal;
  const catchChance = isEnemy ? 0.30 : (isRareOrBetter ? 0.40 : 0.18);
  if (Math.random() > catchChance) return "";

  const pool = CREW_DEX_POOL;
  const unowned = pool.filter(c => !state.collectedCrew.some(owned => owned.id === c.id));
  const candidate = unowned.length
    ? unowned[Math.floor(Math.random() * unowned.length)]
    : pool[Math.floor(Math.random() * pool.length)];

  const shiny = Math.random() < 0.14;
  const existing = state.collectedCrew.find(c => c.id === candidate.id);
  if (!existing) {
    state.collectedCrew.unshift({
      id: candidate.id,
      shiny,
      caughtAt: Date.now()
    });
    return ` · ¡Nuevo en Compendio: ${shiny ? "✨ " : ""}${candidate.name}!`;
  }
  if (shiny && !existing.shiny) {
    existing.shiny = true;
    return ` · ¡Versión ✨ Despertar de ${candidate.name}!`;
  }
  return "";
}

function claimSevenDayReward(dayKey) {
  syncDailyTracker();
  const cyc = getSevenDayCycleInfo();
  const targetDay = cyc.days.find(d => d.dayKey === dayKey);
  if (!targetDay || !targetDay.isToday) {
    showToast("Solo puedes reclamar el día actual del ciclo de 7 días");
    return;
  }
  if (targetDay.claimed) {
    showToast("Ya reclamaste la recompensa de hoy en el ciclo");
    return;
  }
  if (!Array.isArray(state.sevenDayClaimedKeys)) state.sevenDayClaimedKeys = [];
  state.sevenDayClaimedKeys.push(dayKey);
  state.dailyBonusClaimedDay = dayKey;
  state.berries += targetDay.reward;
  playFeedback("open");
  saveProgress();
  updateHud();
  renderMissionsSheet();
  showToast(`📅 ¡Día ${targetDay.dayNum}/7 reclamado! +${targetDay.reward} Berries`);
}

function togglePinMemory(idx) {
  const list = state.openedRecord || [];
  if (!list[idx]) return;
  list[idx].pinned = !list[idx].pinned;
  state.openedRecord = pruneMemoriesSmart(list);
  saveProgress();
  renderMemories();
  renderInventorySheet();
  showToast(list[idx].pinned ? "📌 Recuerdo fijado (protegido)" : "Recuerdo desfijado");
}

function formatMemoryCoords(lat, lon) {
  if (typeof lat !== "number" || typeof lon !== "number") return "Sin coordenadas guardadas";
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

function getMemoryPlaceText(item) {
  if (!item) return "Sin ubicación";
  if (item.placeName) return item.placeName;
  if (item.highlightName) return item.highlightName;
  if (typeof item.lat === "number" && typeof item.lon === "number") {
    return resolvePlaceLabel(item.lat, item.lon, state.customLandmarks, state.territories).placeName;
  }
  return "Sin ubicación";
}

function getFilteredMemories() {
  const list = state.openedRecord || [];
  if (memoryFilterMode === "pinned") return list.filter(x => Boolean(x.pinned));
  if (memoryFilterMode === "landmark") return list.filter(x => Boolean(x.highlight || x.highlightName));
  return list;
}

function renderMemories() {
  memoryLayerGroup.clearLayers();
  if (!showMemoryPins) return;
  const list = getFilteredMemories();
  for (const item of list) {
    if (typeof item.lat !== "number" || typeof item.lon !== "number") continue;
    const whenStr = item.at
      ? new Date(item.at).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
      : "Recuerdo";
    const glowClass = item.pinned ? " pinned-glow" : (item.highlight ? " landmark-glow" : "");
    const pinGlyph = item.pinned ? "📌" : (item.highlight ? "🏛️" : "📍");
    const placeLine = `<br/><span style="color:#93c5fd;font-size:11px;">📌 ${getMemoryPlaceText(item)}</span>`;
    const coordsLine = `<br/><span style="color:#cbd5e1;font-size:10.5px;">🌐 ${formatMemoryCoords(item.lat, item.lon)}</span>`;
    const icon = L.divIcon({
      className: "",
      html: `<div class="memory-marker${glowClass}">${pinGlyph}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    L.marker([item.lat, item.lon], { icon })
      .bindPopup(`<strong>${pinGlyph} ${item.title}</strong><br/><span style="font-size:12px;">${item.rarity || "Encuentro"} · ${whenStr}</span>${placeLine}${coordsLine}`)
      .addTo(memoryLayerGroup);
  }
}

function focusMemoryLocation(idx) {
  const item = (state.openedRecord || [])[idx];
  if (!item || typeof item.lat !== "number" || typeof item.lon !== "number") {
    showToast("Este recuerdo no tiene ubicación guardada");
    return;
  }
  showMemoryPins = true;
  renderMemories();
  closeSheet();
  map.setView([item.lat, item.lon], 17);
  showToast(`📍 ${item.title} · ${getMemoryPlaceText(item)}`);
}

function getTerritoryDisplayName(t) {
  return (t?.customName && t.customName.trim()) ? t.customName.trim() : (t?.name || "Territorio");
}

function renderTerritories() {
  territoryLayerGroup.clearLayers();
  for (const t of state.territories || []) {
    if (typeof t.lat !== "number" || typeof t.lon !== "number") continue;
    const rad = t.radius || getTerritoryRadiusForLevel(t.level || 1);
    const label = getTerritoryDisplayName(t);
    const distKm = distanceMeters(state.lat, state.lon, t.lat, t.lon) / 1000;
    const distTag = distKm >= 2 ? ` · ${Math.round(distKm)} km` : "";
    L.circle([t.lat, t.lon], {
      radius: rad,
      color: "#10b981",
      fillColor: "#10b981",
      fillOpacity: 0.16,
      weight: 2,
      dashArray: "5 5",
      interactive: false
    })
      .bindTooltip(`🏴‍☠️ ${label} (Nv.${t.level || 1} · ${rad}m · +${t.income || 25} 💰)${distTag}`, { direction: "top" })
      .addTo(territoryLayerGroup);
  }
}

function claimTerritoryForEnemyChest(chest) {
  if (!chest || chest.rarity?.kind !== "enemy") return "";
  const existingIdx = (state.territories || []).findIndex(
    t => distanceMeters(t.lat, t.lon, chest.lat, chest.lon) < 95
  );
  const zoneName = `Bastión de ${chest.title}`;
  const income = 45;
  state.territoriesClaimedToday = (state.territoriesClaimedToday || 0) + 1;

  if (existingIdx >= 0) {
    const prev = state.territories[existingIdx];
    prev.level = (prev.level || 1) + 1;
    prev.income = (prev.income || 25) + 15;
    prev.radius = getTerritoryRadiusForLevel(prev.level);
    renderTerritories();
    return `Territorio reforzado Nv.${prev.level} (${prev.radius}m · +${prev.income} Berries)`;
  } else {
    state.territories.unshift({
      id: `terr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: zoneName,
      customName: "",
      lat: chest.lat,
      lon: chest.lon,
      radius: getTerritoryRadiusForLevel(1),
      level: 1,
      income,
      pendingInvestment: 0,
      lastTributeDay: null
    });
    state.territories = state.territories.slice(0, MAX_TERRITORIES);
    renderTerritories();
    return `¡Nuevo territorio conquistado: ${zoneName}!`;
  }
}

function renameTerritory(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) return;
  const input = document.getElementById(`terrNameInput_${terrId}`);
  const val = (input?.value || "").trim();
  t.customName = val;
  saveProgress();
  renderTerritories();
  updateHud();
  renderInventorySheet();
  showToast(val ? `✏️ Nombre guardado: ${val}` : "✏️ Nombre personalizado restablecido");
}

function focusTerritoryMarkerOnMap(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t || typeof t.lat !== "number" || typeof t.lon !== "number") return;
  closeSheet();
  map.setView([t.lat, t.lon], 17);
  showToast(`📍 Marcador centrado en ${getTerritoryDisplayName(t)}`);
}

function upgradeTerritory(terrId) {
  const list = state.territories || [];
  const t = list.find(x => x.id === terrId);
  if (!t) return;
  const cost = (t.level || 1) * 140;
  if (state.berries < cost) {
    showToast(`Necesitas ${cost} Berries para mejorar este territorio`);
    return;
  }
  state.berries -= cost;
  t.level = (t.level || 1) + 1;
  t.income = (t.income || 25) + 20;
  t.radius = getTerritoryRadiusForLevel(t.level);
  playFeedback("open");
  saveProgress();
  renderTerritories();
  updateHud();
  renderInventorySheet();
  showToast(`🏴‍☠️ ${getTerritoryDisplayName(t)} subió a Nv.${t.level} (${t.radius}m · +${t.income} Berries tributo)`);
}

function investInTerritoryTribute(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) return;
  const stake = 25;
  if (state.berries < stake) {
    showToast(`Necesitas ${stake} Berries para reinvertir en la zona`);
    return;
  }
  state.berries -= stake;
  const pirateAmbush = Math.random() < 0.30;
  if (pirateAmbush) {
    t.pendingInvestment = 0;
    playFeedback("trap");
    saveProgress();
    updateHud();
    renderInventorySheet();
    showToast(`🏴‍☠️ ¡Asalto pirata en ${getTerritoryDisplayName(t)}! Perdiste los ${stake} 💰 invertidos`);
    return;
  }
  t.pendingInvestment = (t.pendingInvestment || 0) + stake;
  t.income = (t.income || 25) + 10;
  playFeedback("open");
  saveProgress();
  updateHud();
  renderInventorySheet();
  showToast(`📈 Reinversión exitosa en ${getTerritoryDisplayName(t)} (+10 💰 tributo base y +${stake} 💰 en próximo cobro)`);
}

function collectTerritoryTribute(terrId) {
  syncDailyTracker();
  const today = getLocalDayKey();
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) return;
  if (typeof t.lat !== "number" || typeof t.lon !== "number") return;

  const rad = t.radius || getTerritoryRadiusForLevel(t.level || 1);
  const dist = distanceMeters(state.lat, state.lon, t.lat, t.lon);
  if (dist > rad) {
    showToast(`Debes estar dentro de ${getTerritoryDisplayName(t)} (${Math.round(dist)} m / máx. ${rad} m)`);
    return;
  }
  if (t.lastTributeDay === today) {
    showToast(`Ya cobraste el tributo de ${getTerritoryDisplayName(t)} hoy`);
    return;
  }

  const frankyBonus = hasCrewPerk("franky_ship") ? 8 : 0;
  const invBonus = t.pendingInvestment ? Math.round((t.pendingInvestment || 0) * 1.4) : 0;
  const hadLowBerries = state.berries < 50;
  const total = (t.income || 25) + frankyBonus + invBonus;

  t.lastTributeDay = today;
  t.pendingInvestment = 0;
  state.berries += total;
  if (hadLowBerries) unlockFunnyAchievement("fa_zero_tribute");

  playFeedback("open");
  saveProgress();
  updateHud();
  renderInventorySheet();
  showToast(`🏴‍☠️ Tributo de ${getTerritoryDisplayName(t)}: +${total} Berries`);
}

function pickEncounter(forcedId = null) {
  if (forcedId === "gold") {
    return { kind: "chest", id: "gold", name: "Cofre de Oro", emoji: "👑", badge: "badge-gold", mult: 5, penalty: 90 };
  }
  if (forcedId === "enemy") {
    const e = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    return { kind: "enemy", id: "enemy", name: e.name, emoji: e.emoji, badge: "badge-enemy", mult: e.mult, penalty: e.penalty };
  }
  const r = Math.random();
  if (r < 0.28) {
    const e = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    return { kind: "enemy", id: "enemy", name: e.name, emoji: e.emoji, badge: "badge-enemy", mult: e.mult, penalty: e.penalty };
  }
  if (r < 0.64) return { kind: "chest", id: "wood", name: "Cofre de Madera", emoji: "📦", badge: "badge-wood", mult: 1, penalty: 60 };
  if (r < 0.84) return { kind: "chest", id: "silver", name: "Cofre de Plata", emoji: "🧰", badge: "badge-silver", mult: 2.5, penalty: 85 };
  if (r < 0.93) return { kind: "chest", id: "gold", name: "Cofre de Oro", emoji: "👑", badge: "badge-gold", mult: 5, penalty: 110 };
  return { kind: "chest", id: "cursed", name: "Cofre Maldito Marina", emoji: "☠️", badge: "badge-cursed", mult: 6.5, penalty: 150 };
}

function maybeRollAmbush(chest) {
  if (!chest || chest.chainMeta || chest.isBusterCall) return false;
  const now = Date.now();
  if (now - (state.lastAmbushAt || 0) < AMBUSH_COOLDOWN_MS) return false;
  const isEnemy = chest.rarity.kind === "enemy";
  const rarityBoost = chest.rarity.id === "cursed" ? 0.14 : (chest.rarity.id === "gold" ? 0.10 : (isEnemy ? 0.08 : 0.04));
  const chance = Math.min(0.32, 0.12 + rarityBoost);
  if (Math.random() < chance) {
    state.lastAmbushAt = now;
    const raider = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    chest.isAmbush = true;
    chest.ambushRaider = raider.name;
    chest.title = `⚠️ Emboscada de ${raider.name} (${chest.title})`;
    playFeedback("trap");
    return true;
  }
  return false;
}

async function spawnChainNextStep(fromLat, fromLon, nextStep, totalSteps, rewardBonus) {
  const pt = await pickLandPointAround(fromLat, fromLon, 90, 230);
  const isFinal = nextStep >= totalSteps;
  const enc = isFinal ? pickEncounter("gold") : pickEncounter("enemy");
  const node = {
    id: `chain_${Date.now()}_${nextStep}`,
    title: isFinal ? `Botín Final del Mapa (${nextStep}/${totalSteps})` : `Pista del Tesoro (${nextStep}/${totalSteps})`,
    lat: pt.lat,
    lon: pt.lon,
    rarity: enc,
    opened: false,
    chainMeta: {
      step: nextStep,
      totalSteps,
      rewardBonus,
      isFinal
    }
  };
  state.chests.unshift(node);
  state.selectedChestId = node.id;
  const clues = [
    "La siguiente marca aparece donde el Log Pose vibra a unos pasos.",
    "Sigue el rastro del mapa rasgado hasta el siguiente punto.",
    "Último tramo: el cofre gordo espera marcado en el mapa."
  ];
  state.activeChain = {
    step: nextStep,
    totalSteps,
    clue: clues[Math.min(clues.length - 1, nextStep - 1)],
    chestId: node.id,
    rewardBonus
  };
  renderChests();
  updateHud();
  showToast(`🗺️ Cadena (${nextStep}/${totalSteps}): ${state.activeChain.clue}`);
}

function canStartDailyTreasureChain() {
  syncDailyTracker();
  const today = getLocalDayKey();
  return state.lastTreasureChainDay !== today;
}

function startTreasureChain(fromShop = false) {
  if (state.activeChain && state.chests.some(c => c.id === state.activeChain.chestId && !c.opened)) {
    state.selectedChestId = state.activeChain.chestId;
    const target = state.chests.find(c => c.id === state.activeChain.chestId);
    if (target) map.panTo([target.lat, target.lon]);
    updateHud();
    showToast("Ya tienes la búsqueda del tesoro de hoy activa");
    return true;
  }
  if (!canStartDailyTreasureChain()) {
    showToast("Solo puedes hacer 1 búsqueda del tesoro al día · Vuelve mañana");
    return false;
  }
  state.lastTreasureChainDay = getLocalDayKey();
  const totalSteps = 3;
  const rewardBonus = fromShop ? 140 : 120;
  void (async () => {
    await spawnChainNextStep(state.lat, state.lon, 1, totalSteps, rewardBonus);
    const firstNode = state.chests.find(c => c.id === state.activeChain?.chestId);
    if (firstNode) map.panTo([firstNode.lat, firstNode.lon]);
    saveProgress();
  })();
  return true;
}

function lowerWantedProfile() {
  if (state.wantedScore <= 0) {
    showToast("Ya tienes perfil bajo en el radar");
    return;
  }
  const cost = getLowerProfileCost();
  if (state.berries < cost) {
    showToast(`Necesitas ${cost} Berries para bajar el perfil`);
    return;
  }
  state.berries -= cost;
  state.wantedScore = Math.max(0, state.wantedScore - 2);
  saveProgress();
  updateHud();
  showWantedAndProfileSheet();
  showToast(`🕶️ Perfil rebajado (-${cost} Berries). Nuevo nivel: ${getWantedTier().title}`);
}

async function generateChests(count = 8, appendMode = false) {
  const names = [
    "Arrecife Perdido", "Caleta del Vigía", "Cueva del Trueno",
    "Islote de Sal", "Ensenada Pirata", "Roca del Capitán",
    "Atolón Nebuloso", "Bastión Marino", "Cabo del Pose"
  ];
  let candidates = [];
  if (state.snapToOsm) {
    try {
      candidates = await fetchOsmCandidates(state.lat, state.lon, state.radiusMeters);
    } catch (_) {
      candidates = [];
    }
  }

  const generated = [];
  const recentlyOpened = state.openedRecord || [];
  for (let i = 0; i < count; i++) {
    let pt = await pickLandPointAround(state.lat, state.lon, 75, state.radiusMeters, candidates);
    if (recentlyOpened.some(o => distanceMeters(o.lat, o.lon, pt.lat, pt.lon) < 28)) {
      pt = await pickLandPointAround(state.lat, state.lon, 95, state.radiusMeters, candidates);
    }
    const enc = pickEncounter();
    const label = enc.kind === "enemy"
      ? enc.name
      : `${names[(i + Math.floor(Math.random() * names.length)) % names.length]}`;
    generated.push({
      id: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      title: label,
      lat: pt.lat,
      lon: pt.lon,
      rarity: enc,
      opened: false
    });
  }

  if (appendMode) {
    const existingOpen = state.chests.filter(c => !c.opened);
    state.chests = [...existingOpen, ...generated].slice(0, MAX_ACTIVE_NODES);
    if (!state.selectedChestId && state.chests.length > 0) {
      state.selectedChestId = state.chests[0].id;
    }
    renderChests();
    updateHud();
    showToast(`¡+${generated.length} encuentros nuevos en la zona!`);
  } else {
    const preservedSpecials = (state.chests || []).filter(c => !c.opened && (Boolean(c.chainMeta) || Boolean(c.isBusterCall)));
    state.chests = [...preservedSpecials, ...generated].slice(0, MAX_ACTIVE_NODES);
    const stillSelected = state.chests.find(c => c.id === state.selectedChestId && !c.opened);
    state.selectedChestId = stillSelected ? stillSelected.id : (state.chests[0]?.id || null);
    renderChests();
    updateHud();
    showToast("¡Nuevos cofres y enemigos en el radar!");
  }
}

async function spawnGoldChestNearby() {
  const pt = await pickLandPointAround(state.lat, state.lon, 55, 170);
  const enc = pickEncounter("gold");
  const chest = {
    id: `gold_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    title: "Cofre Real Invocado",
    lat: pt.lat,
    lon: pt.lon,
    rarity: enc,
    opened: false
  };
  state.chests.unshift(chest);
  state.selectedChestId = chest.id;
  renderChests();
  updateHud();
  map.panTo([chest.lat, chest.lon]);
}

function updateMissionProgress(rarityId, won, isEnemy) {
  const today = getLocalDayKey();
  if (state.missionsDayKey !== today) {
    state.missionsDayKey = today;
    state.missions = defaultMissions(today);
    state.goldOpenedToday = 0;
    state.territoriesClaimedToday = 0;
    state.postsSpunToday = 0;
  }
  if (won && (rarityId === "gold" || rarityId === "cursed")) {
    state.goldOpenedToday = (state.goldOpenedToday || 0) + 1;
  }

  for (const m of state.missions) {
    if (m.claimed) continue;
    if (m.metric === "openedCount") m.progress = Math.min(m.target, state.openedCount);
    else if (m.metric === "enemiesWonCount") m.progress = Math.min(m.target, state.enemiesWonCount);
    else if (m.metric === "goldOpenedCount") m.progress = Math.min(m.target, state.goldOpenedToday || 0);
    else if (m.metric === "streakCount") m.progress = Math.min(m.target, state.streakCount);
    else if (m.metric === "territoriesClaimedToday") m.progress = Math.min(m.target, state.territoriesClaimedToday || 0);
    else if (m.metric === "postsSpunToday") m.progress = Math.min(m.target, state.postsSpunToday || 0);
  }
}

function claimEndgameGoal(goalId) {
  const goal = ENDGAME_GOALS.find(g => g.id === goalId);
  if (!goal) return;
  if (!Array.isArray(state.claimedEndgameIds)) state.claimedEndgameIds = [];
  if (state.claimedEndgameIds.includes(goal.id)) {
    showToast("Ese objetivo endgame ya está completado");
    return;
  }
  const curr = getEndgameProgress(goal);
  if (curr < goal.target) {
    showToast(`Aún te falta progreso (${curr}/${goal.target})`);
    return;
  }
  state.claimedEndgameIds.push(goal.id);
  state.berries += goal.rewardBerries;
  playFeedback("open");
  saveProgress();
  updateHud();
  renderMissionsSheet();
  showToast(`🏆 ¡Objetivo endgame reclamado! +${goal.rewardBerries} Berries`);
}

function claimMission(missionId) {
  const m = state.missions.find(x => x.id === missionId);
  if (!m || m.claimed || m.progress < m.target) return;
  m.claimed = true;
  state.berries += m.rewardBerries;
  playFeedback("open");
  saveProgress();
  updateHud();
  renderMissionsSheet();
  showToast(`¡Recompensa cobrada: +${m.rewardBerries} Berries!`);
}

function finalizeEncounter(chest, won, reasonText = "") {
  if (!chest || chest.opened) return;
  closeSheet();
  syncDailyTracker();
  const isEnemy = chest.rarity.kind === "enemy" || Boolean(chest.isAmbush);
  const wanted = getWantedTier();

  if (state.magnetCharges > 0) {
    state.magnetCharges = Math.max(0, state.magnetCharges - 1);
  }

  const stakeUsed = state.allInStake || 0;
  state.allInStake = 0;

  if (!won) {
    if ((state.inventory.shield || 0) > 0) {
      state.inventory.shield -= 1;
      playFeedback("ping");
      saveProgress();
      updateHud();
      showToast(`🛡️ ¡Escudo de Tripulación activado! (${reasonText || "Derrota anulada"})`);
      return;
    }
    const chopperMult = hasCrewPerk("chopper_herb") ? 0.9 : 1.0;
    const fruitBonuses = getDevilFruitBonuses(chest);
    const relicBonuses = getRelicBonuses(chest);
    const totalPenRed = Math.min(34, (fruitBonuses.penaltyReductionPct || 0) + (relicBonuses.penaltyReductionPct || 0));
    const fruitPenMult = Math.max(0.66, 1 - totalPenRed / 100);
    const ambushPenMult = chest.isAmbush ? 1.2 : 1.0;
    const weatherObjPen = getCurrentWeatherObj();
    const weatherPenMult = weatherObjPen.penaltyMult || 1.0;
    const wantedPenMult = wanted.penaltyMult || 1.0;
    const pen = Math.round((chest.rarity.penalty || 60) * wantedPenMult * chopperMult * fruitPenMult * ambushPenMult * weatherPenMult) + stakeUsed;
    state.berries = Math.max(0, state.berries - pen);
    state.streakCount = 0;
    state.wantedScore = Math.max(0, state.wantedScore - 1);
    if (chest.chainMeta) {
      state.activeChain = null;
    }
    playFeedback("trap");
    updateMissionProgress(chest.rarity.id, false, isEnemy);
    saveProgress();
    updateHud();
    showToast(`💥 ${reasonText || "Derrota"}: -${pen} Berries${stakeUsed > 0 ? ` (incl. apuesta ${stakeUsed})` : ""} · Racha reiniciada`);
    return;
  }

  chest.opened = true;
  state.openedCount += 1;
  state.streakCount += 1;
  state.bestStreak = Math.max(state.bestStreak || 0, state.streakCount);
  state.wantedScore += isEnemy ? 2 : 1;
  if (chest.rarity.kind === "enemy") state.enemiesWonCount += 1;
  if (chest.isAmbush) state.ambushesWonCount = (state.ambushesWonCount || 0) + 1;

  const sakeMult = state.doubleLootCharges > 0 ? 2 : 1;
  if (state.doubleLootCharges > 0) {
    state.doubleLootCharges = Math.max(0, state.doubleLootCharges - 1);
  }

  const frenzyBonusPct = state.frenzyCharges > 0 ? 20 : 0;
  if (state.frenzyCharges > 0) {
    state.frenzyCharges = Math.max(0, state.frenzyCharges - 1);
  }

  const isFirstVisitSpot = !(state.openedRecord || []).some(
    o => typeof o.lat === "number" && typeof o.lon === "number" && distanceMeters(o.lat, o.lon, chest.lat, chest.lon) < 150
  );
  const firstVisitPct = isFirstVisitSpot ? 15 : 0;
  const ambushBonusPct = chest.isAmbush ? 25 : 0;

  const protectedMemoriesCount = (state.openedRecord || []).filter(m => m.pinned || m.highlight).length;
  const memoryBonusPct = Math.min(15, Math.floor(protectedMemoriesCount / 2));
  const crewBonusPct = Math.min(20, (state.collectedCrew || []).length * 2);
  let crewRolePct = 0;
  if (!isEnemy && hasCrewPerk("luffy_spark")) crewRolePct += 4;
  if (isEnemy && hasCrewPerk("zoro_blade")) crewRolePct += 8;
  if (hasCrewPerk("brook_soul")) crewRolePct += Math.min(16, state.streakCount * 2);
  if (hasCrewPerk("jinbe_sea")) crewRolePct += 5;
  if (hasCrewPerk("sunny_figure")) crewRolePct += 6;

  const weatherObj = getCurrentWeatherObj();
  const baseReward = Math.round(95 * (chest.rarity.mult || 1));
  const robinBonus = chest.chainMeta && hasCrewPerk("robin_poneglyph") ? 25 : 0;
  const relicBonusesWin = getRelicBonuses(chest);
  const titleObjWin = getEquippedTitleObj();
  const titleLootPct = titleObjWin?.lootPct || 0;
  const chainBonus = chest.chainMeta ? (chest.chainMeta.isFinal ? (chest.chainMeta.rewardBonus || 120) : 45) + robinBonus + (relicBonusesWin.chainBonus || 0) : 0;
  const stakeWinBonus = stakeUsed > 0 ? Math.round(stakeUsed * 1.5) : 0;
  const fruitBonusesWin = getDevilFruitBonuses(chest);
  const totalMult = (1 + (state.lootBonusPct + frenzyBonusPct + memoryBonusPct + crewBonusPct + crewRolePct + firstVisitPct + ambushBonusPct + fruitBonusesWin.lootBonusPct + relicBonusesWin.lootBonusPct + titleLootPct) / 100) * sakeMult * (weatherObj.berryMult || 1) * (wanted.lootMult || 1);
  const reward = Math.round(baseReward * totalMult) + chainBonus + stakeWinBonus;
  state.berries += reward;
  state.bestSingleLoot = Math.max(state.bestSingleLoot || 0, reward);

  const territoryMsg = chest.rarity.kind === "enemy" ? claimTerritoryForEnemyChest(chest) : "";
  const placeInfo = resolvePlaceLabel(chest.lat, chest.lon, state.customLandmarks, state.territories);
  const hasNamedPoi = placeInfo.placeName && !placeInfo.placeName.startsWith("Coordenadas ");
  const crewMsg = tryCatchCrewMember(chest);
  const fruitMsg = tryCollectDevilFruit(chest);
  const pointerMsg = tryUnlockPointerFromTreasure(chest);

  const isBusterActive = Boolean(chest.isBusterCall || (state.busterCallUntil && Date.now() < state.busterCallUntil));
  if (isEnemy && isBusterActive) {
    state.busterCallWonCount = (state.busterCallWonCount || 0) + 1;
    unlockFunnyAchievement("fa_buster_survivor");
  }

  let flashMsg = "";
  if (state.flashBounty && !state.flashBounty.completed) {
    if (Date.now() > state.flashBounty.expiresAt) {
      state.flashBounty = null;
      flashMsg = " · ⌛ Encargo flash caducado";
    } else if (state.flashBounty.kind === "any" || (state.flashBounty.kind === "enemy" && isEnemy)) {
      state.flashBounty.progress = (state.flashBounty.progress || 0) + 1;
      if (state.flashBounty.progress >= state.flashBounty.target) {
        state.flashBounty.completed = true;
        state.flashBountyDoneCount = (state.flashBountyDoneCount || 0) + 1;
        state.berries += state.flashBounty.reward;
        unlockFunnyAchievement("fa_flash_hero");
        flashMsg = ` · 📞 ¡Encargo flash completado (+${state.flashBounty.reward} 💰)!`;
        state.flashBounty = null;
      }
    }
  }

  let buggyQuip = "";
  if (isEnemy && String(chest.title).includes("Buggy") && Math.random() < 0.35) {
    buggyQuip = ' · 🤡 Buggy: "¡¿Quién dijo narizotas?!"';
  }
  checkEasterEggs("open");

  let extraMsg = "";
  if ((chest.rarity.id === "gold" || chest.rarity.id === "cursed") && Math.random() < 0.34) {
    if (!Array.isArray(state.relics)) state.relics = [];
    const pickDef = RELIC_CATALOG[Math.floor(Math.random() * RELIC_CATALOG.length)];
    const existingRel = state.relics.find(x => (typeof x === "string" ? x === pickDef.name : x.id === pickDef.id));
    if (!existingRel) {
      state.relics.unshift({
        id: pickDef.id,
        name: pickDef.name,
        count: 1,
        foundAt: Date.now(),
        fromLabel: chest.title
      });
      extraMsg = ` · 🏺 ¡Reliquia nueva: ${pickDef.emoji} ${pickDef.name}!`;
    } else if (typeof existingRel === "object") {
      existingRel.count = (existingRel.count || 1) + 1;
      extraMsg = ` · 🏺 +1 ${pickDef.name} (x${existingRel.count})`;
    }
  } else if (Math.random() < 0.25) {
    state.inventory.rum = (state.inventory.rum || 0) + 1;
    extraMsg = " · +1 Sake de Binks";
  }

  const nowTs = Date.now();
  const memItem = {
    title: chest.title,
    rarity: chest.isAmbush ? `${chest.rarity.name} · Emboscada` : chest.rarity.name,
    at: nowTs,
    lat: chest.lat,
    lon: chest.lon,
    placeName: placeInfo.placeName,
    pinned: Boolean(hasNamedPoi || chest.isAmbush),
    highlight: Boolean(hasNamedPoi),
    highlightName: hasNamedPoi ? placeInfo.placeName : null
  };
  state.openedRecord = pruneMemoriesSmart([memItem, ...(state.openedRecord || [])]);

  let chainMsg = "";
  if (chest.chainMeta) {
    if (!chest.chainMeta.isFinal) {
      void spawnChainNextStep(chest.lat, chest.lon, chest.chainMeta.step + 1, chest.chainMeta.totalSteps, chest.chainMeta.rewardBonus);
      chainMsg = ` · Siguiente pista (${chest.chainMeta.step + 1}/${chest.chainMeta.totalSteps})`;
    } else {
      state.chainsCompleted += 1;
      state.activeChain = null;
      chainMsg = " · ¡Búsqueda del tesoro completada!";
    }
  }

  updateMissionProgress(chest.rarity.id, true, isEnemy);
  playFeedback("open");
  renderChests();
  renderMemories();
  saveProgress();
  updateHud();
  const tagBits = [
    territoryMsg || "",
    isFirstVisitSpot ? "🆕 +15%" : "",
    chest.isAmbush ? "⚠️ +25%" : "",
    stakeWinBonus > 0 ? `🎲 +${stakeWinBonus}` : ""
  ].filter(Boolean).join(" · ");
  showToast(`+${reward} Berries${tagBits ? ` (${tagBits})` : ""}${crewMsg}${fruitMsg}${pointerMsg}${flashMsg}${buggyQuip}${extraMsg}${chainMsg}`);
}

function launchEncounterMinigame(chestId, stakeAmount = 0) {
  const chest = state.chests.find(c => c.id === chestId);
  if (!chest || chest.opened) return;
  const cleanStake = Math.max(0, Math.min(state.berries, Math.round(stakeAmount || 0)));
  state.allInStake = cleanStake;
  if (cleanStake > 0) state.allInStreakCount = (state.allInStreakCount || 0) + 1;
  else state.allInStreakCount = 0;
  startRandomMinigame(chest, { openSheet, closeSheet, finalizeEncounter, showToast });
}

function openChest(chestId) {
  const chest = state.chests.find(c => c.id === chestId);
  if (!chest || chest.opened) return;
  const openRadius = getActiveOpenRadius();
  const dist = distanceMeters(state.lat, state.lon, chest.lat, chest.lon);
  if (dist > openRadius) {
    showToast(`Acércate más (${Math.round(dist)} m / máx. ${openRadius} m)`);
    return;
  }

  maybeRollAmbush(chest);
  const isFirstVisitSpot = !(state.openedRecord || []).some(
    o => typeof o.lat === "number" && typeof o.lon === "number" && distanceMeters(o.lat, o.lon, chest.lat, chest.lon) < 150
  );
  const canStake50 = state.berries >= 50;
  const canStake100 = state.berries >= 100;
  if (state.berries >= 50) {
    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">${chest.isAmbush ? "⚠️" : chest.rarity.emoji} ${chest.title}</h3>
        <button class="close-btn" onclick="cancelMinigame()">✕</button>
      </div>
      <p class="card-sub" style="margin-top:4px;">${chest.rarity.name}${chest.isAmbush ? " · ¡Emboscada (+25% botín / +20% riesgo)!" : ""} · ${isFirstVisitSpot ? "🆕 Zona nueva (+15% botín)" : "Zona explorada"}</p>
      <p class="card-sub">¿Quieres jugar normal o meter un reto <strong>A Todo o Nada</strong> con extra de Berries si ganas?</p>
      <div class="control-row">
        <button class="btn-gold" onclick="launchEncounterMinigame('${chest.id}', 0)">Entrar normal</button>
        <button class="btn-secondary" ${!canStake50 ? "disabled" : ""} onclick="launchEncounterMinigame('${chest.id}', 50)">🎲 Apostar 50 (+75)</button>
        <button class="btn-secondary" ${!canStake100 ? "disabled" : ""} onclick="launchEncounterMinigame('${chest.id}', 100)">🔥 Apostar 100 (+150)</button>
      </div>
    `);
    return;
  }
  launchEncounterMinigame(chest.id, 0);
}

function useInventoryItem(itemId) {
  if ((state.inventory[itemId] || 0) <= 0) {
    showToast("No tienes unidades de este objeto");
    return;
  }
  if (itemId === "magnet") {
    state.inventory.magnet = Math.max(0, (state.inventory.magnet || 0) - 1);
    state.magnetCharges += 3;
    syncWeatherVisualEffects();
    saveProgress();
    updateHud();
    closeSheet();
    showToast("¡Imán activo! +35 m de alcance (3 encuentros)");
  } else if (itemId === "rum") {
    state.inventory.rum = Math.max(0, (state.inventory.rum || 0) - 1);
    state.doubleLootCharges += 2;
    state.sakeSipCount = (state.sakeSipCount || 0) + 1;
    if (state.sakeSipCount >= 3) unlockFunnyAchievement("fa_sake_party");
    saveProgress();
    updateHud();
    closeSheet();
    const hangoverMsg = state.sakeSipCount >= 3
      ? "¡Sake de Binks x2! Ojo que llevas resaca pirata y la aguja va con alegría 🍶"
      : "¡Sake de Binks activo! x2 Berries en 2 victorias";
    showToast(hangoverMsg);
  } else if (itemId === "local_radar") {
    state.inventory.local_radar = Math.max(0, (state.inventory.local_radar || 0) - 1);
    state.localRadarActiveUntil = Date.now() + 10 * 60 * 1000;
    saveProgress();
    updateHud();
    closeSheet();
    showToast("📡 Radar Local activo (10 min): mantén pulsado un punto del mapa (radio 95 m)");
  } else if (itemId === "frenzy_lure") {
    state.inventory.frenzy_lure = Math.max(0, (state.inventory.frenzy_lure || 0) - 1);
    state.frenzyCharges = (state.frenzyCharges || 0) + 2;
    generateChests(4, true);
    saveProgress();
    updateHud();
    closeSheet();
    showToast("🍖 ¡Cebo de Marea Salvaje! +4 encuentros y +20% Berries en 2 victorias");
  }
}

function buyShopEntry(entryId) {
  const entry = SHOP_ITEMS.find(s => s.id === entryId);
  if (!entry) return;
  if (state.berries < entry.price) {
    showToast("No tienes suficientes Berries");
    return;
  }

  if (entry.type === "item") {
    state.berries -= entry.price;
    state.inventory[entry.itemId] = (state.inventory[entry.itemId] || 0) + 1;
    saveProgress();
    updateHud();
    renderShopSheet();
    showToast(`Comprado: ${entry.name}`);
  } else if (entry.type === "gold_chest") {
    state.berries -= entry.price;
    saveProgress();
    updateHud();
    closeSheet();
    spawnGoldChestNearby();
    showToast("¡Ha aparecido un Cofre de Oro cerca!");
  } else if (entry.type === "reset_post") {
    const posts = state.supplyPosts || [];
    const cooling = posts
      .map(p => ({ p, d: distanceMeters(state.lat, state.lon, p.lat, p.lon), rem: getSupplyRemainingMs(p) }))
      .filter(x => x.rem > 0)
      .sort((a, b) => a.d - b.d);
    if (!cooling.length) {
      showToast("Ningún puesto cercano está en enfriamiento ahora mismo");
      return;
    }
    state.berries -= entry.price;
    cooling[0].p.lastSpinAt = 0;
    playFeedback("open");
    saveProgress();
    updateHud();
    renderSupplyPosts();
    renderShopSheet();
    showToast(`⚓ Faro listo: ${cooling[0].p.name}`);
  } else if (entry.type === "crew_box") {
    state.berries -= entry.price;
    if (!Array.isArray(state.collectedCrew)) state.collectedCrew = [];
    const unowned = CREW_DEX_POOL.filter(c => !state.collectedCrew.some(o => o.id === c.id));
    if (unowned.length) {
      const pick = unowned[Math.floor(Math.random() * unowned.length)];
      const shiny = Math.random() < 0.22;
      state.collectedCrew.unshift({ id: pick.id, shiny, caughtAt: Date.now() });
      playFeedback("open");
      saveProgress();
      updateHud();
      renderShopSheet();
      showToast(`🎁 ¡Nuevo emblema: ${shiny ? "✨ " : ""}${pick.name}!`);
    } else {
      state.berries += 120;
      playFeedback("open");
      saveProgress();
      updateHud();
      renderShopSheet();
      showToast("🎁 Ya tienes los 10 emblemas: reembolso de +120 Berries");
    }
  } else if (entry.type === "loot_upgrade") {
    if (state.lootBonusPct >= 45) {
      showToast("Ya tienes el máximo de mejora (+45%)");
      return;
    }
    state.berries -= entry.price;
    state.lootBonusPct += 15;
    saveProgress();
    updateHud();
    renderShopSheet();
    showToast(`¡Botín mejorado! (+${state.lootBonusPct}% Berries)`);
  }
}

function getFilteredChests() {
  const openChests = (state.chests || []).filter(c => !c.opened);
  if (state.nodeFilter === "chests") return openChests.filter(c => !c.chainMeta && c.rarity.kind !== "enemy");
  if (state.nodeFilter === "enemies") return openChests.filter(c => !c.chainMeta && c.rarity.kind === "enemy");
  if (state.nodeFilter === "chains") return openChests.filter(c => Boolean(c.chainMeta));
  return openChests;
}

function renderChests() {
  chestLayerGroup.clearLayers();
  for (const chest of getFilteredChests()) {
    const isEnemy = chest.rarity?.kind === "enemy";
    const glowClass =
      chest.chainMeta ? " gold-glow" :
      isEnemy ? " enemy-glow" :
      chest.rarity.id === "gold" ? " gold-glow" :
      chest.rarity.id === "cursed" ? " cursed-glow" : "";
    const glyph = chest.chainMeta ? "🗺️" : chest.rarity.emoji;
    const crewTitle = isEnemy ? (chest.ambushRaider || chest.rarity?.name || chest.title) : "";
    const html = isEnemy
      ? `<div class="enemy-map-pin"><span class="enemy-crew-label">${crewTitle}</span><div class="chest-marker${glowClass}">${glyph}</div></div>`
      : `<div class="chest-marker${glowClass}">${glyph}</div>`;
    const icon = L.divIcon({
      className: "",
      html,
      iconSize: isEnemy ? [120, 48] : [34, 34],
      iconAnchor: isEnemy ? [60, 28] : [17, 17]
    });
    const m = L.marker([chest.lat, chest.lon], { icon }).addTo(chestLayerGroup);
    m.on("click", e => {
      L.DomEvent.stopPropagation(e);
      state.selectedChestId = chest.id;
      updateHud();
      showToast(`${isEnemy ? `${crewTitle} · ` : ""}${chest.title} · ${chest.rarity.name}`);
    });
  }
}

function renderBuffs() {
  const strip = document.getElementById("buffStrip");
  if (!strip) return;
  const wanted = getWantedTier();
  const shields = state.inventory.shield || 0;
  const magnets = (state.inventory.magnet || 0) + (state.magnetCharges || 0);
  const terrCount = (state.territories || []).length;
  const curWeather = getCurrentWeatherObj();
  const cyc = getSevenDayCycleInfo();
  const chips = [
    { text: `${curWeather.emoji} ${curWeather.name}`, cls: "weather-tag", detailKey: "weather" },
    { text: `📅 Día ${cyc.dayIndexInCycle + 1}/7 · ${state.dailyStreak}d`, cls: "gold-tag", detailKey: "cycle" },
    { text: `${wanted.emoji} ${wanted.title}`, cls: "", detailKey: "title" },
    { text: `🧲 x${magnets}`, cls: "shield-tag", detailKey: "magnet" }
  ];
  if (shields >= 1) chips.push({ text: `🛡️ x${shields}`, cls: "shield-tag", detailKey: "shield" });
  if (terrCount > 0) chips.push({ text: `🏴‍☠️ ${terrCount} zonas`, cls: "", detailKey: "territories" });
  if (state.activeChain) chips.push({ text: `🗺️ ${state.activeChain.step}/${state.activeChain.totalSteps}`, cls: "gold-tag", detailKey: "summary" });
  if (state.streakCount > 0) chips.push({ text: `🔥 Racha ${state.streakCount}`, cls: "", detailKey: "cycle" });
  if (state.doubleLootCharges > 0) chips.push({ text: `🍶 x2 (${state.doubleLootCharges})`, cls: "gold-tag", detailKey: "rum" });
  if (state.frenzyCharges > 0) chips.push({ text: `🍖 +20% (${state.frenzyCharges})`, cls: "gold-tag", detailKey: "frenzy" });
  if (state.localRadarActiveUntil && Date.now() < state.localRadarActiveUntil) chips.push({ text: `📡 Radar 95m`, cls: "shield-tag", detailKey: "local_radar" });
  if (state.lootBonusPct > 0) chips.push({ text: `⚓ +${state.lootBonusPct}%`, cls: "", detailKey: "loot_up" });
  strip.innerHTML = chips.map(c => `<span class="buff-tag ${c.cls}" data-detail-key="${c.detailKey}">${c.text}</span>`).join("");
  strip.querySelectorAll("[data-detail-key]").forEach(el => {
    el.onclick = () => {
      showToast(getBuffDetailText(el.dataset.detailKey));
    };
  });
}

function updateAccuracyBadge() {
  const badge = document.getElementById("accBadge");
  if (!badge) return;
  if (!state.hasRealGps || typeof state.accuracy !== "number") {
    badge.textContent = "SIM";
    badge.className = "acc-ok";
    return;
  }
  const acc = Math.round(state.accuracy);
  badge.textContent = `±${acc}m`;
  badge.className = acc <= state.maxPoorAccuracyMeters ? "acc-ok" : "acc-bad";
}

function updateQuestAlertDot() {
  const dot = document.getElementById("questDot");
  if (!dot) return;
  const todayKey = getLocalDayKey();
  const hasClaimable = state.missions.some(m => !m.claimed && m.progress >= m.target);
  const cyc = getSevenDayCycleInfo();
  const todayCycleObj = cyc.days.find(d => d.dayKey === todayKey);
  const dailyReady = Boolean(todayCycleObj && !todayCycleObj.claimed);
  dot.classList.toggle("show", hasClaimable || dailyReady);
}

function updateHud() {
  const berriesEl = document.getElementById("berriesCount");
  if (berriesEl) berriesEl.textContent = state.berries.toLocaleString("es-ES");
  const gpsStatusEl = document.getElementById("gpsStatus");
  if (gpsStatusEl) gpsStatusEl.textContent = state.hasRealGps ? "GPS" : "Prueba";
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

  const openChests = getFilteredChests();
  const rank = { cursed: 5, gold: 4, enemy: 3, silver: 2, wood: 1 };
  let target = openChests.find(c => c.id === state.selectedChestId);
  if (!target && openChests.length > 0) {
    if (state.logPoseMode === "hunt") {
      const chainNodes = openChests.filter(c => Boolean(c.chainMeta));
      const pool = chainNodes.length ? chainNodes : openChests;
      target = pool[0];
    } else if (state.logPoseMode === "valuable") {
      target = openChests.reduce((best, curr) => {
        const rb = rank[best.rarity.id] || 1;
        const rc = rank[curr.rarity.id] || 1;
        if (rc !== rb) return rc > rb ? curr : best;
        return distanceMeters(state.lat, state.lon, curr.lat, curr.lon) <
               distanceMeters(state.lat, state.lon, best.lat, best.lon) ? curr : best;
      });
    } else if (state.logPoseMode === "enemy") {
      const enemies = openChests.filter(c => c.rarity.kind === "enemy");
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
  const openRadius = getActiveOpenRadius();

  if (!target) {
    baseArrowDeg = 0;
    currentWobbleAmp = 0;
    const tName = document.getElementById("targetName");
    const tDist = document.getElementById("targetDist");
    const cArrow = document.getElementById("compassArrow");
    if (tName) tName.textContent = "Sin objetivos activos";
    if (tDist) tDist.textContent = "Pulsa 🎲 para generar más";
    if (cArrow) cArrow.style.transform = "rotate(0deg)";
    targetRouteLine.setLatLngs([]);
    if (banner) banner.classList.remove("show");
    return;
  }

  targetRouteLine.setLatLngs([[state.lat, state.lon], [target.lat, target.lon]]);
  const activeWeatherStyle = getCurrentWeatherObj();
  targetRouteLine.setStyle({
    color:
      target.chainMeta ? "#fbbf24" :
      target.rarity.kind === "enemy" ? "#f87171" :
      target.rarity.id === "cursed" ? "#c084fc" : (activeWeatherStyle.lineColor || "#38bdf8"),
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

  const sameLabel = target.title.trim().toLowerCase() === target.rarity.name.trim().toLowerCase();
  const tName = document.getElementById("targetName");
  const tDist = document.getElementById("targetDist");
  const cArrow = document.getElementById("compassArrow");
  if (tName) tName.textContent = sameLabel ? target.title : `${target.title} · ${target.rarity.name}`;
  if (tDist) tDist.textContent = `${Math.round(dist)} m · Rumbo ${Math.round(brg)}°`;
  if (cArrow) cArrow.style.transform = `rotate(${liveDeg}deg)`;

  if (dist <= openRadius) {
    const isEnemy = target.rarity.kind === "enemy";
    const isCursed = target.rarity.id === "cursed";
    if (encounterCard) {
      encounterCard.classList.remove("enemy", "cursed");
      if (isEnemy) encounterCard.classList.add("enemy");
      else if (isCursed) encounterCard.classList.add("cursed");
    }

    const eTag = document.getElementById("encounterTag");
    const nLabel = document.getElementById("nearbyChestLabel");
    const oBtn = document.getElementById("openNearbyBtn");
    if (eTag) eTag.textContent = isEnemy
      ? "¡COMBATE A LA VISTA!"
      : (isCursed ? "¡PELIGRO Y BOTÍN!" : "¡AL ALCANCE!");
    if (nLabel) nLabel.textContent = `${target.title} (${Math.round(dist)} m)`;
    if (oBtn) {
      oBtn.textContent = isEnemy ? "Retar" : "Abrir";
      oBtn.onclick = () => openChest(target.id);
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

setInterval(() => {
  if (currentWobbleAmp <= 0) return;
  const arrowEl = document.getElementById("compassArrow");
  if (!arrowEl) return;
  const deg = baseArrowDeg + Math.sin(Date.now() / 240) * currentWobbleAmp;
  arrowEl.style.transform = `rotate(${deg}deg)`;
}, 60);

setInterval(() => {
  syncDiceVisibility();
}, 1000);

function applyPositionToMap(lat, lon, accMeters = null) {
  playerMarker.setLatLng([lat, lon]);
  openRadiusCircle.setLatLng([lat, lon]);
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

function setPosition(lat, lon, real = false, accMeters = null) {
  if (typeof lat !== "number" || typeof lon !== "number" || Number.isNaN(lat) || Number.isNaN(lon)) {
    return;
  }

  if (real && typeof accMeters === "number") {
    if (state.bestAccuracy === null || accMeters < state.bestAccuracy) {
      state.bestAccuracy = accMeters;
    }
    const isPoor = accMeters > state.maxPoorAccuracyMeters;
    if (isPoor) {
      setGpsWarning(`Señal débil / ubicación por red o SIM (±${Math.round(accMeters)} m). Comprueba posición antes de reclamar.`);
    } else {
      setGpsWarning("");
    }
    if (
      state.filterPoorGps &&
      isPoor &&
      state.bestAccuracy <= 40
    ) {
      state.accuracy = accMeters;
      updateHud();
      return;
    }
  } else if (!real) {
    setGpsWarning("Sin señal GPS directa del móvil: usando ubicación de prueba/respaldo.");
  }

  const moved = distanceMeters(state.lat, state.lon, lat, lon);
  if (real && state.hasRealGps && moved > 25000 && typeof accMeters === "number" && accMeters > state.maxPoorAccuracyMeters) {
    setGpsWarning(`Salto brusco de ubicación (${Math.round(moved / 1000)} km · ±${Math.round(accMeters)} m). Posible error de red/SIM.`);
  }

  if (real && state.smoothMarker && moved < state.minMoveJitterMeters && state.hasRealGps) {
    state.accuracy = accMeters;
    accuracyCircle.setLatLng([state.lat, state.lon]);
    if (typeof accMeters === "number") accuracyCircle.setRadius(Math.min(accMeters, 250));
    updateHud();
    return;
  }

  state.lat = lat;
  state.lon = lon;
  state.hasRealGps = real;
  state.accuracy = accMeters;
  applyPositionToMap(lat, lon, accMeters);
  ensureSupplyPostsAround(lat, lon);
  updateHud();
}

function enableDeviceCompass() {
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

function handleOrientation(e) {
  let heading = null;
  if (typeof e.webkitCompassHeading === "number" && !Number.isNaN(e.webkitCompassHeading)) {
    heading = e.webkitCompassHeading;
  } else if (e.absolute && typeof e.alpha === "number") {
    heading = (360 - e.alpha) % 360;
  } else if (typeof e.alpha === "number") {
    heading = (360 - e.alpha) % 360;
  }
  if (typeof heading === "number" && !Number.isNaN(heading)) {
    state.deviceHeading = heading;
    state.compassActive = true;
    updateHud();
  }
}

function startGpsWatch() {
  if (!("geolocation" in navigator)) {
    setGpsWarning("Este navegador no expone geolocalización; usando posición de prueba.");
    generateChests(8, false);
    return;
  }
  let initialGenerated = false;
  navigator.geolocation.watchPosition(
    pos => {
      const firstFix = !state.hasRealGps;
      const acc = typeof pos.coords.accuracy === "number" ? pos.coords.accuracy : null;
      setPosition(pos.coords.latitude, pos.coords.longitude, true, acc);
      ensureLandmarksCached(state.lat, state.lon);
      if ((firstFix || !initialGenerated) && !initialGenerated) {
        initialGenerated = true;
        map.setView([state.lat, state.lon], 16);
        generateChests(8, false);
      }
    },
    err => {
      console.warn("GPS error:", err.message);
      setGpsWarning(`Aviso GPS (${err.message || "señal no disponible"}). Posible fallo de cobertura o red.`);
      if (!initialGenerated) {
        initialGenerated = true;
        generateChests(8, false);
      }
      updateHud();
    },
    { enableHighAccuracy: true, maximumAge: 1500, timeout: 12000 }
  );
}

async function toggleFullscreenMode() {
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

const modalBackdrop = document.getElementById("modalBackdrop");
const sheetContent = document.getElementById("sheetContent");

function openSheet(html) {
  if (!sheetContent || !modalBackdrop) return;
  sheetContent.innerHTML = html;
  modalBackdrop.classList.add("open");
  syncDockActiveState();
  updateGpsWarningBanner();
  syncMapFloatingButtons();
}

function closeSheet() {
  clearPokestopTimer();
  if (modalBackdrop) modalBackdrop.classList.remove("open");
  if (!currentActiveTab || currentActiveTab === "chests") {
    currentActiveTab = null;
  }
  syncDockActiveState();
  updateGpsWarningBanner();
  syncMapFloatingButtons();
}

modalBackdrop?.addEventListener("click", e => {
  if (e.target === modalBackdrop) cancelMinigame();
});

document.getElementById("wantedChip")?.addEventListener("click", () => {
  showWantedAndProfileSheet();
});

// ==========================================
// 3. PANEL Y ESTADÍSTICAS DEL JUGADOR
// ==========================================
function buildPlayerStatsBlockHtml() {
  const ownedCrew = (state.collectedCrew || []).length;
  const ownedFruits = (state.devilFruits || []).length;
  const ownedRelics = (state.relics || []).length;
  const ownedTerr = (state.territories || []).length;
  const unlockedTitles = UNIFIED_TITLES_AND_ACHIEVEMENTS.filter(t => t.check(state)).length;
  const bestAccTxt = typeof state.bestAccuracy === "number" ? `±${Math.round(state.bestAccuracy)} m` : "—";
  const currAccTxt = state.hasRealGps && typeof state.accuracy === "number" ? `±${Math.round(state.accuracy)} m` : "SIM";

  return `
    <details class="accordion-box" open>
      <summary>📊 Estadísticas de capitán</summary>
      <div class="accordion-body">
        <div class="card-row">
          <div>
            <div class="card-title">🪙 Berries actuales / Mayor botín</div>
            <div class="card-sub">Saldo: <strong>${Number(state.berries || 0).toLocaleString("es-ES")} 💰</strong> · Récord en 1 encuentro: <strong>${Number(state.bestSingleLoot || 0).toLocaleString("es-ES")} 💰</strong></div>
          </div>
          <span class="badge badge-gold">Récord</span>
        </div>
        <div class="card-row">
          <div>
            <div class="card-title">⚔️ Encuentros ganados / Enemigos / Emboscadas</div>
            <div class="card-sub">Ganados: <strong>${state.openedCount || 0}</strong> · Enemigos: <strong>${state.enemiesWonCount || 0}</strong> · Emboscadas: <strong>${state.ambushesWonCount || 0}</strong> · Buster Call: <strong>${state.busterCallWonCount || 0}</strong></div>
          </div>
          <span class="badge badge-silver">${state.openedCount || 0}</span>
        </div>
        <div class="card-row">
          <div>
            <div class="card-title">🔥 Racha actual / Récord / Racha diaria</div>
            <div class="card-sub">Actual: <strong>${state.streakCount || 0}</strong> · Mejor racha: <strong>${state.bestStreak || 0}</strong> · Días seguidos: <strong>${state.dailyStreak || 0}d</strong> · Cadenas: <strong>${state.chainsCompleted || 0}</strong></div>
          </div>
          <span class="badge badge-gold">🔥 ${state.bestStreak || 0}</span>
        </div>
        <div class="card-row">
          <div>
            <div class="card-title">🏴‍☠️ Territorios / Tripulación / Frutas / Reliquias / Títulos</div>
            <div class="card-sub">Zonas: <strong>${ownedTerr}/${MAX_TERRITORIES}</strong> · Tripulación: <strong>${ownedCrew}/${CREW_DEX_POOL.length}</strong> · Frutas: <strong>${ownedFruits}/${DEVIL_FRUIT_CATALOG.length}</strong> · Reliquias: <strong>${ownedRelics}/${RELIC_CATALOG.length}</strong> · Títulos: <strong>${unlockedTitles}/${UNIFIED_TITLES_AND_ACHIEVEMENTS.length}</strong></div>
          </div>
          <span class="badge badge-silver">Álbum</span>
        </div>
        <div class="card-row">
          <div>
            <div class="card-title">📡 Precisión GPS actual / Mejor registrada</div>
            <div class="card-sub">Actual: <strong>${currAccTxt}</strong> · Mejor precisión: <strong>${bestAccTxt}</strong> · Encargos flash: <strong>${state.flashBountyDoneCount || 0}</strong></div>
          </div>
          <span class="badge badge-wood">GPS</span>
        </div>
      </div>
    </details>
  `;
}

function renderMissionsSheet() {
  syncDailyTracker();
  const cyc = getSevenDayCycleInfo();
  const todayKey = getLocalDayKey();
  const todayObj = cyc.days.find(d => d.dayKey === todayKey);
  const dailyReady = Boolean(todayObj && !todayObj.claimed);

  const cycleCardsHtml = cyc.days.map(d => {
    const statusBadge = d.claimed
      ? `<span class="badge badge-silver">Cobrado</span>`
      : (d.isToday
          ? `<button class="btn-gold" onclick="claimSevenDayReward('${d.dayKey}')">+${d.reward} 💰</button>`
          : `<span class="badge badge-wood">${d.isPast ? "Pasado" : "Próximo"}</span>`);
    const borderCol = d.isToday ? "rgba(251,191,36,0.75)" : "rgba(255,255,255,0.08)";
    const bgCol = d.isToday ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.03)";
    return `
      <div class="card-row" style="border-color:${borderCol};background:${bgCol};padding:9px 11px;">
        <div>
          <div class="card-title" style="font-size:12.5px;">${d.isToday ? "👉 " : ""}Día ${d.dayNum}/7 · +${d.reward} Berries</div>
          <div class="card-sub">${d.dayKey}${d.isToday ? " · ¡Disponible hoy!" : ""}</div>
        </div>
        ${statusBadge}
      </div>
    `;
  }).join("");

  const rows = state.missions.map(m => {
    const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
    const ready = !m.claimed && m.progress >= m.target;
    const btnHtml = m.claimed
      ? `<span class="badge badge-silver">Completada</span>`
      : `<button class="btn-gold" ${!ready ? "disabled" : ""} onclick="claimMission('${m.id}')">+${m.rewardBerries} 💰</button>`;
    return `
      <div class="card-row">
        <div style="flex:1;">
          <div class="card-title">📜 ${m.title} (${m.progress}/${m.target})</div>
          <div class="card-sub">${m.desc}</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;"></div></div>
        </div>
        ${btnHtml}
      </div>
    `;
  }).join("");

  const chainActive = Boolean(state.activeChain && state.chests.some(c => c.id === state.activeChain.chestId && !c.opened));
  const chainAvailableToday = canStartDailyTreasureChain();
  const chainBtnText = chainActive
    ? "Ver marca"
    : (chainAvailableToday ? "Iniciar (1/día)" : "Hecha hoy");
  const chainSubText = chainActive
    ? `Paso ${state.activeChain.step}/${state.activeChain.totalSteps}: ${state.activeChain.clue}`
    : (chainAvailableToday
        ? "Disponible 1 vez al día: cadena de 3 pasos con pista y cofre final dorado."
        : "Ya completaste o iniciaste la búsqueda del tesoro de hoy. Vuelve mañana.");

  const claimedSet = new Set(state.claimedEndgameIds || []);
  const endgameRows = ENDGAME_GOALS.map(g => {
    const curr = Math.min(g.target, getEndgameProgress(g));
    const pct = Math.min(100, Math.round((curr / g.target) * 100));
    const done = claimedSet.has(g.id);
    const ready = !done && getEndgameProgress(g) >= g.target;
    const btnHtml = done
      ? `<span class="badge badge-gold">👑 Logrado</span>`
      : `<button class="btn-gold" ${!ready ? "disabled" : ""} onclick="claimEndgameGoal('${g.id}')">+${g.rewardBerries} 💰</button>`;
    return `
      <div class="card-row">
        <div style="flex:1;">
          <div class="card-title">🏆 ${g.title} (${curr}/${g.target})</div>
          <div class="card-sub">${g.desc}</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;"></div></div>
        </div>
        ${btnHtml}
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Misiones y Estadísticas</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>

    ${buildPlayerStatsBlockHtml()}

    <details class="accordion-box" ${dailyReady ? "open" : ""}>
      <summary>📅 Recompensa Diaria · Ciclo 7 Días (Día ${cyc.dayIndexInCycle + 1}/7 · Racha ${state.dailyStreak}d)</summary>
      <div class="accordion-body">
        ${cycleCardsHtml}
      </div>
    </details>

    <div class="card-row" style="border-color:rgba(251,191,36,0.45);background:rgba(251,191,36,0.08);">
      <div>
        <div class="card-title">🗺️ Búsqueda del Tesoro Diaria (1 por día)</div>
        <div class="card-sub">${chainSubText}</div>
      </div>
      <button class="btn-gold" ${(!chainActive && !chainAvailableToday) ? "disabled" : ""} onclick="startTreasureChain(false)">${chainBtnText}</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:12px;">
      Victorias: <strong>${state.enemiesWonCount}</strong> · Emboscadas ganadas: <strong>${state.ambushesWonCount || 0}</strong> · Racha: <strong>${state.streakCount}</strong> (Récord: <strong>${state.bestStreak || 0}</strong>) · Cadenas completadas: <strong>${state.chainsCompleted}</strong>
    </div>
    ${rows}
    <details class="accordion-box">
      <summary>🏆 Objetivos Endgame (${claimedSet.size}/${ENDGAME_GOALS.length})</summary>
      <div class="accordion-body">
        ${endgameRows}
      </div>
    </details>
  `);
}

function renderInventorySheet() {
  syncDailyTracker();
  const today = getLocalDayKey();
  const ownedCrew = state.collectedCrew || [];
  const crewBonusPct = Math.min(20, ownedCrew.length * 2);

  const consumableHtml = Object.values(ITEM_CATALOG).map(it => {
    const qty = state.inventory[it.id] || 0;
    const actionBtn = it.usable
      ? `<button class="btn-secondary" ${qty <= 0 ? "disabled" : ""} onclick="useInventoryItem('${it.id}')">Usar</button>`
      : `<span class="card-sub">Pasivo</span>`;
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${it.emoji} ${it.name} <span class="badge badge-silver">x${qty}</span></div>
          <div class="card-sub">${it.desc}</div>
        </div>
        ${actionBtn}
      </div>
    `;
  }).join("");

  const dexHtml = CREW_DEX_POOL.map(entry => {
    const found = ownedCrew.find(x => x.id === entry.id);
    return `
      <div class="card-row" style="opacity:${found ? "1" : "0.62"};">
        <div>
          <div class="card-title">${found ? entry.emoji : "❓"} ${found ? entry.name : "Emblema sin descubrir"} ${found?.shiny ? '<span class="badge badge-gold">✨ Despertar</span>' : ""}</div>
          <div class="card-sub">${found ? `${entry.role} · ${entry.rarity} · <strong>${entry.perkText}</strong>` : `Pista: ${entry.role} (${entry.rarity}) · Ventaja: ${entry.perkText}`}</div>
        </div>
        <span class="badge ${found ? "badge-silver" : "badge-wood"}">${found ? "Activo" : "Pendiente"}</span>
      </div>
    `;
  }).join("");

  const relicBonusesSummary = getRelicBonuses();
  const relicsHtml = RELIC_CATALOG.map(rc => {
    const found = (state.relics || []).find(x => (typeof x === "string" ? x === rc.name : x.id === rc.id));
    const cnt = found ? (typeof found === "object" ? (found.count || 1) : 1) : 0;
    return `
      <div class="card-row" style="opacity:${found ? "1" : "0.62"};">
        <div>
          <div class="card-title">${found ? rc.emoji : "❓"} ${rc.name} ${cnt > 1 ? `<span class="badge badge-silver">x${cnt}</span>` : ""}</div>
          <div class="card-sub">${rc.rarity} · ${rc.sourceLabel} · <strong>${rc.perkText}</strong></div>
        </div>
        <span class="badge ${found ? "badge-gold" : "badge-wood"}">${found ? "En álbum" : "Pendiente"}</span>
      </div>
    `;
  }).join("");

  const titlesUnifiedHtml = UNIFIED_TITLES_AND_ACHIEVEMENTS.map(ut => {
    const unlocked = ut.check(state);
    const equipped = state.equippedTitleId === ut.id;
    return `
      <div class="card-row" style="opacity:${unlocked ? "1" : "0.65"};">
        <div>
          <div class="card-title">${unlocked ? "🏅" : "🔒"} "${ut.title}" <span class="badge badge-silver">${ut.achName}</span></div>
          <div class="card-sub">${ut.desc} · <strong>${ut.perkText}</strong></div>
        </div>
        ${unlocked
          ? `<button class="${equipped ? "btn-gold" : "btn-secondary"}" onclick="equipTitleById('${ut.id}')">${equipped ? "Equipado" : "Equipar"}</button>`
          : `<span class="badge badge-wood">Bloqueado</span>`
        }
      </div>
    `;
  }).join("");

  const fruitsHtml = DEVIL_FRUIT_CATALOG.map(df => {
    const ownedDf = (state.devilFruits || []).find(x => x.id === df.id);
    const srcNames = df.sources.map(s => ({ wood: "Madera", silver: "Plata", gold: "Oro", cursed: "Maldito", enemy: "Enemigo" }[s] || s)).join(", ");
    return `
      <div class="card-row" style="opacity:${ownedDf ? "1" : "0.62"};">
        <div>
          <div class="card-title">${ownedDf ? df.emoji : "❓"} ${ownedDf ? df.name : "Fruta por descubrir"} ${ownedDf?.awakened ? '<span class="badge badge-gold">✨ Despertada</span>' : (ownedDf ? `<span class="badge badge-silver">x${ownedDf.count || 1}</span>` : "")}</div>
          <div class="card-sub">${df.rarity} · Sale en: <strong>${srcNames}</strong> · ${df.perk}</div>
        </div>
        <span class="badge ${ownedDf ? "badge-gold" : "badge-wood"}">${ownedDf ? "En álbum" : "Pendiente"}</span>
      </div>
    `;
  }).join("");

  const territoriesListHtml = (state.territories || []).length
    ? state.territories.slice(0, 30).map(t => {
        const upCost = (t.level || 1) * 140;
        const rad = t.radius || getTerritoryRadiusForLevel(t.level || 1);
        const distMetersNow = (typeof t.lat === "number" && typeof t.lon === "number")
          ? Math.round(distanceMeters(state.lat, state.lon, t.lat, t.lon))
          : 999999;
        const insideNow = distMetersNow <= rad;
        const tributeClaimedToday = t.lastTributeDay === today;
        const distKm = distMetersNow / 1000;
        const locTxt = distKm >= 2 ? `A ${Math.round(distKm)} km · ${formatMemoryCoords(t.lat, t.lon)}` : `${distMetersNow} m · ${formatMemoryCoords(t.lat, t.lon)}`;
        const dispName = getTerritoryDisplayName(t);
        const invBadge = t.pendingInvestment ? ` · 📈 +${t.pendingInvestment} 💰 en cola` : "";
        return `
          <div class="card-row" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div>
                <div class="card-title">🏴‍☠️ ${dispName} (Nv.${t.level || 1} · ${rad}m)</div>
                <div class="card-sub">Tributo diario: +${t.income || 25} Berries · ${insideNow ? "✅ Dentro del área" : `⏳ Fuera (${locTxt})`}${invBadge}</div>
              </div>
              <button class="icon-action-btn" onclick="focusTerritoryMarkerOnMap('${t.id}')">📍 Ver</button>
            </div>
            <div class="control-row" style="margin-top:8px;">
              <input id="terrNameInput_${t.id}" type="text" value="${(t.customName || "").replace(/"/g, "&quot;")}" placeholder="Nombre propio del territorio..." style="flex:1;min-width:140px;background:rgba(2,6,23,0.85);border:1px solid var(--border-glass);border-radius:10px;color:var(--text);padding:6px 9px;font-size:11.5px;" />
              <button class="btn-secondary" onclick="renameTerritory('${t.id}')">💾 Guardar</button>
            </div>
            <div class="control-row" style="margin-top:8px;">
              <button class="btn-gold" ${(!insideNow || tributeClaimedToday) ? "disabled" : ""} onclick="collectTerritoryTribute('${t.id}')">${t.lastTributeDay === today ? "Tributo cobrado hoy" : (insideNow ? "Cobrar tributo" : "Entra en zona")}</button>
              <button class="btn-secondary" ${state.berries < 25 ? "disabled" : ""} onclick="investInTerritoryTribute('${t.id}')">📈 Reinvertir (25💰)</button>
              <button class="btn-secondary" ${state.berries < upCost ? "disabled" : ""} onclick="upgradeTerritory('${t.id}')">Subir (${upCost}💰)</button>
            </div>
          </div>
        `;
      }).join("")
    : `<p class="card-sub">Gana un combate contra un enemigo para conquistar tu primer territorio.</p>`;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Equipo</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>

    <div class="section-label">Territorios conquistados (${(state.territories || []).length})</div>
    <div class="card-sub" style="margin-top:0;margin-bottom:8px;">Se conquistan ganando a enemigos. Estar dentro de tu zona te da +22 m de alcance y te permite cobrar su tributo 1 vez al día.</div>
    ${territoriesListHtml}

    <div class="section-label">Objetos y consumibles</div>
    ${consumableHtml}

    <details class="accordion-box">
      <summary>⚓ Emblemas y Tripulación (${ownedCrew.length}/${CREW_DEX_POOL.length} · +${crewBonusPct}% botín)</summary>
      <div class="accordion-body">
        ${dexHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🍎 Colección de Frutas del Diablo (${(state.devilFruits || []).length}/${DEVIL_FRUIT_CATALOG.length})</summary>
      <div class="accordion-body">
        ${fruitsHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏅 Títulos y Logros (${UNIFIED_TITLES_AND_ACHIEVEMENTS.filter(t => t.check(state)).length}/${UNIFIED_TITLES_AND_ACHIEVEMENTS.length})</summary>
      <div class="accordion-body">
        ${titlesUnifiedHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏺 Álbum de Reliquias (${relicBonusesSummary.ownedCount}/${RELIC_CATALOG.length})</summary>
      <div class="accordion-body">
        ${relicsHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🧭 Rumbo, Clima, Filtro y Recuerdos (${(state.openedRecord || []).length}/${MAX_MEMORY_BASE})</summary>
      <div class="accordion-body">
        <div class="section-label" style="margin-top:0;">Filtro de objetivos en el mapa</div>
        <div class="control-row" style="margin-top:0;margin-bottom:10px;">
          ${Object.entries(MAP_NODE_FILTERS).map(([k, label]) =>
            `<button class="icon-action-btn ${state.nodeFilter === k ? "is-active" : ""}" onclick="setNodeFilter('${k}')">🎯 ${label}</button>`
          ).join("")}
        </div>
        <div class="section-label">Rumbo del Log Pose y clima de ruta</div>
        <div class="control-row" style="margin-top:0;margin-bottom:8px;">
          ${Object.entries(LOGPOSE_MODES).map(([k, label]) =>
            `<button class="icon-action-btn ${state.logPoseMode === k ? "is-active" : ""}" onclick="setLogPoseMode('${k}')">🧭 ${label}</button>`
          ).join("")}
        </div>
        <div class="control-row" style="margin-top:0;margin-bottom:8px;">
          <button class="icon-action-btn ${state.autoWeather ? "is-active" : ""}" onclick="toggleAutoWeather()">🌦️ Clima automático (15m): ${state.autoWeather ? "ON" : "OFF"}</button>
        </div>
        <div class="control-row" style="margin-top:0;margin-bottom:10px;">
          ${SEA_WEATHER_EVENTS.map(w =>
            `<button class="icon-action-btn ${state.weatherId === w.id ? "is-active" : ""}" onclick="setSeaWeather('${w.id}')">${w.emoji} ${w.name}</button>`
          ).join("")}
        </div>
        <div class="section-label">Añadir monumento o punto clave aquí</div>
        <div class="control-row" style="margin-top:0;margin-bottom:10px;">
          <input id="customPoiNameInput" type="text" placeholder="Ej: Torre del Puerto, Mirador..." style="flex:1;min-width:160px;background:rgba(2,6,23,0.85);border:1px solid var(--border-glass);border-radius:11px;color:var(--text);padding:8px 10px;font-size:12px;" />
          <button class="btn-gold" onclick="addCustomLandmarkHere()">Guardar punto</button>
        </div>
        <div class="section-label">Recuerdos en el mapa</div>
        <div class="control-row" style="margin-top:0;margin-bottom:10px;">
          <button class="icon-action-btn ${showMemoryPins ? "is-active" : ""}" onclick="toggleMemoryPins()">📌 Ver chinchetas: ${showMemoryPins ? "ON" : "OFF"}</button>
          <button class="icon-action-btn ${memoryFilterMode === "all" ? "is-active" : ""}" onclick="setMemoryFilter('all')">Todos</button>
          <button class="icon-action-btn ${memoryFilterMode === "pinned" ? "is-active" : ""}" onclick="setMemoryFilter('pinned')">📌 Fijados</button>
          <button class="icon-action-btn ${memoryFilterMode === "landmark" ? "is-active" : ""}" onclick="setMemoryFilter('landmark')">🏛️ Monumentos</button>
        </div>
        ${getFilteredMemories().length
          ? getFilteredMemories().slice(0, 35).map(item => {
              const realIdx = (state.openedRecord || []).indexOf(item);
              const d = item.at ? new Date(item.at).toLocaleDateString("es-ES") : "";
              const hasLoc = typeof item.lat === "number" && typeof item.lon === "number";
              const distKm = hasLoc ? distanceMeters(state.lat, state.lon, item.lat, item.lon) / 1000 : 0;
              const distText = hasLoc && distKm >= 2 ? ` · A ${Math.round(distKm)} km` : "";
              const placeText = getMemoryPlaceText(item);
              const coordsText = formatMemoryCoords(item.lat, item.lon);
              return `
                <div class="card-row">
                  <div>
                    <div class="card-title">${item.pinned ? "📌 " : (item.highlight ? "🏛️ " : "")}${item.title}</div>
                    <div class="card-sub">${item.rarity || "Encuentro"} · ${d}${distText}</div>
                    <div class="card-sub" style="color:#93c5fd;">📌 ${placeText}</div>
                    <div class="card-sub" style="color:#cbd5e1;font-size:11px;">🌐 ${coordsText}</div>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <button class="icon-action-btn ${item.pinned ? "is-active" : ""}" title="Fijar recuerdo" onclick="togglePinMemory(${realIdx})">${item.pinned ? "📌" : "📍"}</button>
                    <button class="icon-action-btn" ${!hasLoc ? "disabled" : ""} onclick="focusMemoryLocation(${realIdx})">Ver en mapa</button>
                  </div>
                </div>
              `;
            }).join("")
          : `<p class="card-sub">No hay recuerdos para este filtro todavía.</p>`
        }
      </div>
    </details>
  `);
}

function renderShopSheet() {
  const byCategory = (cat) => SHOP_ITEMS.filter(s => s.category === cat).map(entry => {
    const maxed = entry.type === "loot_upgrade" && state.lootBonusPct >= 45;
    const disabled = maxed || state.berries < entry.price;
    const btnLabel = maxed ? "Máximo" : `${entry.price} 💰`;
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${entry.emoji} ${entry.name}</div>
          <div class="card-sub">${entry.desc}</div>
        </div>
        <button class="btn-gold" ${disabled ? "disabled" : ""} onclick="buyShopEntry('${entry.id}')">${btnLabel}</button>
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Tienda</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Saldo actual: <strong>${state.berries.toLocaleString("es-ES")} 💰</strong> · Mejora de botín: <strong>+${state.lootBonusPct}%</strong>
    </div>

    <div class="section-label">Consumibles y bufos</div>
    ${byCategory("consumable")}

    <div class="section-label">Rutas y cofres</div>
    ${byCategory("route")}

    <div class="section-label">Mejoras permanentes y tripulación</div>
    ${byCategory("upgrade")}
  `);
}

function renderConfigSheet() {
  const activePointer = getActivePointerStyle();
  const pointerGridHtml = GPS_POINTER_STYLES.map(ps => {
    const unlocked = isPointerUnlocked(ps.id);
    const active = ps.id === activePointer.id;
    return `
      <button class="icon-action-btn ${active ? "is-active" : ""}" style="opacity:${unlocked ? "1" : "0.62"};" onclick="setGpsPointerStyle('${ps.id}')">
        ${unlocked ? ps.emoji : "🔒"} ${ps.name}
      </button>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Ajustes</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <label class="toggle-line">
      <span>Ajustar encuentros a calles/caminos (OSM)</span>
      <input type="checkbox" id="optSnapOsm" ${state.snapToOsm ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Filtrar lecturas GPS imprecisas</span>
      <input type="checkbox" id="optFilterGps" ${state.filterPoorGps ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Movimiento suave del marcador</span>
      <input type="checkbox" id="optSmoothMarker" ${state.smoothMarker ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Centrar cámara automáticamente al moverte</span>
      <input type="checkbox" id="optFollowCam" ${state.followCamera ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Auto-generar encuentros cada 5 min</span>
      <input type="checkbox" id="optAutoRespawn" ${state.autoRespawn ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Mostrar trazo de ruta diaria en mapa</span>
      <input type="checkbox" id="optShowRoute" ${state.showDailyRoute ? "checked" : ""} />
    </label>
    <label class="toggle-line">
      <span>Sonido y vibración al abrir/acercarte</span>
      <input type="checkbox" id="optSound" ${state.soundFeedback ? "checked" : ""} />
    </label>

    <div class="section-label">Puntero GPS en el mapa (${(state.unlockedPointerIds || ["compass_gold"]).length}/${GPS_POINTER_STYLES.length} desbloqueados)</div>
    <div class="card-sub" style="margin-top:0;margin-bottom:8px;">
      Actual: <strong>${activePointer.emoji} ${activePointer.name}</strong> (${activePointer.rarity}) — ${activePointer.desc} · <em>Los demás se consiguen encontrando tesoros en el mapa.</em>
    </div>
    <div class="control-row" style="margin-top:0;margin-bottom:10px;">
      ${pointerGridHtml}
    </div>

    <div class="section-label">Radio de radar y pantalla</div>
    <div class="control-row" style="margin-top:0;">
      <button class="btn-secondary" onclick="setRadarRadius(400)">400 m</button>
      <button class="btn-secondary" onclick="setRadarRadius(650)">650 m</button>
      <button class="btn-secondary" onclick="setRadarRadius(1000)">1000 m</button>
      <button class="btn-secondary" onclick="toggleFullscreenMode()">⛶ Pantalla completa</button>
    </div>

    <div class="section-label">Copia de seguridad (JSON)</div>
    <div class="control-row" style="margin-top:0;">
      <button class="btn-secondary" onclick="downloadSaveJsonFile()">⬇️ Descargar JSON</button>
      <button class="btn-secondary" onclick="triggerImportJsonFile()">⬆️ Subir JSON</button>
      <button class="btn-secondary" onclick="exportSaveToBox()">Ver JSON</button>
      <button class="btn-secondary" onclick="importSaveFromBox()">Importar texto</button>
      <button class="btn-secondary" style="border-color:rgba(239,68,68,0.45);color:#fca5a5;" onclick="resetAllSave()">Reiniciar partida</button>
    </div>
    <textarea id="saveJsonBox" class="json-box" placeholder="Aquí aparece tu partida en JSON o pega aquí un JSON para importar..."></textarea>
  `);

  document.getElementById("optSnapOsm").onchange = e => {
    state.snapToOsm = e.target.checked;
    saveProgress();
  };
  document.getElementById("optFilterGps").onchange = e => {
    state.filterPoorGps = e.target.checked;
    saveProgress();
  };
  document.getElementById("optSmoothMarker").onchange = e => {
    state.smoothMarker = e.target.checked;
    saveProgress();
  };
  document.getElementById("optFollowCam").onchange = e => {
    state.followCamera = e.target.checked;
    saveProgress();
  };
  document.getElementById("optAutoRespawn").onchange = e => {
    state.autoRespawn = e.target.checked;
    saveProgress();
  };
  document.getElementById("optShowRoute").onchange = e => {
    state.showDailyRoute = e.target.checked;
    renderDailyRoute();
    saveProgress();
  };
  document.getElementById("optSound").onchange = e => {
    state.soundFeedback = e.target.checked;
    saveProgress();
  };
}

function downloadSaveJsonFile() {
  const payload = JSON.stringify(exportSaveData(), null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `grand-line-go-save-${getLocalDayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("⬇️ Archivo JSON de partida descargado");
}

function triggerImportJsonFile() {
  const input = document.getElementById("importJsonFileInput");
  if (!input) return;
  input.value = "";
  input.click();
}

document.getElementById("importJsonFileInput")?.addEventListener("change", e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(String(ev.target?.result || ""));
      if (!applyLoadedSave(parsed)) {
        showToast("JSON inválido");
        return;
      }
      saveProgress();
      openRadiusCircle.setRadius(getActiveOpenRadius());
      applyPositionToMap(state.lat, state.lon, state.accuracy);
      applyPointerVisualStyle();
      renderChests();
      renderTerritories();
      renderMemories();
      renderSupplyPosts();
      renderDailyRoute();
      updateHud();
      renderConfigSheet();
      showToast("⬆️ Partida importada desde archivo JSON");
    } catch (_) {
      showToast("No se pudo leer el archivo JSON");
    }
  };
  reader.readAsText(file);
});

window.setNodeFilter = filterKey => {
  if (!MAP_NODE_FILTERS[filterKey]) return;
  state.nodeFilter = filterKey;
  state.selectedChestId = null;
  saveProgress();
  renderChests();
  updateHud();
  renderInventorySheet();
  showToast(`Filtro: ${MAP_NODE_FILTERS[filterKey]}`);
};

window.setLogPoseMode = mode => {
  if (!LOGPOSE_MODES[mode]) return;
  state.logPoseMode = mode;
  state.selectedChestId = null;
  saveProgress();
  updateHud();
  renderInventorySheet();
  showToast(`Log Pose: ${LOGPOSE_MODES[mode]}`);
};

window.toggleAutoWeather = () => {
  state.autoWeather = !state.autoWeather;
  if (state.autoWeather) rotateSeaWeatherIfNeeded(Date.now(), false);
  saveProgress();
  updateHud();
  renderInventorySheet();
  showToast(`Clima automático (cada 15m): ${state.autoWeather ? "ON" : "OFF"}`);
};

window.setSeaWeather = weatherId => {
  if (!SEA_WEATHER_EVENTS.some(w => w.id === weatherId)) return;
  state.weatherId = weatherId;
  state.autoWeather = false;
  state.lastWeatherChangeAt = Date.now();
  saveProgress();
  updateHud();
  renderInventorySheet();
  const wObj = getCurrentWeatherObj();
  showToast(`${wObj.emoji} Clima: ${wObj.name}`);
};

window.toggleMemoryPins = () => {
  showMemoryPins = !showMemoryPins;
  renderMemories();
  renderInventorySheet();
  showToast(showMemoryPins ? "Chinchetas visibles" : "Chinchetas ocultas");
};

window.setMemoryFilter = mode => {
  memoryFilterMode = mode;
  renderMemories();
  renderInventorySheet();
};

window.addCustomLandmarkHere = () => {
  const inp = document.getElementById("customPoiNameInput");
  const name = (inp?.value || "").trim();
  if (!name) {
    showToast("Escribe un nombre para el punto clave");
    return;
  }
  const lat = state.lat;
  const lon = state.lon;
  if (!Array.isArray(state.customLandmarks)) state.customLandmarks = [];
  state.customLandmarks.unshift({ name, lat, lon, createdAt: Date.now() });
  const nowTs = Date.now();
  const memItem = {
    title: `🏛️ ${name}`,
    rarity: "Monumento / Punto clave",
    at: nowTs,
    lat,
    lon,
    placeName: name,
    pinned: true,
    highlight: true,
    highlightName: name
  };
  state.openedRecord = pruneMemoriesSmart([memItem, ...(state.openedRecord || [])]);
  saveProgress();
  renderMemories();
  renderInventorySheet();
  showToast(`🏛️ Punto clave guardado: ${name}`);
};

window.setRadarRadius = r => {
  state.radiusMeters = r;
  saveProgress();
  generateChests(8, false);
  showToast(`Radio de radar: ${r} m`);
};

window.exportSaveToBox = () => {
  const box = document.getElementById("saveJsonBox");
  if (!box) return;
  box.value = JSON.stringify(exportSaveData(), null, 2);
  showToast("Partida exportada a JSON");
};

window.importSaveFromBox = () => {
  const box = document.getElementById("saveJsonBox");
  if (!box || !box.value.trim()) {
    showToast("Pega un JSON válido primero");
    return;
  }
  try {
    const parsed = JSON.parse(box.value.trim());
    if (!applyLoadedSave(parsed)) {
      showToast("JSON inválido");
      return;
    }
    saveProgress();
    openRadiusCircle.setRadius(getActiveOpenRadius());
    applyPositionToMap(state.lat, state.lon, state.accuracy);
    applyPointerVisualStyle();
    renderChests();
    renderTerritories();
    renderMemories();
    renderSupplyPosts();
    renderDailyRoute();
    updateHud();
    renderConfigSheet();
    showToast("Partida importada correctamente");
  } catch (_) {
    showToast("Error al leer el JSON");
  }
};

window.resetAllSave = () => {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
};

window.closeSheet = closeSheet;
window.cancelMinigame = cancelMinigame;
window.claimSevenDayReward = claimSevenDayReward;
window.claimMission = claimMission;
window.claimEndgameGoal = claimEndgameGoal;
window.startTreasureChain = startTreasureChain;
window.useInventoryItem = useInventoryItem;
window.buyShopEntry = buyShopEntry;
window.upgradeTerritory = upgradeTerritory;
window.investInTerritoryTribute = investInTerritoryTribute;
window.collectTerritoryTribute = collectTerritoryTribute;
window.renameTerritory = renameTerritory;
window.focusTerritoryMarkerOnMap = focusTerritoryMarkerOnMap;
window.lowerWantedProfile = lowerWantedProfile;
window.togglePinMemory = togglePinMemory;
window.focusMemoryLocation = focusMemoryLocation;
window.openSupplyPostModal = openSupplyPostModal;
window.spinSupplyPost = spinSupplyPost;
window.equipTitleById = equipTitleById;
window.setGpsPointerStyle = setGpsPointerStyle;
window.toggleFullscreenMode = toggleFullscreenMode;
window.downloadSaveJsonFile = downloadSaveJsonFile;
window.triggerImportJsonFile = triggerImportJsonFile;
window.launchEncounterMinigame = launchEncounterMinigame;
window.collectTreasureFromLocalRadar = collectTreasureFromLocalRadar;
window.selectRadarTarget = selectRadarTarget;
window.selectRadarStop = selectRadarStop;

function setActiveTab(tab) {
  currentActiveTab = tab || null;
  syncDockActiveState();

  if (tab === "chests") {
    closeSheet();
    currentActiveTab = "chests";
    syncDockActiveState();
    openClassicRadarModal();
  } else if (tab === "quests") {
    renderMissionsSheet();
  } else if (tab === "bag") {
    renderInventorySheet();
  } else if (tab === "shop") {
    renderShopSheet();
  } else if (tab === "config") {
    renderConfigSheet();
  }
  syncMapFloatingButtons();
}

document.querySelectorAll(".dock-btn").forEach(btn => {
  btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
});

document.getElementById("centerBtn")?.addEventListener("click", () => {
  map.setView([state.lat, state.lon], 16);
  enableDeviceCompass();
  showToast("Centrado en tu posición");
});

document.getElementById("respawnBtn")?.addEventListener("click", () => {
  const now = Date.now();
  const rem = getDiceRemainingMs(now);
  if (rem > 0) {
    syncDiceVisibility(now);
    showToast(`🎲 Dado en enfriamiento · Espera ${formatRemainingMs(rem)}`);
    return;
  }
  state.lastDiceRollAt = now;
  syncDiceVisibility(now);
  saveProgress();
  generateChests(8, false);
  void maybeTriggerRandomBusterCall();
  triggerDenDenMushiFlash();
});

document.getElementById("logposeBar")?.addEventListener("click", () => {
  compassTapCount += 1;
  if (compassTapCount >= 7) {
    compassTapCount = 0;
    triggerSecretEgg("compass_7_tap", "¡Aguja loca de Skypiea! Giro secreto del Log Pose", 35);
    return;
  }
  const order = Object.keys(LOGPOSE_MODES);
  const idx = order.indexOf(state.logPoseMode);
  state.logPoseMode = order[(idx + 1) % order.length];
  state.selectedChestId = null;
  enableDeviceCompass();
  saveProgress();
  updateHud();
  showToast(`Modo Log Pose: ${LOGPOSE_MODES[state.logPoseMode]}`);
});

setInterval(() => {
  const weatherChanged = rotateSeaWeatherIfNeeded(Date.now(), false);
  if (weatherChanged) {
    saveProgress();
    updateHud();
    const wObj = getCurrentWeatherObj();
    playFeedback("weather");
    showToast(`🌦️ Cambio de clima (15 min): ${wObj.emoji} ${wObj.name}`);
  }
  if (state.autoRespawn) {
    const activeOpen = (state.chests || []).filter(c => !c.opened).length;
    if (activeOpen < 4) {
      generateChests(5, true);
    }
  }
}, AUTO_SPAWN_INTERVAL_MS);


setInterval(() => {
  stepEnemiesPatrol();
}, ENEMY_PATROL_INTERVAL_MS);

loadSave();
applyPointerVisualStyle();
renderTerritories();
renderMemories();
ensureSupplyPostsAround(state.lat, state.lon);
renderDailyRoute();
updateHud();
checkEasterEggs("start");
startGpsWatch();
