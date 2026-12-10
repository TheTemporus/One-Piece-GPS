import {
  AUTO_SPAWN_INTERVAL_MS,
  LOGPOSE_MODES,
  loadSave,
  rotateSeaWeatherIfNeeded,
  saveProgress,
  state
} from "./state.js";
import {
  checkEasterEggs,
  formatRemainingMs,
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
  renderTerritories,
  startGpsWatch,
  startMapUiLoops,
  syncDiceVisibility,
  syncMapFloatingButtons,
  updateHud
} from "./map-ui.js";
import {
  ensureSupplyPostsAround,
  generateChests,
  getDiceRemainingMs,
  maybeTriggerRandomBusterCall,
  stepEnemiesPatrol,
  triggerDenDenMushiFlash
} from "./encounters.js";
import {
  renderConfigSheet,
  renderInventorySheet,
  renderMissionsSheet,
  renderShopSheet
} from "./sheets.js";

window.formatRemainingMs = formatRemainingMs;

const ENEMY_PATROL_INTERVAL_MS = 4500;
let compassTapCount = 0;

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

document.getElementById("modalBackdrop")?.addEventListener("click", e => {
  if (e.target === document.getElementById("modalBackdrop")) {
    if (typeof window.cancelMinigame === "function") {
      window.cancelMinigame();
    } else {
      document.getElementById("modalBackdrop")?.classList.remove("open");
    }
  }
});

document.getElementById("wantedChip")?.addEventListener("click", () => {
  showWantedAndProfileSheet();
});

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
    showToast(`🎲 Dado en enfriamiento · Espera ${window.formatRemainingMs ? window.formatRemainingMs(rem) : Math.ceil(rem / 1000) + "s"}`);
    return;
  }
  state.lastDiceRollAt = now;
  syncDiceVisibility(now);
  saveProgress();
  void generateChests(8, false);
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
      void generateChests(5, true);
    }
  }
}, AUTO_SPAWN_INTERVAL_MS);

setInterval(() => {
  void stepEnemiesPatrol();
}, ENEMY_PATROL_INTERVAL_MS);

startMapUiLoops();
loadSave();
applyPointerVisualStyle();
renderTerritories();
renderMemories();
void ensureSupplyPostsAround(state.lat, state.lon);
renderDailyRoute();
updateHud();
checkEasterEggs("start");
startGpsWatch();
