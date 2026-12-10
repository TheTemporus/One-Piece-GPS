import {
  DEVIL_FRUIT_CATALOG,
  FUNNY_ACHIEVEMENTS,
  RELIC_CATALOG,
  SEA_WEATHER_EVENTS,
  UNIFIED_TITLES_AND_ACHIEVEMENTS,
  getActiveOpenRadius,
  getDevilFruitBonuses,
  getEquippedTitleObj,
  getLowerProfileCost,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
  getWantedTier,
  hasCrewPerk,
  saveProgress,
  state
} from "./state.js";

let currentActiveTab = null;

// Callback hooks wired by map-ui.js and encounters.js to keep imports clean and acyclic
let onAfterSheetOpen = null;
let onAfterSheetClose = null;
let onBeforeCancelMinigame = null;
let onWeatherVisualSync = null;
let onTerritoryReachBonus = () => 0;
let onResolvePlaceLabel = null;
let onDistanceMeters = null;
let onRenderChests = null;
let onRenderMemories = null;
let onRenderTerritories = null;
let onRenderSupplyPosts = null;
let onRenderDailyRoute = null;

export function registerUiCoreHooks(hooks = {}) {
  if (typeof hooks.onAfterSheetOpen === "function") onAfterSheetOpen = hooks.onAfterSheetOpen;
  if (typeof hooks.onAfterSheetClose === "function") onAfterSheetClose = hooks.onAfterSheetClose;
  if (typeof hooks.onBeforeCancelMinigame === "function") onBeforeCancelMinigame = hooks.onBeforeCancelMinigame;
  if (typeof hooks.onWeatherVisualSync === "function") onWeatherVisualSync = hooks.onWeatherVisualSync;
  if (typeof hooks.onTerritoryReachBonus === "function") onTerritoryReachBonus = hooks.onTerritoryReachBonus;
  if (typeof hooks.onResolvePlaceLabel === "function") onResolvePlaceLabel = hooks.onResolvePlaceLabel;
  if (typeof hooks.onDistanceMeters === "function") onDistanceMeters = hooks.onDistanceMeters;
  if (typeof hooks.onRenderChests === "function") onRenderChests = hooks.onRenderChests;
  if (typeof hooks.onRenderMemories === "function") onRenderMemories = hooks.onRenderMemories;
  if (typeof hooks.onRenderTerritories === "function") onRenderTerritories = hooks.onRenderTerritories;
  if (typeof hooks.onRenderSupplyPosts === "function") onRenderSupplyPosts = hooks.onRenderSupplyPosts;
  if (typeof hooks.onRenderDailyRoute === "function") onRenderDailyRoute = hooks.onRenderDailyRoute;
}

export function refreshAllMapLayers() {
  if (onRenderChests) onRenderChests();
  if (onRenderTerritories) onRenderTerritories();
  if (onRenderMemories) onRenderMemories();
  if (onRenderSupplyPosts) onRenderSupplyPosts();
  if (onRenderDailyRoute) onRenderDailyRoute();
}

export function getCurrentActiveTab() {
  return currentActiveTab;
}

export function setCurrentActiveTab(tab) {
  currentActiveTab = tab || null;
}

export function isSheetOpen() {
  const backdrop = document.getElementById("modalBackdrop");
  return Boolean(backdrop && backdrop.classList.contains("open"));
}

export function syncDockActiveState() {
  document.querySelectorAll(".dock-btn").forEach(btn => {
    btn.classList.toggle("active", Boolean(currentActiveTab) && btn.dataset.tab === currentActiveTab);
  });
}

export function formatRemainingMs(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${min}:${String(remSec).padStart(2, "0")}`;
}

export function triggerSecretEgg(eggId, label, bonusBerries = 0) {
  if (!Array.isArray(state.secretEggsFound)) state.secretEggsFound = [];
  const isFirstTime = !state.secretEggsFound.includes(eggId);
  if (isFirstTime) {
    state.secretEggsFound.push(eggId);
    if (bonusBerries > 0) state.berries += bonusBerries;
    playFeedback("open");
    saveProgress();
    if (onAfterSheetClose) onAfterSheetClose();
    showToast(`🥚 ¡Easter Egg (${state.secretEggsFound.length}): ${label}${bonusBerries ? ` +${bonusBerries} 💰` : ""}!`);
    return true;
  }
  showToast(`🥚 ${label}`);
  return false;
}

export function getCurrentWeatherObj() {
  return SEA_WEATHER_EVENTS.find(w => w.id === state.weatherId) || SEA_WEATHER_EVENTS[0];
}

export function syncWeatherVisualEffects() {
  const weather = getCurrentWeatherObj();
  for (const w of SEA_WEATHER_EVENTS) {
    document.body.classList.toggle(`weather-${w.id}`, w.id === weather.id);
  }
  if (onWeatherVisualSync) onWeatherVisualSync(weather);
}

export function getBuffDetailText(kind) {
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

export function getActiveBuffSummaryList() {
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
    `📏 <strong>Alcance actual:</strong> ${activeRadius} m (base 35 m${weather.bonusRadius ? ` ${weather.bonusRadius > 0 ? "+" : ""}${weather.bonusRadius} m clima` : ""}${state.magnetCharges > 0 ? " +35 m imán" : ""}${hasCrewPerk("nami_log") ? " +4 m Nami" : ""}${relicBonuses.radiusBonus ? ` +${relicBonuses.radiusBonus} m reliquias` : ""}${onTerritoryReachBonus() ? " +22 m en territorio" : ""})`,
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

export function showWantedAndProfileSheet() {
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

export function showMapPointBuffsSheet(lat, lon) {
  const weather = getCurrentWeatherObj();
  const placeInfo = onResolvePlaceLabel
    ? onResolvePlaceLabel(lat, lon, state.customLandmarks, state.territories)
    : { placeName: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, coordsText: `${lat.toFixed(5)}, ${lon.toFixed(5)}` };
  const distToPlayer = onDistanceMeters
    ? Math.round(onDistanceMeters(state.lat, state.lon, lat, lon))
    : 0;
  const activeRadius = getActiveOpenRadius();
  const inReach = distToPlayer <= activeRadius;
  const nearTerr = (state.territories || []).find(
    t => typeof t.lat === "number" && typeof t.lon === "number" && onDistanceMeters &&
         onDistanceMeters(lat, lon, t.lat, t.lon) <= (t.radius || getTerritoryRadiusForLevel(t.level || 1))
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

function formatRemainingMs(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${min}:${String(remSec).padStart(2, "0")}`;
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
