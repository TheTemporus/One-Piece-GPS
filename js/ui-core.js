import {
  DEVIL_FRUIT_CATALOG,
  GPS_POINTER_STYLES,
  SEA_WEATHER_EVENTS,
  WANTED_TIERS,
  getActiveOpenRadius,
  getDevilFruitBonuses,
  getEquippedTitleObj,
  getLocalDayKey,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
  getWantedTier,
  isMagnetActive,
  saveProgress,
  state
} from "./state.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/`/g, "&#96;");
}

function isPointerUnlocked(style) {
  if (!style) return false;
  if (style.starter) return true;
  const unlocked = Array.isArray(state.unlockedPointerIds) ? state.unlockedPointerIds : ["compass_gold"];
  return unlocked.includes(style.id);
}

let toastTimer = null;
let audioCtx = null;
let currentActiveTab = null;

let onSyncDockActiveState = () => {};
let onAfterSheetOpen = () => {};
let onAfterSheetClose = () => {};
let onBeforeCancelMinigame = () => {};
let onWeatherVisualSync = () => {};
let onTerritoryReachBonus = () => 0;
let onResolvePlaceLabel = () => ({ placeName: "Ubicación", coordsText: "" });
let onDistanceMeters = () => 999999;
let onPointerStyleChange = () => {};
let onHudSync = () => {};

export function registerUiCoreHooks(hooks = {}) {
  if (typeof hooks.onSyncDockActiveState === "function") onSyncDockActiveState = hooks.onSyncDockActiveState;
  if (typeof hooks.onAfterSheetOpen === "function") onAfterSheetOpen = hooks.onAfterSheetOpen;
  if (typeof hooks.onAfterSheetClose === "function") onAfterSheetClose = hooks.onAfterSheetClose;
  if (typeof hooks.onBeforeCancelMinigame === "function") onBeforeCancelMinigame = hooks.onBeforeCancelMinigame;
  if (typeof hooks.onWeatherVisualSync === "function") onWeatherVisualSync = hooks.onWeatherVisualSync;
  if (typeof hooks.onTerritoryReachBonus === "function") onTerritoryReachBonus = hooks.onTerritoryReachBonus;
  if (typeof hooks.onResolvePlaceLabel === "function") onResolvePlaceLabel = hooks.onResolvePlaceLabel;
  if (typeof hooks.onDistanceMeters === "function") onDistanceMeters = hooks.onDistanceMeters;
  if (typeof hooks.onPointerStyleChange === "function") onPointerStyleChange = hooks.onPointerStyleChange;
  if (typeof hooks.onHudSync === "function") onHudSync = hooks.onHudSync;
}

export function equipPointerStyle(styleId) {
  const list = Array.isArray(GPS_POINTER_STYLES) ? GPS_POINTER_STYLES : [];
  const chosen = list.find(s => s.id === styleId);
  if (!chosen) return;
  if (!isPointerUnlocked(chosen)) {
    showToast(`🔒 Estilo bloqueado: ${chosen.name} (${chosen.rarity || "Especial"})`);
    return;
  }
  state.pointerStyleId = chosen.id;
  saveProgress();
  onPointerStyleChange(chosen.id);
  onHudSync();
  showToast(`🧭 Estilo GPS equipado: ${chosen.name}`);
  showWantedAndProfileSheet();
}
window.equipPointerStyle = equipPointerStyle;

export function getCurrentActiveTab() {
  return currentActiveTab;
}

export function setCurrentActiveTab(tab) {
  currentActiveTab = tab || null;
}

export function syncDockActiveState(tabId = currentActiveTab) {
  currentActiveTab = tabId || null;
  onSyncDockActiveState(currentActiveTab);
}

export function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

export function getAudioContext() {
  if (!state.soundFeedback) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq = 520, duration = 0.11, type = "triangle", gainPeak = 0.08, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startAt = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  } catch (_) {}
}

export function vibratePattern(pattern) {
  if (!state.soundFeedback) return;
  try {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  } catch (_) {}
}

export function playFeedback(kind = "ping") {
  if (!state.soundFeedback) return;
  if (kind === "ping") {
    playTone(660, 0.09, "sine", 0.07, 0);
    playTone(880, 0.12, "sine", 0.07, 0.08);
    vibratePattern(35);
  } else if (kind === "open") {
    playTone(523.25, 0.10, "triangle", 0.09, 0);
    playTone(659.25, 0.10, "triangle", 0.09, 0.09);
    playTone(783.99, 0.16, "triangle", 0.10, 0.18);
    vibratePattern([40, 30, 60]);
  } else if (kind === "trap") {
    playTone(220, 0.16, "sawtooth", 0.08, 0);
    playTone(155, 0.22, "sawtooth", 0.08, 0.12);
    vibratePattern([90, 50, 110]);
  } else if (kind === "weather") {
    playTone(440, 0.12, "sine", 0.06, 0);
    playTone(587.33, 0.16, "sine", 0.06, 0.11);
    vibratePattern(45);
  }
}

export function formatRemainingMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function getCurrentWeatherObj() {
  return SEA_WEATHER_EVENTS.find(w => w.id === state.weatherId) || SEA_WEATHER_EVENTS[0];
}

export function syncWeatherVisualEffects() {
  const weather = getCurrentWeatherObj();
  document.body.dataset.weather = weather.id;
  Array.from(document.body.classList).forEach(cls => {
    if (cls.startsWith("weather-")) document.body.classList.remove(cls);
  });
  if (weather && weather.id) {
    document.body.classList.add(`weather-${weather.id}`);
  }
  onWeatherVisualSync(weather);
}

export function triggerSecretEgg(eggId, label, bonusBerries = 30) {
  if (!Array.isArray(state.secretEggsFound)) state.secretEggsFound = [];
  if (state.secretEggsFound.includes(eggId)) return false;
  state.secretEggsFound.push(eggId);
  if (bonusBerries > 0) state.berries += bonusBerries;
  playFeedback("open");
  saveProgress();
  showToast(`🥚 ¡Huevo de Pascua! ${label}${bonusBerries > 0 ? ` (+${bonusBerries} 💰)` : ""}`);
  return true;
}

export function unlockFunnyAchievement(achId) {
  if (!Array.isArray(state.unlockedFunnyIds)) state.unlockedFunnyIds = [];
  if (state.unlockedFunnyIds.includes(achId)) return;
  state.unlockedFunnyIds.push(achId);
  saveProgress();
}

export function checkEasterEggs(context = "tick") {
  if (!state.hasRealGps || !state.gpsGraceDone) return;
  const now = new Date();
  const hh = now.getHours();
  const mm = now.getMinutes();
  const dayKey = getLocalDayKey(now.getTime());

  if (hh === 0 && mm === 0) {
    triggerSecretEgg("midnight_luffy", "Medianoche en el Grand Line: ¡hora de zarpar sin sueño!", 35);
  }
  if (state.berries === 777) {
    triggerSecretEgg("lucky_777", "¡777 Berries exactos! Golpe de suerte de la tripulación", 50);
  }
  if (context === "open" && state.lastEasterKey !== dayKey) {
    state.lastEasterKey = dayKey;
  }
}

export function setGpsWarning(msg = "") {
  state.gpsWarningText = msg;
  updateGpsWarningBanner();
}

export function updateGpsWarningBanner() {
  const el = document.getElementById("gpsWarningBanner");
  if (!el) return;
  if (!state.gpsWarningText) {
    el.classList.remove("show");
    el.textContent = "";
    return;
  }
  el.textContent = `⚠️ ${state.gpsWarningText}`;
  el.classList.add("show");
}

export function openSheet(html, cancelActiveGame = true) {
  if (cancelActiveGame) {
    onBeforeCancelMinigame();
  }
  const backdrop = document.getElementById("modalBackdrop");
  const card = document.getElementById("sheetCard");
  if (!backdrop || !card) return;
  card.innerHTML = html;
  backdrop.classList.add("open");
  onAfterSheetOpen();
}

export function closeSheet() {
  const backdrop = document.getElementById("modalBackdrop");
  if (backdrop) backdrop.classList.remove("open");
  onAfterSheetClose();
}
window.closeSheet = closeSheet;

export function getBuffDetailText(detailKey) {
  const wanted = getWantedTier();
  const curWeather = getCurrentWeatherObj();
  const cyc = getSevenDayCycleInfo();
  const fruitBonuses = getDevilFruitBonuses();
  const relicBonuses = getRelicBonuses();
  const titleObj = getEquippedTitleObj();
  const terrBonus = onTerritoryReachBonus();
  const totalOpenRadius = getActiveOpenRadius(terrBonus);

  if (detailKey === "weather") {
    return `${curWeather.emoji} ${curWeather.name}: ${curWeather.desc} (x${curWeather.berryMult} Berries · alcance ${totalOpenRadius} m)`;
  }
  if (detailKey === "cycle") {
    return `📅 Día ${cyc.dayIndexInCycle + 1}/7 del ciclo · Racha diaria: ${state.dailyStreak}d · Racha de victorias: ${state.streakCount}`;
  }
  if (detailKey === "title") {
    return `🏅 Título equipado: "${titleObj.title}" (+${titleObj.lootPct || 0}% botín) · ${wanted.emoji} ${wanted.title} (x${wanted.lootMult} botín)`;
  }
  if (detailKey === "magnet") {
    const now = Date.now();
    const active = isMagnetActive(now);
    const stock = state.inventory?.magnet || 0;
    const remMs = Math.max(0, Number(state.magnetExpiresAt || 0) - now);
    const remTxt = active
      ? ` · activo (${formatRemainingMs(remMs)} restantes)`
      : " · inactivo (dura 5 min al activarlo)";
    return `🧲 Imán: ${stock} en inventario${remTxt} (+35 m alcance durante 5 minutos)`;
  }
  if (detailKey === "shield") {
    return `🛡️ Escudo de Tripulación (x${state.inventory.shield || 0}): anula derrota y conserva racha si fallas un encuentro`;
  }
  if (detailKey === "territories") {
    return `🏴‍☠️ Territorios (${(state.territories || []).length}): cobran tributo diario al estar dentro de su radio${terrBonus > 0 ? " (+22 m alcance activo aquí)" : ""}`;
  }
  if (detailKey === "rum") {
    return `🍶 Sake de Binks: x2 Berries en los próximos ${state.doubleLootCharges || 0} encuentros ganados`;
  }
  if (detailKey === "frenzy") {
    return `🍖 Cebo de Marea Salvaje: +15% Berries en los próximos ${state.frenzyCharges || 0} encuentros ganados`;
  }
  if (detailKey === "local_radar") {
    const charges = Number(state.localRadarCharges || 0);
    const plural = charges === 1 ? "uso restante" : "usos restantes";
    return `📡 Radar Local de Caleta (${charges} ${plural}): mantén pulsado un punto del mapa (95 m) y recoge 1 tesoro (1 uso)`;
  }
  if (detailKey === "loot_up") {
    return `⚓ Mejora permanente de botín: +${state.lootBonusPct}% · Frutas: +${fruitBonuses.lootBonusPct}% · Reliquias: +${relicBonuses.lootBonusPct}%`;
  }
  return `🧭 Alcance actual: ${totalOpenRadius} m · ${wanted.title}`;
}

export function showWantedAndProfileSheet() {
  const wanted = getWantedTier();
  const nextTier = WANTED_TIERS.find(t => t.minScore > state.wantedScore);
  const titleObj = getEquippedTitleObj();
  const fruitBonuses = getDevilFruitBonuses();
  const relicBonuses = getRelicBonuses();

  const ownedFruits = Array.isArray(state.devilFruits) ? state.devilFruits : [];
  const fruitsSummaryHtml = ownedFruits.length
    ? ownedFruits.slice(0, 8).map(f => {
        const def = DEVIL_FRUIT_CATALOG.find(d => d.id === f.id);
        if (!def) return "";
        return `<span class="badge badge-gold" style="margin:2px;">${escapeHtml(def.emoji)} ${escapeHtml(def.name)}${f.awakened ? " ✨" : (f.count > 1 ? ` x${f.count}` : "")}</span>`;
      }).join(" ")
    : `<span class="card-sub">Aún no has comido ninguna Fruta del Diablo. ¡Salen en cofres y combates!</span>`;

  const pointerList = Array.isArray(GPS_POINTER_STYLES) ? GPS_POINTER_STYLES : [];
  const activeStyleId = state.pointerStyleId || pointerList[0]?.id || "";
  const pointerCardsHtml = pointerList.length
    ? pointerList.map(st => {
        const unlocked = isPointerUnlocked(st);
        const isEquipped = unlocked && st.id === activeStyleId;
        const safeId = escapeAttr(st.id);
        const statusBadge = isEquipped
          ? '<span class="badge badge-gold">Equipado</span>'
          : (!unlocked ? `<span class="badge badge-wood">🔒 ${escapeHtml(st.rarity || "Bloqueado")}</span>` : "");
        const btnHtml = isEquipped
          ? `<button class="btn-secondary" onclick="equipPointerStyle('${safeId}')">Activo</button>`
          : (unlocked
              ? `<button class="btn-gold" onclick="equipPointerStyle('${safeId}')">Usar</button>`
              : `<span class="badge badge-wood">Bloqueado</span>`);
        return `
          <div class="card-row" style="margin-top:6px;opacity:${unlocked ? "1" : "0.72"};${isEquipped ? "border-color:rgba(56,189,248,0.65);background:rgba(56,189,248,0.12);" : ""}">
            <div>
              <div class="card-title">${escapeHtml(st.emoji || "🧭")} ${escapeHtml(st.name)} ${statusBadge}</div>
              <div class="card-sub">${escapeHtml(st.desc || "Estilo de puntero GPS")}</div>
            </div>
            ${btnHtml}
          </div>
        `;
      }).join("")
    : `<div class="card-sub">No hay estilos de GPS configurados en GPS_POINTER_STYLES.</div>`;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">${escapeHtml(wanted.emoji)} Cartel de Se Busca y Perfil</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-row" style="border-color:rgba(251,191,36,0.55);background:rgba(251,191,36,0.1);">
      <div>
        <div class="card-title" style="font-size:15px;">"${escapeHtml(titleObj.title)}" · ${escapeHtml(wanted.title)}</div>
        <div class="card-sub">
          Recompensa estimada: <strong>${Number(wanted.bounty || 0).toLocaleString("es-ES")} Berries</strong> · Puntos Wanted: <strong>${state.wantedScore}</strong><br/>
          Botín por Wanted: <strong>x${wanted.lootMult}</strong> · Riesgo al caer: <strong>x${wanted.penaltyMult}</strong> · Título: <strong>+${titleObj.lootPct || 0}%</strong><br/>
          Frutas (${ownedFruits.length}/${DEVIL_FRUIT_CATALOG.length}): <strong>+${fruitBonuses.lootBonusPct}% botín</strong> · Reliquias (${relicBonuses.ownedCount}): <strong>+${relicBonuses.lootBonusPct}% botín</strong><br/>
          ${nextTier ? `Siguiente nivel (${escapeHtml(nextTier.title)}): <strong>${nextTier.minScore} pts</strong>` : "¡Nivel máximo de Emperador alcanzado!"}
        </div>
        <div style="margin-top:6px;">${fruitsSummaryHtml}</div>
      </div>
    </div>
    <div style="margin-top:10px;">
      <div class="card-title" style="margin-bottom:4px;">🧭 Estilos de puntero GPS</div>
      ${pointerCardsHtml}
    </div>
    <div class="control-row" style="margin-top:10px;">
      <button class="btn-gold" onclick="closeSheet()">Seguir explorando</button>
    </div>
  `);
}

export function showMapPointBuffsSheet(lat, lon) {
  const now = Date.now();
  const curWeather = getCurrentWeatherObj();
  const wanted = getWantedTier();
  const fruitBonuses = getDevilFruitBonuses();
  const relicBonuses = getRelicBonuses();
  const titleObj = getEquippedTitleObj();
  const terrBonus = onTerritoryReachBonus();
  const activeRadius = getActiveOpenRadius(terrBonus);
  const placeInfo = onResolvePlaceLabel(lat, lon, state.customLandmarks, state.territories);
  const hasPos = state.hasRealGps && typeof state.lat === "number" && typeof state.lon === "number";
  const distFromPlayer = hasPos ? `${Math.round(onDistanceMeters(state.lat, state.lon, lat, lon))} m` : "Sin GPS";

  const insideTerr = (state.territories || []).find(t => {
    if (typeof t.lat !== "number" || typeof t.lon !== "number") return false;
    const rad = t.radius || getTerritoryRadiusForLevel(t.level || 1);
    return onDistanceMeters(lat, lon, t.lat, t.lon) <= rad;
  });

  const activeBuffs = [];
  if (isMagnetActive(now)) {
    const remMs = Math.max(0, Number(state.magnetExpiresAt || 0) - now);
    activeBuffs.push(`🧲 Imán (${formatRemainingMs(remMs)} restantes · +35 m)`);
  } else if ((state.inventory?.magnet || 0) > 0) {
    activeBuffs.push(`🧲 Imán disponible (${state.inventory.magnet} · 5 min al activar · +35 m)`);
  }
  if (state.doubleLootCharges > 0) activeBuffs.push(`🍶 Sake de Binks (${state.doubleLootCharges} cargas · x2 Berries)`);
  if (state.frenzyCharges > 0) activeBuffs.push(`🍖 Cebo de Marea Salvaje (${state.frenzyCharges} cargas · +15% Berries)`);
  if ((state.localRadarCharges || 0) > 0) {
    const radarCharges = Number(state.localRadarCharges || 0);
    activeBuffs.push(`📡 Radar Local (${radarCharges} ${radarCharges === 1 ? "uso" : "usos"} · 95 m)`);
  }
  if ((state.inventory.shield || 0) > 0) activeBuffs.push(`🛡️ Escudo de Tripulación (x${state.inventory.shield})`);
  if (state.lootBonusPct > 0) activeBuffs.push(`⚓ Mejora de Botín (+${state.lootBonusPct}%)`);
  if (insideTerr) {
    const terrLabel = insideTerr.customName?.trim() || insideTerr.name || "Territorio";
    activeBuffs.push(`🏴‍☠️ Dentro de territorio: ${terrLabel} (Nv.${insideTerr.level || 1})`);
  }

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">🧭 Estado de la Zona y Bufos</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    <div class="card-row">
      <div>
        <div class="card-title">📍 ${escapeHtml(placeInfo.placeName)}</div>
        <div class="card-sub">🌐 ${escapeHtml(placeInfo.coordsText)} · Distancia: <strong>${escapeHtml(distFromPlayer)}</strong> · Radio de apertura: <strong>${activeRadius} m</strong></div>
      </div>
    </div>
    <div class="card-row">
      <div>
        <div class="card-title">${escapeHtml(curWeather.emoji)} Clima: ${escapeHtml(curWeather.name)}</div>
        <div class="card-sub">${escapeHtml(curWeather.desc)} · Multiplicador de Berries: <strong>x${curWeather.berryMult}</strong></div>
      </div>
    </div>
    <div class="card-row">
      <div>
        <div class="card-title">⚡ Bonificaciones activas de capitán</div>
        <div class="card-sub">
          Título: <strong>${escapeHtml(titleObj.title)}</strong> (+${titleObj.lootPct || 0}%) · Wanted: <strong>x${wanted.lootMult}</strong> · Frutas (${fruitBonuses.ownedCount}/${DEVIL_FRUIT_CATALOG.length}): <strong>+${fruitBonuses.lootBonusPct}%</strong> · Reliquias (${relicBonuses.ownedCount}): <strong>+${relicBonuses.lootBonusPct}%</strong><br/>
          ${activeBuffs.length ? activeBuffs.map(b => `• ${escapeHtml(b)}`).join("<br/>") : "• Sin bufos temporales extra ahora mismo (puedes comprar en Tienda)."}
        </div>
      </div>
    </div>
    <div class="control-row">
      <button class="btn-gold" onclick="closeSheet()">Entendido</button>
    </div>
  `);
}