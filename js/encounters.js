import {
  ADMIRAL_TEMPLATES,
  AMBUSH_COOLDOWN_MS,
  BUSTER_CALL_DURATION_MS,
  BUSTER_CALL_MAX_INTERVAL_MS,
  BUSTER_CALL_MIN_INTERVAL_MS,
  CREW_DEX_POOL,
  DEVIL_FRUIT_CATALOG,
  DICE_COOLDOWN_MS,
  ENDGAME_GOALS,
  ENEMY_TEMPLATES,
  FLASH_BOUNTY_TEMPLATES,
  MAGNET_DURATION_MS,
  MAX_ACTIVE_NODES,
  MAX_ACTIVE_TAVERN_ALLIES,
  MAX_TERRITORIES,
  RELIC_CATALOG,
  SHOP_ITEMS,
  SUPPLY_COOLDOWN_MS,
  SUPPLY_POST_LIFETIME_MS,
  TAVERN_ALLY_MAX_DURATION_MS,
  TAVERN_ALLY_MIN_DURATION_MS,
  TAVERN_ALLY_POOL,
  UNIFIED_TITLES_AND_ACHIEVEMENTS,
  defaultMissions,
  getActiveAllies,
  getActiveOpenRadius,
  getBusterCallIntervalMs,
  getDevilFruitBonuses,
  getEndgameProgress,
  getEquippedTitleObj,
  getLocalDayKey,
  getLowerProfileCost,
  getPortDiscountFactor,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTavernAllyBonuses,
  getTerritoryConquestCost,
  getTerritoryRadiusForLevel,
  getWantedTier,
  hasCrewPerk,
  pruneExpiredSupplyPostsList,
  pruneMemoriesSmart,
  publishMorgansEdition,
  saveProgress,
  state,
  syncDailyTracker
} from "./state.js";
import {
  bearingDegrees,
  distanceMeters,
  fetchOsmCandidates,
  fetchShopStopCandidates,
  fetchTavernCandidates,
  randomPointAround,
  resolvePlaceLabel
} from "./geo.js";
import { clearActiveMinigame, isRoundTransitionInProgress, startRandomMinigame } from "./minigames.js";
import {
  checkEasterEggs,
  closeSheet,
  formatRemainingMs,
  getCurrentWeatherObj,
  openSheet,
  playFeedback,
  registerUiCoreHooks,
  showToast,
  showWantedAndProfileSheet,
  syncWeatherVisualEffects,
  triggerSecretEgg,
  unlockFunnyAchievement
} from "./ui-core.js";
import {
  focusTerritoryMarkerOnMap,
  map,
  registerMapUiHooks,
  renderChests,
  renderMemories,
  renderSupplyPosts,
  renderTerritories,
  tryUnlockPointerFromTreasure,
  updateHud
} from "./map-ui.js";

const MIN_NODE_SEPARATION_M = 48;
const ENEMY_PROXIMITY_ATTACK_RADIUS_M = 32;
const ENEMY_ATTACK_COOLDOWN_MS = 28000;
const GLOBAL_ENEMY_LOSS_COOLDOWN_MS = 60000; // 1 minuto exacto sin ataques enemigos tras perder o huir
const ENEMY_CHEST_PICKUP_RADIUS_M = 35;
const ENEMY_CHEST_PICKUP_CHANCE = 0.25;
const ENEMY_RIVAL_FIGHT_RADIUS_M = 22;
const ENEMY_RIVAL_FIGHT_CHANCE = 0.04; // Muy rara vez (4% al coincidir muy cerca)
const ENEMY_RIVAL_FIGHT_COOLDOWN_MS = 120000; // 2 min entre peleas entre rivales
const enemyAttackCooldowns = new Map();
const enemyRivalFightCooldowns = new Map();

let activePokestopTimer = null;
let activeIntroTimer = null;
let pendingEpicCelebration = null;
let isClosingSheetInternally = false;
let isFinalizingEncounter = false;
let activeManagedTerritoryId = null;
let activeEnemyEncounterSession = null;
let lastBusterWarningAt = 0;

let onRenderMissionsSheet = () => {};
let onRenderInventorySheet = () => {};
let onRenderShopSheet = () => {};

function isAmbushNode(node) {
  return Boolean(node?.isAmbush);
}

function isEnemyNode(node) {
  if (!node) return false;
  return node.rarity?.kind === "enemy" || Boolean(node.rarity?.isAdmiral) || Boolean(node.isAdmiral);
}

function removeAmbushNodeIfNeeded(chest) {
  if (!chest || !isAmbushNode(chest)) return false;
  state.chests = (state.chests || []).filter(c => c.id !== chest.id);
  if (state.selectedChestId === chest.id) {
    state.selectedChestId = null;
  }
  if (state.activeChain?.chestId === chest.id) {
    state.activeChain = null;
  }
  return true;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeJsAttr(str) {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "\\x3c")
    .replace(/>/g, "\\x3e")
    .replace(/\n/g, " ")
    .replace(/\r/g, " ");
}

export function registerEncounterSheetHooks(hooks = {}) {
  if (typeof hooks.onRenderMissionsSheet === "function") onRenderMissionsSheet = hooks.onRenderMissionsSheet;
  if (typeof hooks.onRenderInventorySheet === "function") onRenderInventorySheet = hooks.onRenderInventorySheet;
  if (typeof hooks.onRenderShopSheet === "function") onRenderShopSheet = hooks.onRenderShopSheet;
}

function refreshTerritoryViews(terrId = activeManagedTerritoryId) {
  const isManagingFromMap = Boolean(
    terrId &&
    activeManagedTerritoryId === terrId &&
    (state.territories || []).some(t => t.id === terrId)
  );

  if (isManagingFromMap) {
    openTerritoryManageSheet(terrId);
    return;
  }

  onRenderInventorySheet("territories");
}

export function getGlobalEnemyCooldownRemainingMs(nowTs = Date.now()) {
  const until = Number(state.globalEnemyCooldownUntil || 0);
  if (!Number.isFinite(until) || until <= nowTs) return 0;
  return until - nowTs;
}

function setGlobalEnemyLossCooldown(nowTs = Date.now()) {
  state.globalEnemyCooldownUntil = Math.max(
    Number(state.globalEnemyCooldownUntil || 0),
    nowTs + GLOBAL_ENEMY_LOSS_COOLDOWN_MS
  );
}

// --- NOMBRES COMBINATORIOS SIN REPETIR (COFRES Y FAROS) ---
const CHEST_NAME_PARTS = {
  prefixes: ["Viejo", "Brumoso", "Hundido", "Dorado", "Sombrío", "Errante", "Salitre", "Ancestral", "Sagrado", "Tormentoso"],
  cores: ["Cofre", "Arcón", "Baúl", "Alijo", "Cofrecillo", "Relicario"],
  suffixes: ["del Corsario", "de la Calma", "Maldito", "del Abismo", "del Vigía", "de Marea", "Oculto", "Imperial", "de Bruma", "del Alba"]
};

const POST_NAME_PARTS = {
  prefixes: ["Faro", "Baliza", "Linterna", "Atalaya", "Torre", "Vela"],
  cores: ["de", "del", "sobre"],
  suffixes: ["Arrecife", "Bruma", "Escollo", "Cabo", "Rumbo", "Muelle", "Horizonte", "Siroco", "Canal", "Bajío"]
};

function collectActiveNodeNameSet(excludeId = null) {
  const used = new Set();
  for (const c of (state.chests || [])) {
    if (!c || c.opened || c.id === excludeId || !c.title) continue;
    used.add(String(c.title).trim().toLowerCase());
  }
  for (const p of (state.supplyPosts || [])) {
    if (!p || p.id === excludeId || !p.name) continue;
    used.add(String(p.name).trim().toLowerCase());
  }
  return used;
}

function buildUniqueComboName(parts, usedSet, isPost = false) {
  const { prefixes, cores, suffixes } = parts;
  const maxTries = prefixes.length * cores.length * suffixes.length * 2;
  for (let i = 0; i < maxTries; i++) {
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const c = cores[Math.floor(Math.random() * cores.length)];
    const s = suffixes[Math.floor(Math.random() * suffixes.length)];
    const candidate = isPost
      ? `${p} ${c} ${s}`.replace(/\s+/g, " ").trim()
      : `${c} ${p} ${s}`.replace(/\s+/g, " ").trim();
    const key = candidate.toLowerCase();
    if (!usedSet.has(key)) {
      usedSet.add(key);
      return candidate;
    }
  }
  const base = isPost
    ? `${prefixes[0]} ${cores[0]} ${suffixes[0]}`
    : `${cores[0]} ${prefixes[0]} ${suffixes[0]}`;
  let idx = 2;
  while (usedSet.has(`${base} #${idx}`.toLowerCase())) idx++;
  const finalName = `${base} #${idx}`;
  usedSet.add(finalName.toLowerCase());
  return finalName;
}

export function generateUniqueChestName(chestId = null) {
  return buildUniqueComboName(CHEST_NAME_PARTS, collectActiveNodeNameSet(chestId), false);
}

export function generateUniqueSupplyPostName(postId = null) {
  return buildUniqueComboName(POST_NAME_PARTS, collectActiveNodeNameSet(postId), true);
}

// --- VENTA DE TERRITORIOS (50% DE LO INVERTIDO) ---
export function getTerritorySellValue(terr) {
  if (!terr) return 0;
  const lvl = Math.max(1, Number(terr.level || 1));
  const baseConquest = getTerritoryConquestCost(0);
  const upgradesSpent = ((lvl * (lvl - 1)) / 2) * 140;
  const extraInvested = Math.max(0, Number(terr.pendingInvestment || 0));
  const totalInvested = Math.max(
    baseConquest,
    Number(terr.totalInvested || 0) || (baseConquest + upgradesSpent + extraInvested)
  );
  return Math.max(20, Math.round(totalInvested * 0.5));
}

export function sellTerritory(terrId) {
  if (!terrId || !Array.isArray(state.territories)) return 0;
  const idx = state.territories.findIndex(t => t.id === terrId);
  if (idx === -1) return 0;
  const terr = state.territories[idx];
  const refund = getTerritorySellValue(terr);
  state.territories.splice(idx, 1);
  if (activeManagedTerritoryId === terrId) {
    activeManagedTerritoryId = null;
  }
  state.berries = (Number(state.berries) || 0) + refund;
  saveProgress();
  renderTerritories();
  renderSupplyPosts();
  updateHud();
  return refund;
}

export function confirmAndSellTerritory(terrId, onAfterSell = null) {
  const terr = (state.territories || []).find(t => t.id === terrId);
  if (!terr) {
    showToast("Territorio no encontrado");
    return false;
  }
  const refund = getTerritorySellValue(terr);
  const label = getTerritoryDisplayName(terr);
  const ok = window.confirm(
    `¿Vender "${label}" por ${refund} Berries (50% de lo invertido)? Perderás la propiedad de este territorio.`
  );
  if (!ok) return false;

  const earned = sellTerritory(terrId);
  playFeedback("open");
  showToast(`🏴‍☠️ "${label}" vendido por +${earned} Berries (50% reembolso)`);

  isClosingSheetInternally = true;
  try {
    closeSheet();
  } finally {
    isClosingSheetInternally = false;
  }

  onRenderInventorySheet("territories");
  if (typeof onAfterSell === "function") onAfterSell(earned);
  return true;
}
window.sellTerritory = sellTerritory;
window.confirmAndSellTerritory = confirmAndSellTerritory;

// --- RONDAS PROGRESIVAS ---
export function getEffectiveEncounterRounds(chest) {
  if (!chest) return 1;
  const baseRounds = Number(chest.rounds || chest.rarity?.rounds || 1) || 1;
  if (chest.isBusterCall || chest.isAdmiral) return Math.max(3, baseRounds);
  if (chest.isAmbush) return Math.max(2, baseRounds);
  if (chest.rarity?.kind === "enemy") return Math.max(2, baseRounds);
  if (chest.rarity?.id === "cursed") return Math.max(3, baseRounds);
  if (chest.rarity?.id === "gold") return Math.max(2, baseRounds);
  return Math.max(1, baseRounds);
}

// --- INTRODUCCIÓN ÉPICA ANTES DEL MINIJUEGO / CONQUISTA ---
function clearEpicIntroTimer() {
  if (activeIntroTimer) {
    clearTimeout(activeIntroTimer);
    activeIntroTimer = null;
  }
}

function shouldShowEpicIntro(chest) {
  if (!chest) return false;
  if (chest.isBusterCall || chest.isAdmiral || chest.isAmbush) return true;
  if (chest.rarity?.kind === "enemy") return true;
  if (chest.rarity?.id === "gold" || chest.rarity?.id === "cursed") return true;
  return false;
}

function showEpicEncounterIntro(chest, onProceed) {
  clearEpicIntroTimer();
  const rounds = getEffectiveEncounterRounds(chest);
  const kind = chest.isBusterCall ? "buster_call" : (chest.isAmbush ? "ambush" : (chest.rarity?.kind === "enemy" ? "enemy" : (chest.rarity?.id || "chest")));
  const riskLabel =
    chest.isBusterCall || chest.isAdmiral ? "🚨 Buster Call · Amenaza Máxima" :
    chest.rarity?.id === "cursed" ? "☠️ Cofre Maldito · Riesgo Alto" :
    chest.rarity?.id === "gold" ? "👑 Cofre de Oro · Botín Valioso" :
    chest.isAmbush ? "⚠️ Emboscada · Sorpresa Hostil" :
    "⚔️ Combate · Enfrentamiento";

  const lootHint = chest.rarity?.kind === "enemy"
    ? "Berries, Recompensa Wanted, Fruta o Reliquia"
    : "Berries, Sake/Imán, posibilidad de Fruta o Reliquia";

  let started = false;
  const launchNow = () => {
    if (started) return;
    started = true;
    clearEpicIntroTimer();
    onProceed();
  };

  playFeedback(chest.rarity?.kind === "enemy" || chest.isAmbush ? "trap" : "ping");

  openSheet(`
    <div class="epic-intro-card epic-rarity-${escapeHtml(kind)}">
      <div class="epic-intro-kicker">${escapeHtml(riskLabel)}</div>
      <h2 class="epic-intro-title">${escapeHtml(chest.rarity?.emoji || "⚔️")} ${escapeHtml(chest.title)}</h2>
      <p class="epic-intro-sub">${escapeHtml(chest.rarity?.name || "Encuentro")} · ${rounds > 1 ? `¡${rounds} rondas con dificultad en aumento!` : "¡Prepárate para el reto!"}</p>
      <div class="epic-intro-meta">
        <span>🔁 ${rounds} ${rounds === 1 ? "ronda" : "rondas progresivas"}</span>
        <span>🎁 ${escapeHtml(lootHint)}</span>
      </div>
      <div class="epic-intro-actions">
        <button type="button" id="epicIntroGoBtn" class="btn-gold">⚡ Entrar ya</button>
      </div>
    </div>
  `, false);

  activeIntroTimer = setTimeout(launchNow, 1350);
  setTimeout(() => {
    const btn = document.getElementById("epicIntroGoBtn");
    if (btn) btn.addEventListener("click", launchNow, { once: true });
  }, 0);
}

function showTerritoryConquestIntro(territory, postName, onDone = null) {
  clearEpicIntroTimer();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearEpicIntroTimer();
    isClosingSheetInternally = true;
    try {
      closeSheet();
    } finally {
      isClosingSheetInternally = false;
    }
    if (typeof onDone === "function") onDone();
  };

  playFeedback("open");
  openSheet(`
    <div class="epic-intro-card epic-rarity-gold">
      <div class="epic-intro-kicker">🏴‍☠️ NUEVO TERRITORIO CONQUISTADO</div>
      <h2 class="epic-intro-title">🏴‍☠️ ${escapeHtml(territory?.name || `Territorio de ${postName}`)}</h2>
      <p class="epic-intro-sub">Bandera izada sobre <strong>${escapeHtml(postName)}</strong> · Bastión Nivel ${territory?.level || 1}</p>
      <div class="epic-intro-meta">
        <span>📡 Radio: ${territory?.radius || getTerritoryRadiusForLevel(1)} m</span>
        <span>💰 Tributo base: +${territory?.income || 30} Berries/día</span>
      </div>
      <div class="epic-intro-actions">
        <button type="button" id="epicTerritoryGoBtn" class="btn-gold">⚡ ¡A conquistar los mares!</button>
      </div>
    </div>
  `, false);

  activeIntroTimer = setTimeout(finish, 1850);
  setTimeout(() => {
    const btn = document.getElementById("epicTerritoryGoBtn");
    if (btn) btn.addEventListener("click", finish, { once: true });
  }, 0);
}

// --- ANIMACIÓN SÚPER ÉPICA AL SACAR FRUTA DEL DIABLO O RELIQUIA ---
export function showEpicDropCelebration(dropInfo, onDone = null) {
  if (!dropInfo) {
    if (typeof onDone === "function") onDone();
    return;
  }

  const badgeText =
    dropInfo.kind === "relic"
      ? "🏺 RELIQUIA ENCONTRADA"
      : dropInfo.isAwakening
        ? "⚡ DESPERTAR DE FRUTA DEL DIABLO"
        : "🍎 ¡FRUTA DEL DIABLO!";

  const rarityClass = dropInfo.isAwakening || dropInfo.kind === "relic" ? "mythical" : "gold";

  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    isClosingSheetInternally = true;
    try {
      closeSheet();
    } finally {
      isClosingSheetInternally = false;
    }
    if (typeof onDone === "function") onDone();
  };

  playFeedback("open");
  openSheet(`
    <div class="epic-drop-overlay epic-rarity-${rarityClass}">
      <div class="epic-drop-rays"></div>
      <div class="epic-drop-badge">${escapeHtml(badgeText)}</div>
      <div class="epic-drop-icon">${escapeHtml(dropInfo.emoji || (dropInfo.kind === "relic" ? "🏺" : "🍎"))}</div>
      <h2 class="epic-drop-name">${escapeHtml(dropInfo.name || "Hallazgo Legendario")}</h2>
      <p class="epic-drop-rarity">RAREZA: ${escapeHtml(String(dropInfo.rarityLabel || "ESPECIAL").toUpperCase())}</p>
      ${dropInfo.effectText ? `<p class="epic-drop-effect">${escapeHtml(dropInfo.effectText)}</p>` : ""}
      <button type="button" id="epicDropClaimBtn" class="btn-gold">✨ ¡Al inventario!</button>
    </div>
  `, false);

  setTimeout(() => {
    const btn = document.getElementById("epicDropClaimBtn");
    if (btn) btn.addEventListener("click", finish, { once: true });
  }, 0);
}

export function getDiceRemainingMs(nowTs = Date.now()) {
  const lastRoll = Number(state.lastDiceRollAt || 0);
  if (!Number.isFinite(lastRoll) || lastRoll <= 0) return 0;
  const elapsed = nowTs - lastRoll;
  if (elapsed < 0) {
    state.lastDiceRollAt = 0;
    return 0;
  }
  const relicReductionMs = (getRelicBonuses().diceSecReduction || 0) * 1000;
  const effectiveCooldown = Math.max(15000, DICE_COOLDOWN_MS - relicReductionMs);
  return Math.max(0, effectiveCooldown - elapsed);
}

export function clearPokestopTimer() {
  if (activePokestopTimer) {
    clearTimeout(activePokestopTimer);
    activePokestopTimer = null;
  }
}

function applyEnemyLossOrEscapeState({ chest = null, basePenalty = 45, stakeLoss = 0, reasonText = "" } = {}) {
  const safeBasePenalty = Math.max(15, Number(basePenalty) || 45);
  const safeStakeLoss = Math.max(0, Number(stakeLoss) || 0);
  const totalLoss = safeBasePenalty + safeStakeLoss;

  state.berries = Math.max(0, (Number(state.berries) || 0) - totalLoss);
  state.streakCount = 0;
  state.wantedScore = Math.max(0, (Number(state.wantedScore) || 0) - 1);
  setGlobalEnemyLossCooldown(Date.now());

  if (chest?.chainMeta) {
    state.activeChain = null;
  }

  let ambushRemoved = false;
  if (chest) {
    ambushRemoved = removeAmbushNodeIfNeeded(chest);
    if (!ambushRemoved) {
      chest.opened = true;
    }
  }

  updateMissionProgress(chest?.rarity?.id || "enemy", false, true);
  renderChests();
  saveProgress();
  updateHud();
  playFeedback("trap");

  const cdSec = Math.round(GLOBAL_ENEMY_LOSS_COOLDOWN_MS / 1000);
  const stakeNote = safeStakeLoss > 0 ? ` (incl. apuesta ${safeStakeLoss})` : "";
  const ambushNote = ambushRemoved ? " · Cofre emboscada desaparecido" : "";
  showToast(`💥 ${reasonText || "Saliste del combate"}: -${totalLoss} Berries${stakeNote}${ambushNote} · ${cdSec}s sin ataques enemigos`);
}

function handleEnemySheetEscapePenalty() {
  const session = activeEnemyEncounterSession;
  activeEnemyEncounterSession = null;
  if (!session || !session.active) return;

  const chest = (state.chests || []).find(c => c.id === session.chestId) || null;
  if (chest && chest.opened) return;

  const stakeLoss = Math.max(0, Number(state.allInStake || 0) || 0);
  state.allInStake = 0;

  applyEnemyLossOrEscapeState({
    chest,
    basePenalty: session.penalty || 45,
    stakeLoss,
    reasonText: "Huiste de la ronda enemiga"
  });
}

export function cancelMinigame(skipCloseSheet = false, notifyCancel = true) {
  if (isRoundTransitionInProgress()) {
    return;
  }
  if (isFinalizingEncounter) {
    clearActiveMinigame();
    clearPokestopTimer();
    clearEpicIntroTimer();
    return;
  }

  const hadEnemySession = Boolean(activeEnemyEncounterSession?.active);
  if (hadEnemySession) {
    handleEnemySheetEscapePenalty();
  }

  clearActiveMinigame();
  clearPokestopTimer();
  clearEpicIntroTimer();
  pendingEpicCelebration = null;
  activeManagedTerritoryId = null;
  state.allInStake = 0;
  if (!skipCloseSheet && !isClosingSheetInternally) {
    isClosingSheetInternally = true;
    try {
      closeSheet();
    } finally {
      isClosingSheetInternally = false;
    }
  }
  if (!hadEnemySession && notifyCancel) {
    showToast("Encuentro aplazado (sigue en el mapa)");
  }
}

export function pruneExpiredSupplyPosts(nowTs = Date.now()) {
  const before = Array.isArray(state.supplyPosts) ? state.supplyPosts.length : 0;
  state.supplyPosts = pruneExpiredSupplyPostsList(state.supplyPosts, nowTs);
  return Math.max(0, before - state.supplyPosts.length);
}

const WATER_CHECK_RADIUS_M = 28;
const OVERPASS_TIMEOUT_MS = 950;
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
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }
  const key = `${lat.toFixed(3)}_${lon.toFixed(3)}_${radiusM}`;
  if (waterCheckCache.has(key)) {
    const cached = waterCheckCache.get(key);
    if (Date.now() - cached.at < 15 * 60 * 1000) return cached.hasWater;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
  try {
    const query = `[out:json][timeout:1];(way(around:${radiusM},${lat},${lon})["natural"="water"];way(around:${radiusM},${lat},${lon})["waterway"];relation(around:${radiusM},${lat},${lon})["natural"="water"];);out ids 1;`;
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
    waterCheckCache.set(key, { hasWater: false, at: Date.now() });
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

async function pickLandPointAround(centerLat, centerLon, minR = 65, maxR = 260, osmPool = null, allowNetworkCheck = true) {
  const pool = Array.isArray(osmPool) ? osmPool : [];

  if (pool.length > 0) {
    const roadCandidates = pool.filter(pt => {
      const d = distanceMeters(centerLat, centerLon, pt.lat, pt.lon);
      return d >= Math.min(25, minR * 0.5) && d <= maxR;
    });
    if (roadCandidates.length > 0) {
      const pick = roadCandidates[Math.floor(Math.random() * roadCandidates.length)];
      if (!allowNetworkCheck || !(await hasWaterNearPointOverpass(pick.lat, pick.lon, WATER_CHECK_RADIUS_M))) {
        return { lat: pick.lat, lon: pick.lon };
      }
    }
  }

  let fallbackPt = randomPointAround(centerLat, centerLon, minR, maxR);
  if (!allowNetworkCheck) return fallbackPt;

  for (let attempt = 0; attempt < 2; attempt++) {
    const candidate = randomPointAround(centerLat, centerLon, minR, maxR);
    fallbackPt = candidate;
    if (!(await hasWaterNearPointOverpass(candidate.lat, candidate.lon, WATER_CHECK_RADIUS_M))) {
      return candidate;
    }
  }
  return fallbackPt;
}

function hasEnoughNodeSpacing(candidate, existingNodes, minSepM = MIN_NODE_SEPARATION_M) {
  if (!candidate || typeof candidate.lat !== "number" || typeof candidate.lon !== "number") {
    return false;
  }
  const nearNode = (existingNodes || []).some(n => {
    if (!n || n.opened || typeof n.lat !== "number" || typeof n.lon !== "number") return false;
    return distanceMeters(candidate.lat, candidate.lon, n.lat, n.lon) < minSepM;
  });
  if (nearNode) return false;

  const nearPost = (state.supplyPosts || []).some(p => {
    if (!p || typeof p.lat !== "number" || typeof p.lon !== "number") return false;
    return distanceMeters(candidate.lat, candidate.lon, p.lat, p.lon) < 28;
  });
  return !nearPost;
}

function pickSpacedCandidate(centerLat, centerLon, minR, maxR, osmPool, existingNodes, slotIndex, totalCount) {
  const sectorBearing = ((slotIndex * (360 / Math.max(1, totalCount))) + (Math.random() * 28 - 14) + 360) % 360;
  const ringRatio = (slotIndex % 3) / 2;
  const targetDist = Math.max(minR, Math.min(maxR, minR + (maxR - minR) * (0.2 + ringRatio * 0.75)));

  if (Array.isArray(osmPool) && osmPool.length > 0) {
    const inRange = osmPool.filter(pt => {
      const d = distanceMeters(centerLat, centerLon, pt.lat, pt.lon);
      return d >= Math.min(35, minR * 0.6) && d <= maxR;
    });
    if (inRange.length > 0) {
      const scored = inRange
        .map(pt => {
          const b = bearingDegrees(centerLat, centerLon, pt.lat, pt.lon);
          const angleDiff = Math.abs(((b - sectorBearing + 540) % 360) - 180);
          const spaced = hasEnoughNodeSpacing(pt, existingNodes, MIN_NODE_SEPARATION_M);
          const looseSpaced = hasEnoughNodeSpacing(pt, existingNodes, 28);
          return { pt, angleDiff, spaced, looseSpaced };
        })
        .sort((a, b) => {
          if (a.spaced !== b.spaced) return a.spaced ? -1 : 1;
          if (a.looseSpaced !== b.looseSpaced) return a.looseSpaced ? -1 : 1;
          return a.angleDiff - b.angleDiff + (Math.random() * 25 - 12.5);
        });

      const topSlice = scored.slice(0, Math.min(6, scored.length));
      const chosen = topSlice[Math.floor(Math.random() * topSlice.length)]?.pt;
      if (chosen) return { lat: chosen.lat, lon: chosen.lon };
    }
  }

  let bestFallback = offsetLatLonMeters(centerLat, centerLon, targetDist, sectorBearing);
  for (let attempt = 0; attempt < 8; attempt++) {
    const cand = attempt === 0
      ? bestFallback
      : randomPointAround(centerLat, centerLon, minR, maxR);
    bestFallback = cand;
    if (hasEnoughNodeSpacing(cand, existingNodes, MIN_NODE_SEPARATION_M)) {
      return cand;
    }
  }
  return bestFallback;
}

export async function stepEnemiesPatrol() {
  if (!Array.isArray(state.chests) || !state.chests.length) return;
  const maxLeashRadius = Math.max((state.radiusMeters || 650) + 140, 720);
  let movedAny = false;
  let pickedUpAny = false;

  for (const node of [...state.chests]) {
    if (!node || node.opened) continue;
    // Un cofre emboscada nunca debe patrullar ni moverse por el mapa
    if (isAmbushNode(node)) continue;
    if (!isEnemyNode(node)) continue;

    const stepMeters = 8 + Math.random() * 10;
    const randomBearing = Math.random() * 360;
    let nextPt = offsetLatLonMeters(node.lat, node.lon, stepMeters, randomBearing);

    const distFromPlayer = distanceMeters(state.lat, state.lon, nextPt.lat, nextPt.lon);
    if (distFromPlayer > maxLeashRadius) {
      const bearingBackToPlayer = bearingDegrees(node.lat, node.lon, state.lat, state.lon);
      nextPt = offsetLatLonMeters(node.lat, node.lon, Math.min(stepMeters, distFromPlayer - maxLeashRadius * 0.8), bearingBackToPlayer);
    }

    const onLand = await isLikelyOnLand(nextPt.lat, nextPt.lon);
    if (!onLand) continue;

    node.lat = nextPt.lat;
    node.lon = nextPt.lon;
    movedAny = true;

    const nowRivalTs = Date.now();
    const lastRivalCd = enemyRivalFightCooldowns.get(node.id) || 0;
    if (nowRivalTs - lastRivalCd >= ENEMY_RIVAL_FIGHT_COOLDOWN_MS && Math.random() < ENEMY_RIVAL_FIGHT_CHANCE) {
      const rival = (state.chests || []).find(other => {
        if (!other || other.id === node.id || other.opened) return false;
        if (!isEnemyNode(other)) return false;
        const otherCd = enemyRivalFightCooldowns.get(other.id) || 0;
        if (nowRivalTs - otherCd < ENEMY_RIVAL_FIGHT_COOLDOWN_MS) return false;
        return distanceMeters(node.lat, node.lon, other.lat, other.lon) <= ENEMY_RIVAL_FIGHT_RADIUS_M;
      });

      if (rival) {
        enemyRivalFightCooldowns.set(node.id, nowRivalTs);
        enemyRivalFightCooldowns.set(rival.id, nowRivalTs);

        const nodePower = (Number(node.rarity?.mult) || 1) + (node.isAdmiral ? 2 : 0) + Math.random();
        const rivalPower = (Number(rival.rarity?.mult) || 1) + (rival.isAdmiral ? 2 : 0) + Math.random();
        const winner = nodePower >= rivalPower ? node : rival;
        const loser = winner.id === node.id ? rival : node;

        if (loser.chainMeta && state.activeChain?.chestId === loser.id) {
          state.activeChain = null;
        }
        state.chests = state.chests.filter(c => c.id !== loser.id);
        if (state.selectedChestId === loser.id) {
          state.selectedChestId = winner.id;
        }
        pickedUpAny = true;
        showToast(`⚔️ ¡Escaramuza! ${winner.rarity?.name || winner.title} derrotó a ${loser.rarity?.name || loser.title}`);
      }
    }

    if (Math.random() < ENEMY_CHEST_PICKUP_CHANCE) {
      const nearbyChest = (state.chests || []).find(other => {
        if (!other || other.id === node.id || other.opened) return false;
        const otherIsEnemy = isEnemyNode(other) || isAmbushNode(other);
        if (otherIsEnemy) return false;
        return distanceMeters(node.lat, node.lon, other.lat, other.lon) <= ENEMY_CHEST_PICKUP_RADIUS_M;
      });

      if (nearbyChest) {
        if (nearbyChest.chainMeta && state.activeChain?.chestId === nearbyChest.id) {
          state.activeChain = null;
        }
        if (state.selectedChestId === nearbyChest.id) {
          state.selectedChestId = null;
        }
        state.chests = state.chests.filter(c => c.id !== nearbyChest.id);
        pickedUpAny = true;
        showToast(`🏴‍☠️ ${node.rarity?.name || node.title} recogió "${nearbyChest.title}" y se llevó el botín`);
      }
    }
  }

  if (movedAny || pickedUpAny) {
    saveProgress();
    renderChests();
    updateHud();
  }
}

export function stepEnemyProximityAttacks(nowTs = Date.now()) {
  if (getGlobalEnemyCooldownRemainingMs(nowTs) > 0) return false;
  if (!state.hasRealGps || !state.gpsGraceDone) return false;
  if (typeof state.lat !== "number" || typeof state.lon !== "number") return false;
  if (!Array.isArray(state.chests) || !state.chests.length) return false;

  const modalOpen = Boolean(document.getElementById("modalBackdrop")?.classList.contains("open"));
  if (modalOpen) return false;

  for (const node of state.chests) {
    if (!node || node.opened) continue;
    const isEnemy = isEnemyNode(node) || isAmbushNode(node);
    if (!isEnemy) continue;

    const lastAtk = enemyAttackCooldowns.get(node.id) || 0;
    if (nowTs - lastAtk < ENEMY_ATTACK_COOLDOWN_MS) continue;

    const dist = distanceMeters(state.lat, state.lon, node.lat, node.lon);
    const aggroRadius = (node.rarity?.isAdmiral || isAmbushNode(node))
      ? ENEMY_PROXIMITY_ATTACK_RADIUS_M + 10
      : ENEMY_PROXIMITY_ATTACK_RADIUS_M;

    if (dist <= aggroRadius) {
      enemyAttackCooldowns.set(node.id, nowTs);
      node.isAmbush = true;
      playFeedback("trap");
      showToast(`⚔️ ¡${node.title} te ha detectado a ${Math.round(dist)} m y ataca!`);
      launchEncounterMinigame(node.id, 0);
      return true;
    }
  }

  return false;
}

function pickRandomBusterIntervalMs(nowTs = Date.now()) {
  const computed = getBusterCallIntervalMs(state.wantedScore, nowTs);
  if (typeof computed === "number" && Number.isFinite(computed)) {
    return Math.max(BUSTER_CALL_MIN_INTERVAL_MS, Math.min(BUSTER_CALL_MAX_INTERVAL_MS, computed));
  }
  const span = Math.max(0, BUSTER_CALL_MAX_INTERVAL_MS - BUSTER_CALL_MIN_INTERVAL_MS);
  return BUSTER_CALL_MIN_INTERVAL_MS + Math.floor(Math.random() * (span + 1));
}

export async function triggerBusterCall(nowTs = Date.now()) {
  if (getGlobalEnemyCooldownRemainingMs(nowTs) > 0) return;
  if (typeof state.lat !== "number" || typeof state.lon !== "number") return;
  const wantedTier = getWantedTier();
  const wantedLevel = wantedTier?.level || 0;
  state.lastBusterCallAt = nowTs;
  state.nextBusterCallAt = nowTs + pickRandomBusterIntervalMs(nowTs);
  state.busterCallUntil = nowTs + BUSTER_CALL_DURATION_MS;
  lastBusterWarningAt = 0;

  const admiral = ADMIRAL_TEMPLATES[Math.floor(Math.random() * ADMIRAL_TEMPLATES.length)];
  const admPt = await pickLandPointAround(state.lat, state.lon, 75, 220, null, true);
  const extraPatrols = Math.min(4, 2 + Math.floor(wantedLevel / 2));
  const tierMultBoost = 1.15 + wantedLevel * 0.06;
  const tierPenBoost = 1.25 + wantedLevel * 0.08;

  state.chests.unshift({
    id: `admiral_${nowTs}_${admiral.id}`,
    title: `${admiral.emoji} ${admiral.name} · Buster Call`,
    lat: admPt.lat,
    lon: admPt.lon,
    rarity: {
      kind: "enemy",
      id: "enemy",
      name: admiral.name,
      emoji: admiral.emoji,
      badge: "badge-cursed",
      mult: admiral.mult * (1 + wantedLevel * 0.04),
      penalty: Math.round(admiral.penalty * (1 + wantedLevel * 0.06)),
      rounds: 3,
      isAdmiral: true
    },
    rounds: 3,
    opened: false,
    isBusterCall: true,
    isAdmiral: true
  });

  for (let i = 0; i < extraPatrols; i++) {
    const pt = await pickLandPointAround(state.lat, state.lon, 65, 220, null, true);
    const enc = pickEncounter("enemy");
    state.chests.unshift({
      id: `buster_${nowTs}_${i}`,
      title: `🚨 Buster Call: ${enc.name}`,
      lat: pt.lat,
      lon: pt.lon,
      rarity: { ...enc, mult: enc.mult * tierMultBoost, penalty: Math.round(enc.penalty * tierPenBoost), rounds: 2 },
      rounds: 2,
      opened: false,
      isBusterCall: true
    });
  }
  state.chests = state.chests.slice(0, MAX_ACTIVE_NODES);
  publishMorgansEdition({
    tag: "BUSTER CALL",
    headline: `¡${admiral.name} lidera un Buster Call (${wantedTier.title})!`,
    subhead: `Alerta activa durante ${Math.round(BUSTER_CALL_DURATION_MS / 60000)} minutos con ${extraPatrols} patrullas.`
  });
  renderChests();
  updateHud();
  saveProgress();
  playFeedback("trap");
  showToast(`🚨 ¡BUSTER CALL! ${admiral.emoji} ${admiral.name} y ${extraPatrols} patrullas han aparecido (${Math.round(BUSTER_CALL_DURATION_MS / 60000)} min).`);
}

export function syncBusterCallSchedule(nowTs = Date.now()) {
  if (typeof state.lat !== "number" || typeof state.lon !== "number") return;
  if (!state.nextBusterCallAt || state.nextBusterCallAt <= nowTs - BUSTER_CALL_MAX_INTERVAL_MS) {
    state.nextBusterCallAt = nowTs + pickRandomBusterIntervalMs(nowTs);
  }
  if (getGlobalEnemyCooldownRemainingMs(nowTs) > 0) return;
  const timeLeft = state.nextBusterCallAt - nowTs;
  if (timeLeft > 0 && timeLeft <= 45000 && (!state.busterCallUntil || nowTs >= state.busterCallUntil)) {
    if (nowTs - lastBusterWarningAt >= 30000) {
      lastBusterWarningAt = nowTs;
      playFeedback("ping");
      showToast(`📡 ¡Tensión en el mar! Se acerca un Buster Call (${getWantedTier().title}) en ~${Math.max(1, Math.ceil(timeLeft / 1000))}s...`);
    }
  }
  if (nowTs >= state.nextBusterCallAt && (!state.busterCallUntil || nowTs >= state.busterCallUntil)) {
    void triggerBusterCall(nowTs);
  }
}

export function maybeTriggerRandomBusterCall() {
  syncBusterCallSchedule(Date.now());
}

export function triggerDenDenMushiFlash() {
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
  if (!eligible.length) return { msg: "", epic: null };

  const weatherObjDrop = getCurrentWeatherObj();
  const weatherBoost = weatherObjDrop.fruitDropMult || 1.0;
  const fruitBonuses = getDevilFruitBonuses(chest);
  const picked = eligible[Math.floor(Math.random() * eligible.length)];
  const roll = Math.random();
  if (roll > Math.min(0.68, picked.chance * weatherBoost * fruitBonuses.fruitDropBoost)) return { msg: "", epic: null };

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
    return {
      msg: ` · 🍎 ¡Fruta del Diablo: ${picked.emoji} ${picked.name}!`,
      epic: {
        kind: "fruit",
        isAwakening: false,
        emoji: picked.emoji || "🍎",
        name: picked.name,
        rarityLabel: picked.rarity || "Fruta del Diablo",
        effectText: picked.desc || picked.effect || "Nuevo poder de Fruta del Diablo añadido a tu colección."
      }
    };
  }
  existing.count = (existing.count || 1) + 1;
  if (existing.count >= 2 && !existing.awakened) {
    existing.awakened = true;
    publishMorgansEdition({
      tag: "DESPERTAR",
      headline: `¡${picked.name} alcanza el Despertar!`,
      subhead: `Hallazgo obtenido en ${chest.title}.`
    });
    return {
      msg: ` · ✨ ¡${picked.name} DESPERTADA!`,
      epic: {
        kind: "fruit",
        isAwakening: true,
        emoji: picked.emoji || "⚡",
        name: `${picked.name} (Despertar)`,
        rarityLabel: "DESPERTAR",
        effectText: picked.awakenedDesc || picked.desc || "¡Has desbloqueado el poder despertado de esta Fruta del Diablo!"
      }
    };
  }
  return { msg: ` · 🍎 +1 ${picked.name} (x${existing.count})`, epic: null };
}

export function getSupplyRemainingMs(post) {
  if (!post || !post.lastSpinAt) return 0;
  const elapsed = Date.now() - post.lastSpinAt;
  if (elapsed < 0) {
    post.lastSpinAt = 0;
    return 0;
  }
  const cdRedPct = getTavernAllyBonuses().cooldownReducePct || 0;
  const effectiveCd = Math.round(SUPPLY_COOLDOWN_MS * (1 - Math.min(35, cdRedPct) / 100));
  return Math.max(0, effectiveCd - elapsed);
}

export async function ensureSupplyPostsAround(lat, lon) {
  const now = Date.now();
  pruneExpiredSupplyPosts(now);

  const existing = (state.supplyPosts || []).filter(p => !p.expiresAt || p.expiresAt > now);
  const nearbyCount = existing.filter(p => distanceMeters(lat, lon, p.lat, p.lon) < 950).length;
  if (nearbyCount >= 4) {
    state.supplyPosts = existing.slice(0, 24);
    renderSupplyPosts();
    return;
  }

  let osmStops = [];
  try {
    osmStops = await fetchShopStopCandidates(lat, lon, 950);
  } catch (_) {
    osmStops = [];
  }
  const toCreate = 4 - nearbyCount;

  for (let i = 0; i < toCreate; i++) {
    const candidate = osmStops[i];
    if (candidate) {
      existing.unshift({
        id: `post_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: candidate.name,
        lat: candidate.lat,
        lon: candidate.lon,
        stopKind: candidate.stopKind || "pizza",
        emoji: candidate.emoji || "🍕",
        lastSpinAt: 0,
        hasSpunOnce: false,
        createdAt: now,
        expiresAt: now + SUPPLY_POST_LIFETIME_MS
      });
    } else {
      const pt = randomPointAround(lat, lon, 90, 340);
      const uniquePostName = generateUniqueSupplyPostName();
      existing.unshift({
        id: `post_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: uniquePostName,
        lat: pt.lat,
        lon: pt.lon,
        stopKind: "harbor",
        emoji: "⚓",
        lastSpinAt: 0,
        hasSpunOnce: false,
        createdAt: now,
        expiresAt: now + SUPPLY_POST_LIFETIME_MS
      });
    }
  }
  state.supplyPosts = existing.slice(0, 24);
  saveProgress();
  renderSupplyPosts();
}

export async function ensureTavernNodesAround(lat, lon) {
  if (typeof lat !== "number" || typeof lon !== "number") return;
  const now = Date.now();
  const existing = Array.isArray(state.tavernNodes) ? state.tavernNodes : [];
  const nearby = existing.filter(t => t && typeof t.lat === "number" && distanceMeters(lat, lon, t.lat, t.lon) < 1100);
  if (nearby.length >= 2) return;

  let osmTaverns = [];
  try {
    osmTaverns = await fetchTavernCandidates(lat, lon, 950);
  } catch (_) {
    osmTaverns = [];
  }

  const fallbackTavs = ["Taberna del Ron Viejo", "Posada de la Bruma", "Cantina del Vigía"];
  const needed = 2 - nearby.length;
  for (let i = 0; i < needed; i++) {
    const cand = osmTaverns[i];
    if (cand) {
      existing.unshift({
        id: `tav_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: cand.name,
        lat: cand.lat,
        lon: cand.lon,
        emoji: "🍻"
      });
    } else {
      const pt = await pickLandPointAround(lat, lon, 95, 320, null, true);
      existing.unshift({
        id: `tav_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        name: `${fallbackTavs[(existing.length + i) % fallbackTavs.length]} #${existing.length + i + 1}`,
        lat: pt.lat,
        lon: pt.lon,
        emoji: "🍻"
      });
    }
  }
  state.tavernNodes = existing.slice(0, 10);
  saveProgress();
}

export function hireTavernAlly(allyId) {
  const now = Date.now();
  const tpl = TAVERN_ALLY_POOL.find(a => a.id === allyId);
  if (!tpl) return;
  const active = getActiveAllies(now);
  if (active.length >= MAX_ACTIVE_TAVERN_ALLIES) {
    showToast(`Solo puedes tener ${MAX_ACTIVE_TAVERN_ALLIES} aliados de taberna activos a la vez`);
    return;
  }
  if (active.some(a => a.id === tpl.id)) {
    showToast(`${tpl.name} ya está acompañándote`);
    return;
  }
  if (state.berries < tpl.hireCost) {
    showToast(`Necesitas ${tpl.hireCost} Berries para invitar a ${tpl.name}`);
    return;
  }

  state.berries -= tpl.hireCost;
  const span = Math.max(0, TAVERN_ALLY_MAX_DURATION_MS - TAVERN_ALLY_MIN_DURATION_MS);
  const durationMs = TAVERN_ALLY_MIN_DURATION_MS + Math.floor(Math.random() * (span + 1));
  const expiresAt = now + durationMs;

  state.activeAllies = [
    ...active,
    {
      ...tpl,
      hiredAt: now,
      expiresAt
    }
  ];
  publishMorgansEdition({
    tag: "ALIANZA",
    headline: `¡${tpl.name} se une temporalmente a la ruta!`,
    subhead: `Duración: ${formatRemainingMs(durationMs)} · ${tpl.desc}`
  });
  playFeedback("open");
  saveProgress();
  updateHud();
  openTavernSheet();
  showToast(`🍻 ¡${tpl.name} contratado por ${formatRemainingMs(durationMs)}!`);
}

export function openTavernSheet(tavernId = null) {
  const now = Date.now();
  const active = getActiveAllies(now);
  const tavern = (state.tavernNodes || []).find(t => t.id === tavernId) || (state.tavernNodes || [])[0] || {
    name: "Taberna del Embarcadero",
    emoji: "🍻"
  };

  const activeHtml = active.length
    ? active.map(a => `
      <div class="card-row" style="border-color:rgba(251,191,36,0.45);background:rgba(251,191,36,0.08);">
        <div>
          <div class="card-title">${escapeHtml(a.emoji)} ${escapeHtml(a.name)} · ⏳ ${formatRemainingMs(a.expiresAt - now)}</div>
          <div class="card-sub">${escapeHtml(a.desc)}</div>
        </div>
      </div>
    `).join("")
    : `<div class="card-sub" style="margin-bottom:8px;">No tienes aliados de taberna activos ahora mismo (máx. ${MAX_ACTIVE_TAVERN_ALLIES}).</div>`;

  const poolHtml = TAVERN_ALLY_POOL.map(a => {
    const already = active.some(x => x.id === a.id);
    const full = active.length >= MAX_ACTIVE_TAVERN_ALLIES;
    const canAfford = state.berries >= a.hireCost;
    const safeId = escapeJsAttr(a.id);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(a.emoji)} ${escapeHtml(a.name)} · <span class="card-sub">${escapeHtml(a.role)}</span></div>
          <div class="card-sub">${escapeHtml(a.desc)}</div>
        </div>
        <button class="btn-gold" ${already || full || !canAfford ? "disabled" : ""} onclick="hireTavernAlly('${safeId}')">${already ? "Activo" : `${a.hireCost} 💰`}</button>
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">${escapeHtml(tavern.emoji || "🍻")} ${escapeHtml(tavern.name)}</h3>
      <button class="close-btn" onclick="cancelMinigame(false, false)">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:8px;">Los aliados duran entre <strong>2 y 3 horas</strong> y refuerzan tu ruta. Caja actual: <strong>${state.berries} 💰</strong></div>
    <div class="card-title" style="margin-bottom:6px;">Aliados en marcha (${active.length}/${MAX_ACTIVE_TAVERN_ALLIES})</div>
    ${activeHtml}
    <div class="card-title" style="margin-top:10px;margin-bottom:6px;">Disponibles en la taberna</div>
    ${poolHtml}
  `);
}
window.hireTavernAlly = hireTavernAlly;
window.openTavernSheet = openTavernSheet;

function getStopEggBonus(post) {
  const low = String(post?.name || "").toLowerCase();
  if (post?.stopKind === "pizza" || low.includes("pizzer") || low.includes("pizza")) {
    return {
      eggId: "stop_meat_feast",
      label: "¡Carne en hueso para Luffy! Festín de pizzería",
      bonusBerries: 20
    };
  }
  if (post?.stopKind === "hairdresser" || low.includes("peluquer")) {
    return {
      eggId: "stop_sanji_haircut",
      label: "¡Peinado de gala para Sanji! Estilo impecable en la peluquería",
      bonusBerries: 15
    };
  }
  if (post?.stopKind === "supermarket" || low.includes("supermercado")) {
    return {
      eggId: "stop_nami_sale",
      label: "¡Nami encontró una oferta flash en el supermercado!",
      bonusBerries: 18
    };
  }
  return null;
}

function syncPostConquerButtonState(post) {
  const conquerBtn = document.getElementById("conquerPostTerritoryBtn");
  if (!conquerBtn || !post) return;
  const dist = distanceMeters(state.lat, state.lon, post.lat, post.lon);
  const openRadius = getActiveOpenRadius() + 15;
  const inReach = dist <= openRadius;
  const hasSpun = Boolean(post.hasSpunOnce || Number(post.lastSpinAt || 0) > 0);
  const alreadyClaimed = (state.territories || []).some(t => t.postId === post.id);
  const conquestCost = getTerritoryConquestCost((state.territories || []).length);
  const atMax = (state.territories || []).length >= MAX_TERRITORIES;

  if (alreadyClaimed) {
    conquerBtn.disabled = true;
    conquerBtn.textContent = "🏴‍☠️ Ya reclamada";
    return;
  }
  if (atMax) {
    conquerBtn.disabled = true;
    conquerBtn.textContent = `🏴‍☠️ Máx. (${MAX_TERRITORIES})`;
    return;
  }
  if (!hasSpun) {
    conquerBtn.disabled = true;
    conquerBtn.textContent = `🎡 Gira primero (${conquestCost} 💰)`;
    return;
  }
  conquerBtn.disabled = !inReach || state.berries < conquestCost;
  conquerBtn.textContent = `🏴‍☠️ Conquistar (${conquestCost} 💰)`;
}

export function spinSupplyPost(postId) {
  pruneExpiredSupplyPosts();
  const post = (state.supplyPosts || []).find(p => p.id === postId);
  if (!post) {
    showToast("Esta parada ya caducó (15 min) · Busca una nueva en el mapa");
    renderSupplyPosts();
    return;
  }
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
    post.hasSpunOnce = true;
    state.postsSpunToday = (state.postsSpunToday || 0) + 1;
    const sanjiBonus = hasCrewPerk("sanji_sake") ? 10 : 0;
    const relicPostBonus = getRelicBonuses().postBonus || 0;
    const allyBerryMult = getTavernAllyBonuses().berryMult || 1.0;
    const eggBonus = getStopEggBonus(post);
    const extraEggBerries = eggBonus && !(state.secretEggsFound || []).includes(eggBonus.eggId) ? eggBonus.bonusBerries : 0;
    const berriesGain = Math.round((24 + Math.floor(Math.random() * 18) + sanjiBonus + relicPostBonus + extraEggBerries) * allyBerryMult);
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
    if (subEl) subEl.textContent = "LISTO";
    if (sparklesEl) {
      sparklesEl.classList.add("burst");
      sparklesEl.textContent = `💰 +${berriesGain}${itemMsg}`;
    }
    if (resultEl) {
      resultEl.innerHTML = `
        <div class="card-title" style="color:#6ee7b7;">¡Botín recogido: +${berriesGain} Berries${escapeHtml(itemMsg)}!</div>
        <div class="card-sub">Parada girada · Ya puedes darle a <strong>Conquistar</strong> aquí mismo</div>
      `;
    }
    syncPostConquerButtonState(post);
    showToast(`⚓ ${post.name}: +${berriesGain} Berries${itemMsg}`);
  }, 1150);
}

export function conquerSupplyPostTerritory(postId) {
  pruneExpiredSupplyPosts();
  const post = (state.supplyPosts || []).find(p => p.id === postId);
  if (!post) {
    showToast("Ese puesto ya caducó o no existe");
    return;
  }
  const hasSpun = Boolean(post.hasSpunOnce || Number(post.lastSpinAt || 0) > 0);
  if (!hasSpun) {
    showToast("🎡 Primero tienes que girar la parada antes de reclamar su territorio");
    return;
  }
  const existing = (state.territories || []).find(t => t.postId === post.id);
  if (existing) {
    showToast("Ya reclamaste un territorio en esta parada");
    return;
  }
  if ((state.territories || []).length >= MAX_TERRITORIES) {
    showToast(`Has alcanzado el máximo de territorios (${MAX_TERRITORIES})`);
    return;
  }

  const dist = distanceMeters(state.lat, state.lon, post.lat, post.lon);
  const openRadius = getActiveOpenRadius() + 15;
  if (dist > openRadius) {
    showToast(`Acércate más a la parada (${Math.round(dist)} m / máx. ${openRadius} m)`);
    return;
  }

  const cost = getTerritoryConquestCost((state.territories || []).length);
  if (state.berries < cost) {
    showToast(`Necesitas ${cost} Berries para reclamar este territorio`);
    return;
  }

  clearPokestopTimer();
  state.berries -= cost;
  state.territoriesClaimedToday = (state.territoriesClaimedToday || 0) + 1;
  const initRadius = getTerritoryRadiusForLevel(1);
  const newTerritory = {
    id: `terr_post_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    postId: post.id,
    name: `Territorio de ${post.name}`,
    customName: "",
    lat: post.lat,
    lon: post.lon,
    radius: initRadius,
    level: 1,
    income: 30,
    pendingInvestment: 0,
    totalInvested: cost,
    lastTributeDay: null,
    owned: true
  };
  if (!Array.isArray(state.territories)) state.territories = [];
  state.territories.unshift(newTerritory);
  state.territories = state.territories.slice(0, MAX_TERRITORIES);
  publishMorgansEdition({
    tag: "TERRITORIO",
    headline: `¡Nueva bandera pirata izada en ${post.name}!`,
    subhead: `Bastión nivel 1 con ${initRadius} m de radio.`
  });

  updateMissionProgress(null, false, false);
  saveProgress();
  renderTerritories();
  renderSupplyPosts();
  updateHud();

  showTerritoryConquestIntro(newTerritory, post.name, () => {
    renderTerritories();
    renderSupplyPosts();
    updateHud();
    showToast(`🏴‍☠️ Territorio conquistado en ${post.name} (Nv.1 · ${initRadius} m)`);
  });
}
window.spinSupplyPost = spinSupplyPost;
window.conquerSupplyPostTerritory = conquerSupplyPostTerritory;

export function openSupplyPostModal(postId) {
  pruneExpiredSupplyPosts();
  const post = (state.supplyPosts || []).find(p => p.id === postId);
  if (!post) {
    showToast("Esta parada expiró tras 15 min · Se generarán nuevas");
    renderSupplyPosts();
    return;
  }
  clearPokestopTimer();
  const d = Math.round(distanceMeters(state.lat, state.lon, post.lat, post.lon));
  const openRadius = getActiveOpenRadius() + 15;
  const inReach = d <= openRadius;
  const rem = getSupplyRemainingMs(post);
  const ready = rem <= 0;
  const hasSpun = Boolean(post.hasSpunOnce || Number(post.lastSpinAt || 0) > 0);
  const glyph = post.emoji || "⚓";
  const safeId = escapeJsAttr(post.id);
  const alreadyClaimed = (state.territories || []).some(t => t.postId === post.id);
  const conquestCost = getTerritoryConquestCost((state.territories || []).length);
  const lifeLeftMs = Math.max(0, (post.expiresAt || ((post.createdAt || Date.now()) + SUPPLY_POST_LIFETIME_MS)) - Date.now());
  const canClaimTerritory = inReach && hasSpun && !alreadyClaimed && state.berries >= conquestCost;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">${escapeHtml(glyph)} ${escapeHtml(post.name)}</h3>
      <button type="button" class="close-btn" onclick="cancelMinigame(false, false)">✕</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:10px;">
      Distancia: <strong>${d} m</strong> (alcance: ${openRadius} m) · ${ready ? "✅ Lista para girar" : `⏳ Enfriamiento: ${formatRemainingMs(rem)}`} · ${hasSpun ? "🎡 Girada" : "🔒 Gira primero para conquistar"} · ⌛ Caduca en ${formatRemainingMs(lifeLeftMs)}
    </div>
    <div class="pokestop-arena" id="pokestopArena">
      <div class="pokestop-halo"></div>
      <div class="pokestop-sparkles" id="pokestopSparkles">${ready ? "✦ ⚓ ✨" : `⏳ ${formatRemainingMs(rem)}`}</div>
      <div class="pokestop-medallion" id="pokestopMedallion" data-spinning="0" onclick="${ready && inReach ? `spinSupplyPost('${safeId}')` : ""}">
        <span class="med-glyph">${ready ? escapeHtml(glyph) : "⏳"}</span>
        <span class="med-sub" id="pokestopSub">${!inReach ? "LEJOS" : (ready ? "TOCA / GIRA" : formatRemainingMs(rem))}</span>
      </div>
      <div id="pokestopResult">
        <div class="card-sub">${!inReach ? `Acércate a menos de ${openRadius} m para hacer girar esta parada.` : (ready ? "Pulsa el medallón para girarlo y soltar el botín." : (hasSpun ? "Parada ya girada · Pulsa Conquistar si tienes Berries." : `Vuelve en ${formatRemainingMs(rem)} para recoger suministros.`))}</div>
      </div>
    </div>
    <div class="control-row">
      <button type="button" class="btn-gold" style="flex:1;" ${(!ready || !inReach) ? "disabled" : ""} onclick="spinSupplyPost('${safeId}')">${!inReach ? `Acércate (${d} m)` : (ready ? "🎡 Girar medallón" : `Enfriamiento (${formatRemainingMs(rem)})`)}</button>
      <button type="button" id="conquerPostTerritoryBtn" class="btn-secondary" ${!canClaimTerritory ? "disabled" : ""} onclick="conquerSupplyPostTerritory('${safeId}')">${alreadyClaimed ? "🏴‍☠️ Ya reclamada" : (!hasSpun ? `🎡 Gira primero (${conquestCost} 💰)` : `🏴‍☠️ Conquistar (${conquestCost} 💰)`)}</button>
      <button type="button" class="btn-secondary" onclick="closeSheet()">Cerrar</button>
    </div>
  `);
}

export function openTerritoryManageSheet(terrId) {
  syncDailyTracker();
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) {
    showToast("Territorio no encontrado");
    return;
  }
  activeManagedTerritoryId = t.id;
  const today = getLocalDayKey();
  const lvl = t.level || 1;
  const rad = getTerritoryRadiusForLevel(lvl);
  t.radius = rad;
  const upgradeCost = lvl * 140;
  const investStake = 25;
  const sellValue = getTerritorySellValue(t);
  const dist = (typeof state.lat === "number" && typeof state.lon === "number" && typeof t.lat === "number" && typeof t.lon === "number")
    ? Math.round(distanceMeters(state.lat, state.lon, t.lat, t.lon))
    : null;
  const inside = typeof dist === "number" && dist <= rad;
  const tributeClaimedToday = t.lastTributeDay === today;
  const frankyBonus = hasCrewPerk("franky_ship") ? 6 : 0;
  const invBonus = t.pendingInvestment ? Math.round((t.pendingInvestment || 0) * 1.3) : 0;
  const estTribute = (t.income || 25) + frankyBonus + invBonus;
  const safeId = escapeJsAttr(t.id);
  const currentCustom = escapeHtml(t.customName || "");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin:0;">🏴‍☠️ ${escapeHtml(getTerritoryDisplayName(t))}</h3>
      <button type="button" class="close-btn" onclick="cancelMinigame(false, false)">✕</button>
    </div>
    <div class="card-row" style="border-color:rgba(16,185,129,0.5);background:rgba(16,185,129,0.1);">
      <div>
        <div class="card-title">Nivel ${lvl} · Radio ${rad} m · Tributo base +${t.income || 25} 💰</div>
        <div class="card-sub">
          Distancia actual: <strong>${typeof dist === "number" ? `${dist} m` : "Sin GPS"}</strong> · ${inside ? "✅ Estás dentro del territorio" : "📍 Fuera del radio"}<br/>
          Reinversión acumulada: <strong>+${t.pendingInvestment || 0} 💰</strong> · Tributo estimado hoy: <strong>+${estTribute} 💰</strong> (${tributeClaimedToday ? "Ya cobrado hoy" : "Disponible"})
        </div>
      </div>
    </div>
    <div class="card-row" style="margin-top:8px;">
      <div style="flex:1;">
        <div class="card-title">✏️ Nombre del territorio</div>
        <div class="control-row" style="margin-top:6px;">
          <input type="text" data-terr-input="${safeId}" value="${currentCustom}" placeholder="${escapeHtml(t.name || "Nombre personalizado")}" style="flex:1;min-width:160px;padding:8px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.75);color:#f8fafc;" />
          <button type="button" class="btn-secondary" onclick="renameTerritory('${safeId}')">Guardar nombre</button>
        </div>
      </div>
    </div>
    <div class="control-row" style="margin-top:10px;">
      <button type="button" class="btn-gold" ${state.berries < upgradeCost ? "disabled" : ""} onclick="upgradeTerritory('${safeId}')">⬆️ Mejorar Nv.${lvl + 1} (${upgradeCost} 💰)</button>
      <button type="button" class="btn-secondary" ${state.berries < investStake ? "disabled" : ""} onclick="investInTerritoryTribute('${safeId}')">📈 Reinvertir (${investStake} 💰)</button>
      <button type="button" class="btn-secondary" ${(!inside || tributeClaimedToday) ? "disabled" : ""} onclick="collectTerritoryTribute('${safeId}')">💰 Cobrar tributo (+${estTribute})</button>
    </div>
    <div class="control-row" style="margin-top:8px;">
      <button type="button" class="btn-danger" onclick="confirmAndSellTerritory('${safeId}')">💸 Vender (+${sellValue} 💰 · 50%)</button>
      <button type="button" class="btn-secondary" onclick="focusTerritoryMarkerOnMap('${safeId}')">🎯 Centrar en mapa</button>
      <button type="button" class="btn-secondary" onclick="closeSheet()">Cerrar</button>
    </div>
  `);
}
window.openTerritoryManageSheet = openTerritoryManageSheet;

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

export function claimSevenDayReward(dayKey) {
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
  onRenderMissionsSheet();
  showToast(`📅 ¡Día ${targetDay.dayNum}/7 reclamado! +${targetDay.reward} Berries`);
}

export function getTerritoryDisplayName(t) {
  return (t?.customName && t.customName.trim()) ? t.customName.trim() : (t?.name || "Territorio");
}

export function renameTerritory(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) return;
  const inputs = [...document.querySelectorAll("input[data-terr-input]")];
  const input = inputs.find(el => el.dataset.terrInput === terrId);
  const val = (input?.value || "").trim();
  t.customName = val;
  saveProgress();
  renderTerritories();
  updateHud();
  refreshTerritoryViews(terrId);
  showToast(val ? `✏️ Nombre guardado: ${val}` : "✏️ Nombre personalizado restablecido");
}

export function upgradeTerritory(terrId) {
  const list = state.territories || [];
  const t = list.find(x => x.id === terrId);
  if (!t) return;
  const cost = (t.level || 1) * 140;
  if (state.berries < cost) {
    showToast(`Necesitas ${cost} Berries para mejorar este territorio`);
    return;
  }
  state.berries -= cost;
  t.totalInvested = (Number(t.totalInvested || getTerritoryConquestCost(0)) || getTerritoryConquestCost(0)) + cost;
  t.level = (t.level || 1) + 1;
  t.income = (t.income || 25) + 15;
  t.radius = getTerritoryRadiusForLevel(t.level);
  playFeedback("open");
  saveProgress();
  renderTerritories();
  updateHud();
  refreshTerritoryViews(terrId);
  showToast(`🏴‍☠️ ${getTerritoryDisplayName(t)} subió a Nv.${t.level} (${t.radius}m · +${t.income} Berries tributo)`);
}

export function investInTerritoryTribute(terrId) {
  const t = (state.territories || []).find(x => x.id === terrId);
  if (!t) return;
  const stake = 25;
  if (state.berries < stake) {
    showToast(`Necesitas ${stake} Berries para reinvertir en la zona`);
    return;
  }
  state.berries -= stake;
  t.totalInvested = (Number(t.totalInvested || getTerritoryConquestCost(0)) || getTerritoryConquestCost(0)) + stake;
  const pirateAmbush = Math.random() < 0.30;
  if (pirateAmbush) {
    t.pendingInvestment = 0;
    playFeedback("trap");
    saveProgress();
    updateHud();
    refreshTerritoryViews(terrId);
    showToast(`🏴‍☠️ ¡Asalto pirata en ${getTerritoryDisplayName(t)}! Perdiste los ${stake} 💰 invertidos`);
    return;
  }
  t.pendingInvestment = (t.pendingInvestment || 0) + stake;
  t.income = (t.income || 25) + 8;
  playFeedback("open");
  saveProgress();
  updateHud();
  refreshTerritoryViews(terrId);
  showToast(`📈 Reinversión exitosa en ${getTerritoryDisplayName(t)} (+8 💰 tributo base y +${stake} 💰 en próximo cobro)`);
}

export function collectTerritoryTribute(terrId) {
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

  const frankyBonus = hasCrewPerk("franky_ship") ? 6 : 0;
  const invBonus = t.pendingInvestment ? Math.round((t.pendingInvestment || 0) * 1.3) : 0;
  const allyBerryMult = getTavernAllyBonuses().berryMult || 1.0;
  const hadLowBerries = state.berries < 50;
  const total = Math.round(((t.income || 25) + frankyBonus + invBonus) * allyBerryMult);

  t.lastTributeDay = today;
  t.pendingInvestment = 0;
  state.berries += total;
  if (hadLowBerries) unlockFunnyAchievement("fa_zero_tribute");

  playFeedback("open");
  saveProgress();
  updateHud();
  refreshTerritoryViews(terrId);
  showToast(`🏴‍☠️ Tributo de ${getTerritoryDisplayName(t)}: +${total} Berries`);
}

function pickEncounter(forcedId = null) {
  if (forcedId === "gold") {
    return { kind: "chest", id: "gold", name: "Cofre de Oro", emoji: "👑", badge: "badge-gold", mult: 2.5, penalty: 85, rounds: 2 };
  }
  if (forcedId === "enemy") {
    const e = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    return { kind: "enemy", id: "enemy", name: e.name, emoji: e.emoji, badge: "badge-enemy", mult: e.mult * 0.85, penalty: e.penalty, rounds: 2 };
  }
  const r = Math.random();
  if (r < 0.28) {
    const e = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    return { kind: "enemy", id: "enemy", name: e.name, emoji: e.emoji, badge: "badge-enemy", mult: e.mult * 0.85, penalty: e.penalty, rounds: 2 };
  }
  if (r < 0.72) return { kind: "chest", id: "wood", name: "Cofre de Madera", emoji: "📦", badge: "badge-wood", mult: 0.9, penalty: 55, rounds: 1 };
  if (r < 0.94) return { kind: "chest", id: "silver", name: "Cofre de Plata", emoji: "🧰", badge: "badge-silver", mult: 1.55, penalty: 75, rounds: 1 };
  if (r < 0.985) return { kind: "chest", id: "gold", name: "Cofre de Oro", emoji: "👑", badge: "badge-gold", mult: 2.5, penalty: 95, rounds: 2 };
  return { kind: "chest", id: "cursed", name: "Cofre Maldito Marina", emoji: "☠️", badge: "badge-cursed", mult: 3.3, penalty: 120, rounds: 3 };
}

function maybeRollAmbush(chest) {
  if (!chest || chest.chainMeta || chest.isBusterCall || chest.isAdmiral || isAmbushNode(chest)) return false;
  if (getGlobalEnemyCooldownRemainingMs(Date.now()) > 0) return false;
  const now = Date.now();
  if (now - (state.lastAmbushAt || 0) < AMBUSH_COOLDOWN_MS) return false;
  const isEnemy = chest.rarity.kind === "enemy";
  const rarityBoost = chest.rarity.id === "cursed" ? 0.14 : (chest.rarity.id === "gold" ? 0.10 : (isEnemy ? 0.08 : 0.04));
  const chance = Math.min(0.32, 0.12 + rarityBoost);
  if (Math.random() < chance) {
    state.lastAmbushAt = now;
    const raider = ENEMY_TEMPLATES[Math.floor(Math.random() * ENEMY_TEMPLATES.length)];
    chest.isAmbush = true;
    chest.rounds = Math.max(2, Number(chest.rounds || 1) || 1);
    chest.ambushRaider = raider.name;
    chest.title = `⚠️ Emboscada de ${raider.name} (${chest.title})`;
    playFeedback("trap");
    return true;
  }
  return false;
}

async function spawnChainNextStep(fromLat, fromLon, nextStep, totalSteps, rewardBonus) {
  const pt = await pickLandPointAround(fromLat, fromLon, 90, 230, null, true);
  const isFinal = nextStep >= totalSteps;
  const enc = isFinal ? pickEncounter("gold") : pickEncounter("enemy");
  const node = {
    id: `chain_${Date.now()}_${nextStep}`,
    title: isFinal ? `Botín Final del Mapa (${nextStep}/${totalSteps})` : `Pista del Tesoro (${nextStep}/${totalSteps})`,
    lat: pt.lat,
    lon: pt.lon,
    rarity: enc,
    rounds: getEffectiveEncounterRounds({ rarity: enc }),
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

export function canStartDailyTreasureChain() {
  syncDailyTracker();
  const today = getLocalDayKey();
  return state.lastTreasureChainDay !== today;
}

export function startTreasureChain(fromShop = false) {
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
  const rewardBonus = fromShop ? 85 : 75;
  void (async () => {
    await spawnChainNextStep(state.lat, state.lon, 1, totalSteps, rewardBonus);
    const firstNode = state.chests.find(c => c.id === state.activeChain?.chestId);
    if (firstNode) map.panTo([firstNode.lat, firstNode.lon]);
    saveProgress();
  })();
  return true;
}

function evaluateFunnyMilestones(won, chest) {
  if (!state.funnyCounters || typeof state.funnyCounters !== "object") {
    state.funnyCounters = { lateNightChests: 0, roundBerriesHits: 0, quickChainWins: 0 };
  }
  if (!Array.isArray(state.funnyMilestonesClaimed)) state.funnyMilestonesClaimed = [];
  const hr = new Date().getHours();
  if (won && chest?.rarity?.kind !== "enemy" && hr >= 0 && hr < 5) {
    state.funnyCounters.lateNightChests = (state.funnyCounters.lateNightChests || 0) + 1;
  }
  if (won && state.berries > 0 && state.berries % 100 === 0) {
    state.funnyCounters.roundBerriesHits = (state.funnyCounters.roundBerriesHits || 0) + 1;
  }
  if (won && (state.quickWalkStreak || 0) >= 3) {
    state.funnyCounters.quickChainWins = (state.funnyCounters.quickChainWins || 0) + 1;
  }

  const milestones = [
    {
      id: "fm_night_owl",
      title: "Capitán Noctámbulo",
      condition: (state.funnyCounters.lateNightChests || 0) >= 3,
      reward: 45,
      msg: "🦉 ¡Reto tonto: 3 cofres de madrugada! (+45 💰)"
    },
    {
      id: "fm_round_100",
      title: "Obsesión por la Cifra Redonda",
      condition: (state.funnyCounters.roundBerriesHits || 0) >= 3,
      reward: 40,
      msg: "🎯 ¡Reto tonto: 3 veces clavando cifra exacta de centenas! (+40 💰)"
    },
    {
      id: "fm_speed_walker",
      title: "Piernas de Brook",
      condition: (state.quickWalkStreak || 0) >= 2,
      reward: 50,
      msg: "⚡ ¡Reto tonto: paseo rápido encadenado! (+50 💰)"
    }
  ];

  for (const m of milestones) {
    if (m.condition && !state.funnyMilestonesClaimed.includes(m.id)) {
      state.funnyMilestonesClaimed.push(m.id);
      state.berries += m.reward;
      return ` · ${m.msg}`;
    }
  }
  return "";
}

export function forceOpenSealedChest(chestId, useMagnetBoost = false) {
  const chest = state.chests.find(c => c.id === chestId);
  if (!chest || chest.opened) return;
  if (useMagnetBoost) {
    if ((state.inventory.magnet || 0) > 0) {
      state.inventory.magnet -= 1;
      chest.sealedBoost = true;
    } else if (state.berries >= 25) {
      state.berries -= 25;
      chest.sealedBoost = true;
    } else {
      showToast("No tienes Imán ni 25 Berries para abrirlo con calma");
      return;
    }
  } else {
    chest.sealedForced = true;
  }
  launchEncounterMinigame(chest.id, 0);
}

export function lowerWantedProfile() {
  if (state.wantedScore <= 0) {
    showToast("Ya tienes perfil bajo en el radar");
    return;
  }
  const cost = Math.max(10, Math.round(getLowerProfileCost() * getPortDiscountFactor()));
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

export async function generateChests(count = 30, appendMode = false) {
  pruneExpiredSupplyPosts();
  let candidates = [];
  if (state.snapToOsm) {
    try {
      candidates = await fetchOsmCandidates(state.lat, state.lon, state.radiusMeters);
    } catch (_) {
      candidates = [];
    }
  }

  const baseExisting = appendMode
    ? (state.chests || []).filter(c => !c.opened)
    : (state.chests || []).filter(c => !c.opened && (Boolean(c.chainMeta) || Boolean(c.isBusterCall)));

  const generated = [];
  const recentlyOpened = state.openedRecord || [];
  const occupiedPool = [...baseExisting];

  for (let i = 0; i < count; i++) {
    let pt = pickSpacedCandidate(
      state.lat,
      state.lon,
      65,
      state.radiusMeters,
      candidates,
      occupiedPool,
      i,
      count
    );

    if (
      recentlyOpened.some(o => distanceMeters(o.lat, o.lon, pt.lat, pt.lon) < 28) ||
      !hasEnoughNodeSpacing(pt, occupiedPool, 32)
    ) {
      pt = await pickLandPointAround(state.lat, state.lon, 85, state.radiusMeters, candidates, false);
    }

    const enc = pickEncounter();
    const uniqueName = generateUniqueChestName();
    const label = enc.kind === "enemy" ? `${enc.name} · ${uniqueName}` : uniqueName;
    const isSealedChest = enc.kind !== "enemy" && Math.random() < 0.20;
    const node = {
      id: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      title: isSealedChest ? `🔒 ${label} (Cerradura rara)` : label,
      lat: pt.lat,
      lon: pt.lon,
      rarity: enc,
      rounds: getEffectiveEncounterRounds({ rarity: enc }),
      opened: false,
      isSealed: isSealedChest
    };
    generated.push(node);
    occupiedPool.push(node);
  }

  if (appendMode) {
    state.chests = [...baseExisting, ...generated].slice(0, MAX_ACTIVE_NODES);
    if (!state.selectedChestId && state.chests.length > 0) {
      state.selectedChestId = state.chests[0].id;
    }
    renderChests();
    updateHud();
    showToast(`¡+${generated.length} encuentros repartidos en la zona!`);
  } else {
    state.chests = [...baseExisting, ...generated].slice(0, MAX_ACTIVE_NODES);
    const stillSelected = state.chests.find(c => c.id === state.selectedChestId && !c.opened);
    state.selectedChestId = stillSelected ? stillSelected.id : (state.chests[0]?.id || null);
    renderChests();
    updateHud();
    showToast("¡Mapa renovado con mejor separación!");
  }
}

async function spawnGoldChestNearby() {
  const pt = await pickLandPointAround(state.lat, state.lon, 55, 170, null, true);
  const enc = pickEncounter("gold");
  const chest = {
    id: `gold_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    title: `${generateUniqueChestName()} Real`,
    lat: pt.lat,
    lon: pt.lon,
    rarity: enc,
    rounds: getEffectiveEncounterRounds({ rarity: enc }),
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

export function claimEndgameGoal(goalId) {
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
  publishMorgansEdition({
    tag: "LEYENDA",
    headline: `¡Hito alcanzado: ${goal.title}!`,
    subhead: `Recompensa de +${goal.rewardBerries} Berries reclamada.`
  });
  playFeedback("open");
  saveProgress();
  updateHud();
  onRenderMissionsSheet();
  showToast(`🏆 ¡Objetivo endgame reclamado! +${goal.rewardBerries} Berries`);
}

export function claimMission(missionId) {
  const m = state.missions.find(x => x.id === missionId);
  if (!m || m.claimed || m.progress < m.target) return;
  m.claimed = true;
  state.berries += m.rewardBerries;
  playFeedback("open");
  saveProgress();
  updateHud();
  onRenderMissionsSheet();
  showToast(`¡Recompensa cobrada: +${m.rewardBerries} Berries!`);
}

export function finalizeEncounter(chest, won, reasonText = "") {
  if (!chest || chest.opened) return;
  isFinalizingEncounter = true;
  activeEnemyEncounterSession = null;
  clearActiveMinigame();
  clearPokestopTimer();
  clearEpicIntroTimer();

  const stakeUsed = Math.max(0, Number(state.allInStake || 0) || 0);
  state.allInStake = 0;

  try {
    syncDailyTracker();
    const isEnemy = isEnemyNode(chest) || isAmbushNode(chest);
    const prevTier = getWantedTier();

    if (!won) {
      if ((state.inventory.shield || 0) > 0) {
        state.inventory.shield -= 1;
        if (isEnemy) setGlobalEnemyLossCooldown(Date.now());
        playFeedback("ping");
        saveProgress();
        updateHud();
        const cdNote = isEnemy ? ` · ${Math.round(GLOBAL_ENEMY_LOSS_COOLDOWN_MS / 1000)}s sin ataques enemigos` : "";
        showToast(`🛡️ ¡Escudo de Tripulación activado! (${reasonText || "Derrota anulada"})${cdNote}`);
        return;
      }

      const ambushRemoved = removeAmbushNodeIfNeeded(chest);
      if (!ambushRemoved) {
        chest.opened = true;
      }

      if (isEnemy) {
        setGlobalEnemyLossCooldown(Date.now());
      }

      const chopperMult = hasCrewPerk("chopper_herb") ? 0.9 : 1.0;
      const fruitBonuses = getDevilFruitBonuses(chest);
      const relicBonuses = getRelicBonuses(chest);
      const allyBonusesLoss = getTavernAllyBonuses();
      const totalPenRed = Math.min(48, (fruitBonuses.penaltyReductionPct || 0) + (relicBonuses.penaltyReductionPct || 0) + (allyBonusesLoss.penaltyReducePct || 0));
      const fruitPenMult = Math.max(0.52, 1 - totalPenRed / 100);
      const ambushPenMult = chest.isAmbush ? 1.2 : 1.0;
      const weatherObjPen = getCurrentWeatherObj();
      const weatherPenMult = weatherObjPen.penaltyMult || 1.0;
      const wantedPenMult = prevTier.penaltyMult || 1.0;
      const pen = Math.round((chest.rarity.penalty || 60) * wantedPenMult * chopperMult * fruitPenMult * ambushPenMult * weatherPenMult) + stakeUsed;
      state.berries = Math.max(0, state.berries - pen);
      state.streakCount = 0;
      state.wantedScore = Math.max(0, state.wantedScore - 1);
      if (chest.chainMeta) {
        state.activeChain = null;
      }
      playFeedback("trap");
      updateMissionProgress(chest.rarity.id, false, isEnemy);
      renderChests();
      saveProgress();
      updateHud();
      const cdNote = isEnemy ? ` · ${Math.round(GLOBAL_ENEMY_LOSS_COOLDOWN_MS / 1000)}s sin ataques enemigos` : "";
      const ambushNote = ambushRemoved ? " · Cofre emboscada desaparecido" : "";
      showToast(`💥 ${reasonText || "Derrota"}: -${pen} Berries${stakeUsed > 0 ? ` (incl. apuesta ${stakeUsed})` : ""}${ambushNote}${cdNote}`);
      return;
    }

    chest.opened = true;
    state.openedCount += 1;
    state.streakCount += 1;
    state.bestStreak = Math.max(state.bestStreak || 0, state.streakCount);
    state.wantedScore += isEnemy ? 2 : 1;
    if (chest.rarity.kind === "enemy") state.enemiesWonCount += 1;
    if (chest.isAmbush) state.ambushesWonCount = (state.ambushesWonCount || 0) + 1;

    const newTier = getWantedTier();
    if (newTier.level > prevTier.level) {
      publishMorgansEdition({
        tag: "RECOMPENSA",
        headline: `¡Tu cartel sube a ${newTier.title}!`,
        subhead: `Recompensa estimada: ${(newTier.bounty || 0).toLocaleString("es-ES")} Berries.`
      });
    }

    const sakeMult = state.doubleLootCharges > 0 ? 2 : 1;
    if (state.doubleLootCharges > 0) {
      state.doubleLootCharges = Math.max(0, state.doubleLootCharges - 1);
    }

    const frenzyBonusPct = state.frenzyCharges > 0 ? 15 : 0;
    if (state.frenzyCharges > 0) {
      state.frenzyCharges = Math.max(0, state.frenzyCharges - 1);
    }

    const nowWalkTs = Date.now();
    const quickWindowMs = 4 * 60 * 1000;
    if (state.lastEncounterAt && (nowWalkTs - state.lastEncounterAt) <= quickWindowMs) {
      state.quickWalkStreak = (state.quickWalkStreak || 0) + 1;
    } else {
      state.quickWalkStreak = 1;
    }
    state.lastEncounterAt = nowWalkTs;
    const quickWalkBonus = (state.quickWalkStreak || 0) >= 2 ? Math.min(30, (state.quickWalkStreak - 1) * 8) : 0;

    if (!Array.isArray(state.recentExploreSpots)) state.recentExploreSpots = [];
    const isFirstVisitSpot = !state.recentExploreSpots.some(
      o => typeof o.lat === "number" && typeof o.lon === "number" && distanceMeters(o.lat, o.lon, chest.lat, chest.lon) < 180
    );
    const firstVisitPct = isFirstVisitSpot ? 12 : 0;
    state.recentExploreSpots.push({ lat: chest.lat, lon: chest.lon, at: nowWalkTs });
    if (state.recentExploreSpots.length > 30) {
      state.recentExploreSpots = state.recentExploreSpots.slice(-30);
    }

    const sealedBonus = chest.sealedBoost ? 20 : (chest.sealedForced ? -10 : 0);
    const ambushBonusPct = chest.isAmbush ? 18 : 0;

    const protectedMemoriesCount = (state.openedRecord || []).filter(m => m.pinned || m.highlight).length;
    const memoryBonusPct = Math.min(12, Math.floor(protectedMemoriesCount / 2));
    const crewBonusPct = Math.min(18, (state.collectedCrew || []).length * 2);
    let crewRolePct = 0;
    if (!isEnemy && hasCrewPerk("luffy_spark")) crewRolePct += 4;
    if (isEnemy && hasCrewPerk("zoro_blade")) crewRolePct += 6;
    if (hasCrewPerk("brook_soul")) crewRolePct += Math.min(14, state.streakCount * 2);
    if (hasCrewPerk("jinbe_sea")) crewRolePct += 4;
    if (hasCrewPerk("sunny_figure")) crewRolePct += 5;

    const weatherObj = getCurrentWeatherObj();
    const baseReward = Math.round(48 * (chest.rarity.mult || 1));
    const robinBonus = chest.chainMeta && hasCrewPerk("robin_poneglyph") ? 18 : 0;
    const relicBonusesWin = getRelicBonuses(chest);
    const allyBonusesWin = getTavernAllyBonuses(nowWalkTs);
    const titleObjWin = getEquippedTitleObj();
    const titleLootPct = titleObjWin?.lootPct || 0;
    const chainBonus = chest.chainMeta ? (chest.chainMeta.isFinal ? (chest.chainMeta.rewardBonus || 75) : 30) + robinBonus + (relicBonusesWin.chainBonus || 0) : 0;
    const stakeWinBonus = stakeUsed > 0 ? Math.round(stakeUsed * 1.25) : 0;
    const fruitBonusesWin = getDevilFruitBonuses(chest);
    const totalMult = (1 + (state.lootBonusPct + frenzyBonusPct + memoryBonusPct + crewBonusPct + crewRolePct + firstVisitPct + ambushBonusPct + fruitBonusesWin.lootBonusPct + relicBonusesWin.lootBonusPct + titleLootPct) / 100) * sakeMult * (weatherObj.berryMult || 1) * (newTier.lootMult || 1) * (allyBonusesWin.berryMult || 1);
    const reward = Math.max(8, Math.round(baseReward * totalMult) + chainBonus + stakeWinBonus + quickWalkBonus + sealedBonus);
    state.berries += reward;
    state.bestSingleLoot = Math.max(state.bestSingleLoot || 0, reward);

    const placeInfo = resolvePlaceLabel(chest.lat, chest.lon, state.customLandmarks, state.territories);
    const hasNamedPoi = placeInfo.placeName && !placeInfo.placeName.startsWith("Coordenadas ");
    const crewMsg = tryCatchCrewMember(chest);
    const fruitResult = tryCollectDevilFruit(chest);
    const fruitMsg = fruitResult.msg;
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
    let relicEpic = null;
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
        relicEpic = {
          kind: "relic",
          isAwakening: false,
          emoji: pickDef.emoji || "🏺",
          name: pickDef.name,
          rarityLabel: pickDef.rarity || "Reliquia",
          effectText: pickDef.desc || pickDef.effect || "Reliquia añadida a tu tesoro."
        };
      } else if (typeof existingRel === "object") {
        existingRel.count = (existingRel.count || 1) + 1;
        extraMsg = ` · 🏺 +1 ${pickDef.name} (x${existingRel.count})`;
      }
    } else if (Math.random() < 0.25) {
      state.inventory.rum = (state.inventory.rum || 0) + 1;
      extraMsg = " · +1 Sake de Binks";
    }

    const memItem = {
      title: chest.title,
      rarity: chest.isAmbush ? `${chest.rarity.name} · Emboscada` : chest.rarity.name,
      at: nowWalkTs,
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
        publishMorgansEdition({
          tag: "TESORO",
          headline: `¡Búsqueda del tesoro #${state.chainsCompleted} completada!`,
          subhead: `Botín reclamado en ${placeInfo.placeName}.`
        });
        chainMsg = " · ¡Búsqueda del tesoro completada!";
      }
    }

    updateMissionProgress(chest.rarity.id, true, isEnemy);
    playFeedback("open");
    renderChests();
    renderMemories();
    saveProgress();
    updateHud();
    const funnyMilestoneMsg = evaluateFunnyMilestones(true, chest);
    const tagBits = [
      isFirstVisitSpot ? "🆕 +12%" : "",
      quickWalkBonus > 0 ? `⚡ Paseo x${state.quickWalkStreak} +${quickWalkBonus}` : "",
      chest.sealedBoost ? "🔓 Cerrojo +20" : (chest.sealedForced ? "🔒 Forzado -10" : ""),
      chest.isAmbush ? "⚠️ +18%" : "",
      stakeWinBonus > 0 ? `🎲 +${stakeWinBonus}` : ""
    ].filter(Boolean).join(" · ");
    const summaryToast = `+${reward} Berries${tagBits ? ` (${tagBits})` : ""}${crewMsg}${fruitMsg}${pointerMsg}${flashMsg}${buggyQuip}${funnyMilestoneMsg}${extraMsg}${chainMsg}`;

    const celebration = fruitResult.epic || relicEpic;
    isFinalizingEncounter = false;

    if (celebration) {
      pendingEpicCelebration = celebration;
      showEpicDropCelebration(celebration, () => {
        pendingEpicCelebration = null;
        showToast(summaryToast);
      });
    } else {
      isClosingSheetInternally = true;
      try {
        closeSheet();
      } finally {
        isClosingSheetInternally = false;
      }
      showToast(summaryToast);
    }
    return;
  } finally {
    isFinalizingEncounter = false;
    isClosingSheetInternally = true;
    try {
      if (!pendingEpicCelebration) closeSheet();
    } finally {
      isClosingSheetInternally = false;
    }
  }
}

export function launchEncounterMinigame(chestId, stakeAmount = 0) {
  const chest = state.chests.find(c => c.id === chestId);
  if (!chest || chest.opened) return;
  const isEnemy = isEnemyNode(chest) || isAmbushNode(chest);
  if (isEnemy) {
    const cdRem = getGlobalEnemyCooldownRemainingMs(Date.now());
    if (cdRem > 0) {
      showToast(`⏳ Enfriamiento tras derrota/huida: ${Math.ceil(cdRem / 1000)}s sin combates enemigos`);
      return;
    }
  }

  const cleanStake = Math.max(0, Math.min(state.berries, Math.round(stakeAmount || 0)));
  state.allInStake = cleanStake;
  if (cleanStake > 0) state.allInStreakCount = (state.allInStreakCount || 0) + 1;
  else state.allInStreakCount = 0;

  const effectiveRounds = getEffectiveEncounterRounds(chest);
  const encounterForGame = {
    ...chest,
    rounds: effectiveRounds,
    rarity: {
      ...(chest.rarity || {}),
      rounds: effectiveRounds
    }
  };

  activeEnemyEncounterSession = isEnemy
    ? {
        active: true,
        chestId: chest.id,
        penalty: Math.max(20, Math.round((chest.rarity?.penalty || 60) * 0.65))
      }
    : null;

  const runGame = () => {
    startRandomMinigame(encounterForGame, { openSheet, closeSheet, finalizeEncounter, showToast });
  };

  if (shouldShowEpicIntro(encounterForGame)) {
    showEpicEncounterIntro(encounterForGame, runGame);
  } else {
    runGame();
  }
}

export function openChest(chestId) {
  const chest = state.chests.find(c => c.id === chestId);
  if (!chest || chest.opened) return;
  const openRadius = getActiveOpenRadius();
  const dist = distanceMeters(state.lat, state.lon, chest.lat, chest.lon);
  if (dist > openRadius) {
    showToast(`Acércate más (${Math.round(dist)} m / máx. ${openRadius} m)`);
    return;
  }

  maybeRollAmbush(chest);
  if (chest.isSealed && !chest.sealedForced && !chest.sealedBoost) {
    const safeId = escapeJsAttr(chest.id);
    const hasMagnet = (state.inventory.magnet || 0) > 0;
    const calmLabel = hasMagnet ? "🧲 Usar 1 Imán (+20 💰)" : "🔓 Forzar con calma 25 💰 (+20 💰)";
    const canCalm = hasMagnet || state.berries >= 25;
    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">🔒 ${escapeHtml(chest.title)}</h3>
        <button type="button" class="close-btn" onclick="cancelMinigame(false, false)">✕</button>
      </div>
      <p class="card-sub" style="margin-top:4px;">Este cofre tiene un cierre raro: si lo fuerzas directo pierdes -10 💰 al cobrar, pero si lo abres con calma te llevas +20 💰 extra.</p>
      <div class="control-row">
        <button type="button" class="btn-secondary" onclick="forceOpenSealedChest('${safeId}', false)">⚡ Forzar ya (-10 💰)</button>
        <button type="button" class="btn-gold" ${!canCalm ? "disabled" : ""} onclick="forceOpenSealedChest('${safeId}', true)">${escapeHtml(calmLabel)}</button>
      </div>
    `);
    return;
  }
  const isFirstVisitSpot = !(state.recentExploreSpots || []).some(
    o => typeof o.lat === "number" && typeof o.lon === "number" && distanceMeters(o.lat, o.lon, chest.lat, chest.lon) < 180
  );
  const canStake50 = state.berries >= 50;
  const canStake100 = state.berries >= 100;
  const safeId = escapeJsAttr(chest.id);
  const previewRounds = getEffectiveEncounterRounds(chest);
  if (state.berries >= 50) {
    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">${escapeHtml(chest.isAmbush ? "⚠️" : chest.rarity.emoji)} ${escapeHtml(chest.title)}</h3>
        <button type="button" class="close-btn" onclick="cancelMinigame(false, false)">✕</button>
      </div>
      <p class="card-sub" style="margin-top:4px;">${escapeHtml(chest.rarity.name)} · ${previewRounds} ${previewRounds === 1 ? "ronda" : "rondas progresivas"}${chest.isAmbush ? " · ¡Emboscada (+18% botín / +20% riesgo)!" : ""} · ${isFirstVisitSpot ? "🆕 Zona nueva (+12% botín)" : "Zona explorada"}</p>
      <p class="card-sub">¿Quieres jugar normal o meter un reto <strong>A Todo o Nada</strong> con extra de Berries si ganas?</p>
      <div class="control-row">
        <button type="button" class="btn-gold" onclick="launchEncounterMinigame('${safeId}', 0)">Entrar normal</button>
        <button type="button" class="btn-secondary" ${!canStake50 ? "disabled" : ""} onclick="launchEncounterMinigame('${safeId}', 50)">🎲 Apostar 50 (+62)</button>
        <button type="button" class="btn-secondary" ${!canStake100 ? "disabled" : ""} onclick="launchEncounterMinigame('${safeId}', 100)">🔥 Apostar 100 (+125)</button>
      </div>
    `);
    return;
  }
  launchEncounterMinigame(chest.id, 0);
}

export function useInventoryItem(itemId) {
  if ((state.inventory[itemId] || 0) <= 0) {
    showToast("No tienes unidades de este objeto");
    return;
  }
  if (itemId === "magnet") {
    const now = Date.now();
    state.inventory.magnet = Math.max(0, (state.inventory.magnet || 0) - 1);
    const baseTs = Math.max(now, Number(state.magnetExpiresAt || 0));
    state.magnetExpiresAt = baseTs + MAGNET_DURATION_MS;
    state.magnetCharges = 0;
    syncWeatherVisualEffects();
    saveProgress();
    updateHud();
    closeSheet();
    showToast("¡Imán activo! +35 m de alcance durante 5 minutos 🧲");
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
    state.localRadarCharges = (state.localRadarCharges || 0) + 1;
    state.localRadarActiveUntil = 0;
    saveProgress();
    updateHud();
    closeSheet();
    showToast(`📡 Radar Local preparado (1 uso): mantén pulsado un punto del mapa (95 m) y recoge 1 tesoro`);
  } else if (itemId === "frenzy_lure") {
    state.inventory.frenzy_lure = Math.max(0, (state.inventory.frenzy_lure || 0) - 1);
    state.frenzyCharges = (state.frenzyCharges || 0) + 2;
    void generateChests(12, true);
    saveProgress();
    updateHud();
    closeSheet();
    showToast("🍖 ¡Cebo de Marea Salvaje! +12 encuentros y +15% Berries en 2 victorias");
  }
}

export function buyShopEntry(entryId) {
  const entry = SHOP_ITEMS.find(s => s.id === entryId);
  if (!entry) return;
  const effectivePrice = Math.max(10, Math.round(entry.price * getPortDiscountFactor()));
  if (state.berries < effectivePrice) {
    showToast(`Necesitas ${effectivePrice} Berries`);
    return;
  }

  if (entry.type === "item") {
    state.berries -= effectivePrice;
    state.inventory[entry.itemId] = (state.inventory[entry.itemId] || 0) + 1;
    saveProgress();
    updateHud();
    onRenderShopSheet();
    showToast(`Comprado: ${entry.name}`);
  } else if (entry.type === "gold_chest") {
    state.berries -= effectivePrice;
    saveProgress();
    updateHud();
    closeSheet();
    void spawnGoldChestNearby();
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
    state.berries -= effectivePrice;
    cooling[0].p.lastSpinAt = 0;
    playFeedback("open");
    saveProgress();
    updateHud();
    renderSupplyPosts();
    onRenderShopSheet();
    showToast(`⚓ Faro listo: ${cooling[0].p.name}`);
  }
}

export function getFilteredChests() {
  const openChests = (state.chests || []).filter(c => !c.opened);
  if (state.nodeFilter === "chests") return openChests.filter(c => !c.chainMeta && c.rarity.kind !== "enemy");
  if (state.nodeFilter === "enemies") return openChests.filter(c => !c.chainMeta && c.rarity.kind === "enemy");
  if (state.nodeFilter === "chains") return openChests.filter(c => Boolean(c.chainMeta));
  return openChests;
}

export function equipTitleById(titleId) {
  const def = UNIFIED_TITLES_AND_ACHIEVEMENTS.find(t => t.id === titleId);
  if (!def || !def.check(state)) {
    showToast("Ese título aún está bloqueado");
    return;
  }
  state.equippedTitleId = def.id;
  saveProgress();
  updateHud();
  onRenderInventorySheet();
  showToast(`🏅 Título equipado: "${def.title}"`);
}

export function togglePinMemory(idx) {
  const list = state.openedRecord || [];
  if (!list[idx]) return;
  list[idx].pinned = !list[idx].pinned;
  state.openedRecord = pruneMemoriesSmart(list);
  saveProgress();
  renderMemories();
  onRenderInventorySheet();
  showToast(list[idx].pinned ? "📌 Recuerdo fijado (protegido)" : "Recuerdo desfijado");
}

registerUiCoreHooks({
  onBeforeCancelMinigame: () => {
    if (isRoundTransitionInProgress()) return;
    cancelMinigame(true, false);
  }
});

registerMapUiHooks({
  onGetDiceRemainingMs: getDiceRemainingMs,
  onGetFilteredChests: getFilteredChests,
  onOpenChest: openChest,
  onOpenSupplyPostModal: openSupplyPostModal,
  onOpenTerritoryModal: openTerritoryManageSheet,
  onFinalizeEncounter: finalizeEncounter,
  onGenerateChests: generateChests,
  onEnsureSupplyPostsAround: ensureSupplyPostsAround,
  onGetSupplyRemainingMs: getSupplyRemainingMs,
  onGetTerritoryDisplayName: getTerritoryDisplayName
});