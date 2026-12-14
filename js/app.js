import {
  AUTO_SPAWN_INTERVAL_MS,
  LOGPOSE_MODES,
  getLocalDayKey,
  loadSave,
  rotateSeaWeatherIfNeeded,
  saveProgress,
  state
} from "./state.js";
import {
  checkEasterEggs,
  closeSheet,
  formatRemainingMs,
  getAudioContext,
  getCurrentWeatherObj,
  playFeedback,
  setCurrentActiveTab,
  showToast,
  showWantedAndProfileSheet,
  syncDockActiveState,
  triggerSecretEgg
} from "./ui-core.js";
import {
  applyPointerVisualStyle,
  enableDeviceCompass,
  map,
  openClassicRadarModal,
  renderDailyRoute,
  renderMemories,
  renderSupplyPosts,
  renderTavernNodes,
  renderTerritories,
  startGpsWatch,
  startMapUiLoops,
  syncDiceVisibility,
  syncMapFloatingButtons,
  updateHud
} from "./map-ui.js";
import {
  cancelMinigame,
  ensureSupplyPostsAround,
  ensureTavernNodesAround,
  generateChests,
  getDiceRemainingMs,
  pruneExpiredSupplyPosts,
  pruneExpiredTavernNodes,
  stepEnemiesPatrol,
  stepEnemyProximityAttacks,
  syncBusterCallSchedule
} from "./encounters.js";
import { isMinigameActive } from "./minigames.js";
import {
  renderConfigSheet,
  renderInventorySheet,
  renderMissionsSheet,
  renderShopSheet
} from "./sheets.js";

window.formatRemainingMs = formatRemainingMs;
window.cancelMinigame = cancelMinigame;
window.closeSheet = closeSheet;

const ENEMY_PATROL_INTERVAL_MS = 4500;
const PROXIMITY_CHECK_INTERVAL_MS = 1500;
let compassTapCount = 0;

function hasCoords(lat, lon) {
  return typeof lat === "number" && typeof lon === "number" && !Number.isNaN(lat) && !Number.isNaN(lon);
}

function checkAndResetDailyRouteIfNeeded(nowTs = Date.now()) {
  const now = new Date(nowTs);
  const todayKey = getLocalDayKey(nowTs);
  const isEndOfDayCutoff = now.getHours() === 23 && now.getMinutes() >= 59;
  const dayChanged = Boolean(state.dailyRouteDayKey && state.dailyRouteDayKey !== todayKey);

  if (!state.dailyRouteDayKey) {
    state.dailyRouteDayKey = todayKey;
  }

  if (dayChanged || (isEndOfDayCutoff && state.dailyRouteLastResetKey !== todayKey)) {
    state.dailyRoute = [];
    state.dailyRouteDayKey = todayKey;
    if (isEndOfDayCutoff) {
      state.dailyRouteLastResetKey = todayKey;
    }
    saveProgress();
    renderDailyRoute();
    if (dayChanged) {
      showToast("🗺️ Nuevo día: recorrido diario reiniciado a cero");
    }
  }
}

function setActiveTab(tab) {
  setCurrentActiveTab(tab || null);
  syncDockActiveState();

  if (tab === "chests") {
    document.getElementById("modalBackdrop")?.classList.remove("open");
    setCurrentActiveTab("chests");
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

document.addEventListener("pointerdown", () => {
  if (state.soundFeedback) {
    getAudioContext();
  }
}, { passive: true });

document.getElementById("modalBackdrop")?.addEventListener("click", e => {
  const backdrop = document.getElementById("modalBackdrop");
  if (backdrop && e.target === backdrop) {
    cancelMinigame(false, isMinigameActive());
  }
});

document.getElementById("wantedChip")?.addEventListener("click", () => {
  showWantedAndProfileSheet();
});

document.querySelectorAll(".dock-btn").forEach(btn => {
  btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
});

document.getElementById("centerBtn")?.addEventListener("click", () => {
  if (!hasCoords(state.lat, state.lon)) {
    showToast("Esperando señal GPS para centrar el mapa");
    return;
  }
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
  if (!state.hasRealGps || !state.gpsGraceDone || !hasCoords(state.lat, state.lon)) {
    showToast("Espera a tener señal GPS real (y los 20 s de gracia) para tirar el dado");
    return;
  }
  state.lastDiceRollAt = now;
  syncDiceVisibility(now);
  saveProgress();
  void generateChests(30, false);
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
  const nowTs = Date.now();
  checkAndResetDailyRouteIfNeeded(nowTs);

  const weatherChanged = rotateSeaWeatherIfNeeded(nowTs, false);
  if (weatherChanged) {
    saveProgress();
    updateHud();
    const wObj = getCurrentWeatherObj();
    playFeedback("weather");
    showToast(`🌦️ Cambio de clima (15 min): ${wObj.emoji} ${wObj.name}`);
  }

  const prunedPosts = pruneExpiredSupplyPosts(nowTs);
  const prunedTaverns = pruneExpiredTavernNodes(nowTs);
  if (prunedPosts > 0) {
    renderSupplyPosts();
  }
  if (prunedTaverns > 0) {
    renderTavernNodes();
  }
  if (prunedPosts > 0 || prunedTaverns > 0) {
    saveProgress();
  }

  if (state.hasRealGps && state.gpsGraceDone && hasCoords(state.lat, state.lon)) {
    syncBusterCallSchedule(nowTs);
    void ensureSupplyPostsAround(state.lat, state.lon);
    void ensureTavernNodesAround(state.lat, state.lon);
    renderTavernNodes();
    if (state.autoRespawn) {
      const activeOpen = (state.chests || []).filter(c => !c.opened).length;
      if (activeOpen < 15) {
        void generateChests(18, true);
      }
    }
  }
}, AUTO_SPAWN_INTERVAL_MS);

setInterval(() => {
  void stepEnemiesPatrol();
}, ENEMY_PATROL_INTERVAL_MS);

setInterval(() => {
  if (state.hasRealGps && state.gpsGraceDone && hasCoords(state.lat, state.lon) && !isMinigameActive()) {
    void stepEnemyProximityAttacks(Date.now());
  }
}, PROXIMITY_CHECK_INTERVAL_MS);

startMapUiLoops();
loadSave();
checkAndResetDailyRouteIfNeeded(Date.now());
applyPointerVisualStyle();
renderTerritories();
renderTavernNodes();
renderMemories();
renderDailyRoute();
updateHud();
checkEasterEggs("start");
startGpsWatch();