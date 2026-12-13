import {
  CREW_DEX_POOL,
  DEVIL_FRUIT_CATALOG,
  ENDGAME_GOALS,
  GPS_POINTER_STYLES,
  ITEM_CATALOG,
  LOGPOSE_MODES,
  MAP_NODE_FILTERS,
  MAX_MEMORY_BASE,
  MAX_TERRITORIES,
  RELIC_CATALOG,
  SHOP_ITEMS,
  STORAGE_KEY,
  UNIFIED_TITLES_AND_ACHIEVEMENTS,
  applyLoadedSave,
  exportSaveData,
  getActiveOpenRadius,
  getActivePointerStyle,
  getDevilFruitBonuses,
  getEndgameProgress,
  getPortDiscountFactor,
  isPortRushHourActive,
  getLocalDayKey,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
  pruneMemoriesSmart,
  rotateSeaWeatherIfNeeded,
  saveProgress,
  state,
  syncDailyTracker
} from "./state.js";
import { distanceMeters } from "./geo.js";
import {
  closeSheet,
  getCurrentWeatherObj,
  openSheet,
  showToast
} from "./ui-core.js";
import {
  applyPointerVisualStyle,
  collectTreasureFromLocalRadar,
  focusMemoryLocation,
  focusTerritoryMarkerOnMap,
  formatMemoryCoords,
  getFilteredMemories,
  getMemoryFilterMode,
  getMemoryPlaceText,
  getShowMemoryPins,
  isPointerUnlocked,
  openRadiusCircle,
  renderChests,
  renderDailyRoute,
  renderMemories,
  renderSupplyPosts,
  renderTerritories,
  selectRadarStop,
  selectRadarTarget,
  setMemoryFilterMode,
  setShowMemoryPins,
  toggleFullscreenMode,
  updateHud
} from "./map-ui.js";
import {
  buyShopEntry,
  cancelMinigame,
  canStartDailyTreasureChain,
  claimEndgameGoal,
  claimMission,
  claimSevenDayReward,
  collectTerritoryTribute,
  equipTitleById,
  escapeHtml,
  escapeJsAttr,
  generateChests,
  getTerritoryDisplayName,
  investInTerritoryTribute,
  forceOpenSealedChest,
  launchEncounterMinigame,
  lowerWantedProfile,
  openSupplyPostModal,
  openTerritoryManageSheet,
  registerEncounterSheetHooks,
  renameTerritory,
  spinSupplyPost,
  startTreasureChain,
  togglePinMemory,
  upgradeTerritory,
  useInventoryItem
} from "./encounters.js";

function buildPlayerStatsBlockHtml() {
  const ownedCrew = (state.collectedCrew || []).length;
  const ownedFruits = (state.devilFruits || []).length;
  const ownedRelics = (state.relics || []).length;
  const ownedTerr = (state.territories || []).length;
  const unlockedTitles = UNIFIED_TITLES_AND_ACHIEVEMENTS.filter(t => t.check(state)).length;
  const bestAccTxt = typeof state.bestAccuracy === "number" ? `±${Math.round(state.bestAccuracy)} m` : "—";
  const currAccTxt = state.hasRealGps && typeof state.accuracy === "number" ? `±${Math.round(state.accuracy)} m` : "SIN GPS";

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
        <div class="card-row">
          <div>
            <div class="card-title">🤪 Retos tontos y paseo rápido</div>
            <div class="card-sub">Paseo rápido actual: <strong>x${state.quickWalkStreak || 0}</strong> · Madrugadas: <strong>${state.funnyCounters?.lateNightChests || 0}</strong> · Cifras redondas: <strong>${state.funnyCounters?.roundBerriesHits || 0}</strong> · Retos cobrados: <strong>${(state.funnyMilestonesClaimed || []).length}/3</strong></div>
          </div>
          <span class="badge badge-gold">Extras</span>
        </div>
      </div>
    </details>
  `;
}

export function renderMissionsSheet() {
  syncDailyTracker();
  const cyc = getSevenDayCycleInfo();
  const todayKey = getLocalDayKey();
  const todayObj = cyc.days.find(d => d.dayKey === todayKey);
  const dailyReady = Boolean(todayObj && !todayObj.claimed);

  const cycleCardsHtml = cyc.days.map(d => {
    const safeDayKey = escapeJsAttr(d.dayKey);
    const statusBadge = d.claimed
      ? `<span class="badge badge-silver">Cobrado</span>`
      : (d.isToday
          ? `<button class="btn-gold" onclick="claimSevenDayReward('${safeDayKey}')">+${d.reward} 💰</button>`
          : `<span class="badge badge-wood">${d.isPast ? "Pasado" : "Próximo"}</span>`);
    const borderCol = d.isToday ? "rgba(251,191,36,0.75)" : "rgba(255,255,255,0.08)";
    const bgCol = d.isToday ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.03)";
    return `
      <div class="card-row" style="border-color:${borderCol};background:${bgCol};padding:9px 11px;">
        <div>
          <div class="card-title" style="font-size:12.5px;">${d.isToday ? "👉 " : ""}Día ${d.dayNum}/7 · +${d.reward} Berries</div>
          <div class="card-sub">${escapeHtml(d.dayKey)}${d.isToday ? " · ¡Disponible hoy!" : ""}</div>
        </div>
        ${statusBadge}
      </div>
    `;
  }).join("");

  const rows = state.missions.map(m => {
    const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
    const ready = !m.claimed && m.progress >= m.target;
    const safeId = escapeJsAttr(m.id);
    const btnHtml = m.claimed
      ? `<span class="badge badge-silver">Completada</span>`
      : `<button class="btn-gold" ${!ready ? "disabled" : ""} onclick="claimMission('${safeId}')">+${m.rewardBerries} 💰</button>`;
    return `
      <div class="card-row">
        <div style="flex:1;">
          <div class="card-title">📜 ${escapeHtml(m.title)} (${m.progress}/${m.target})</div>
          <div class="card-sub">${escapeHtml(m.desc)}</div>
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
    const safeId = escapeJsAttr(g.id);
    const btnHtml = done
      ? `<span class="badge badge-gold">👑 Logrado</span>`
      : `<button class="btn-gold" ${!ready ? "disabled" : ""} onclick="claimEndgameGoal('${safeId}')">+${g.rewardBerries} 💰</button>`;
    return `
      <div class="card-row">
        <div style="flex:1;">
          <div class="card-title">🏆 ${escapeHtml(g.title)} (${curr}/${g.target})</div>
          <div class="card-sub">${escapeHtml(g.desc)}</div>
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
        <div class="card-sub">${escapeHtml(chainSubText)}</div>
      </div>
      <button class="btn-gold" ${(!chainActive && !chainAvailableToday) ? "disabled" : ""} onclick="startTreasureChain(false)">${escapeHtml(chainBtnText)}</button>
    </div>
    <div class="card-sub" style="margin-top:0;margin-bottom:12px;">
      Victorias: <strong>${state.enemiesWonCount}</strong> · Emboscadas ganadas: <strong>${state.ambushesWonCount || 0}</strong> · Racha: <strong>${state.streakCount}</strong> (Récord: <strong>${state.bestStreak || 0}</strong>) · Cadenas completadas: <strong>${state.chainsCompleted || 0}</strong>
    </div>

    <details class="accordion-box" open>
      <summary>📜 Misiones Diarias (${state.missions.filter(m => m.claimed).length}/${state.missions.length})</summary>
      <div class="accordion-body">
        ${rows}
      </div>
    </details>

    <details class="accordion-box">
      <summary>👑 Objetivos Endgame (${claimedSet.size}/${ENDGAME_GOALS.length})</summary>
      <div class="accordion-body">
        ${endgameRows}
      </div>
    </details>
  `);
}

export function renderInventorySheet() {
  syncDailyTracker();
  const today = getLocalDayKey();
  const invEntries = Object.entries(ITEM_CATALOG).map(([id, meta]) => {
    const qty = state.inventory[id] || 0;
    const safeId = escapeJsAttr(id);
    const actionBtn = meta.usable
      ? `<button class="btn-gold" ${qty <= 0 ? "disabled" : ""} onclick="useInventoryItem('${safeId}')">Usar</button>`
      : `<span class="badge badge-silver">Pasivo</span>`;
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(meta.emoji)} ${escapeHtml(meta.name)} (x${qty})</div>
          <div class="card-sub">${escapeHtml(meta.desc)}</div>
        </div>
        ${actionBtn}
      </div>
    `;
  }).join("");

  const terrList = state.territories || [];
  const terrHtml = terrList.length
    ? terrList.map(t => {
        const rad = getTerritoryRadiusForLevel(t.level || 1);
        t.radius = rad;
        const dist = (state.hasRealGps && typeof t.lat === "number" && typeof t.lon === "number")
          ? Math.round(distanceMeters(state.lat, state.lon, t.lat, t.lon))
          : null;
        const inZone = typeof dist === "number" && dist <= rad;
        const claimed = t.lastTributeDay === today;
        const upgCost = (t.level || 1) * 140;
        const invAmount = t.pendingInvestment || 0;
        const displayLabel = getTerritoryDisplayName(t);
        const safeId = escapeJsAttr(t.id || "");
        const escapedName = escapeHtml(displayLabel);
        return `
          <div class="card-row" style="flex-direction:column;align-items:stretch;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
              <div>
                <div class="card-title">🏴‍☠️ ${escapedName} <span class="badge badge-gold">Nv.${t.level || 1}</span> <span class="badge badge-silver">${rad} m</span></div>
                <div class="card-sub">Tributo base: <strong>+${t.income || 25} 💰</strong> · Invertido: <strong>${invAmount} 💰</strong> (${invAmount > 0 ? `+${Math.round(invAmount * 1.3)} 💰 en próximo cobro` : "sin reinversión"}) · ${typeof dist === "number" ? `A ${dist} m (${inZone ? "✅ Dentro" : "⏳ Fuera"})` : "Sin GPS"}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                <button class="btn-secondary" onclick="focusTerritoryMarkerOnMap('${safeId}')">📍 Ver</button>
                <button class="btn-gold" ${(!inZone || claimed) ? "disabled" : ""} onclick="collectTerritoryTribute('${safeId}')">${claimed ? "Cobrado" : "Cobrar"}</button>
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <input data-terr-input="${escapeHtml(String(t.id || ""))}" type="text" value="${escapedName}" placeholder="Nombre personalizado..." style="flex:1;min-width:140px;padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:12px;" />
              <button class="btn-secondary" onclick="renameTerritory('${safeId}')">💾 Guardar</button>
              <button class="btn-secondary" ${state.berries < upgCost ? "disabled" : ""} onclick="upgradeTerritory('${safeId}')">⬆️ Mejorar (${upgCost}💰)</button>
              <button class="btn-secondary" ${state.berries < 25 ? "disabled" : ""} onclick="investInTerritoryTribute('${safeId}')">📈 Reinvertir 25💰</button>
            </div>
          </div>
        `;
      }).join("")
    : `<p class="card-sub">Aún no has conquistado territorios. Conquista paradas en el mapa para reclamar zonas (5 m base + 5 m/nivel) y tócalas en el mapa para gestionarlas.</p>`;

  const crewOwned = state.collectedCrew || [];
  const crewHtml = CREW_DEX_POOL.map(c => {
    const found = crewOwned.find(o => o.id === c.id);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(c.emoji)} ${found && found.shiny ? "✨ " : ""}${escapeHtml(c.name)} <span class="badge badge-silver">${escapeHtml(c.role)}</span></div>
          <div class="card-sub">${found ? `${escapeHtml(c.perkText)} · ${found.shiny ? "Despertado ✨" : "Reclutado"}` : `Bloqueado · ${escapeHtml(c.perkText)}`}</div>
        </div>
        <span class="badge ${found ? "badge-gold" : "badge-wood"}">${found ? (found.shiny ? "✨ Despertar" : "Obtenido") : "Por descubrir"}</span>
      </div>
    `;
  }).join("");

  const fruitBonuses = getDevilFruitBonuses();
  const ownedFruitsMap = new Map((state.devilFruits || []).map(f => [f.id, f]));
  const fruitsHtml = DEVIL_FRUIT_CATALOG.map(df => {
    const owned = ownedFruitsMap.get(df.id);
    const count = owned?.count || 0;
    const awakened = Boolean(owned?.awakened);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(df.emoji)} ${escapeHtml(df.name)} ${awakened ? '<span class="badge badge-gold">✨ DESPERTADA</span>' : (count > 0 ? `<span class="badge badge-silver">x${count}</span>` : "")}</div>
          <div class="card-sub">${escapeHtml(df.perk)} · ${escapeHtml(df.rarity)}</div>
        </div>
        <span class="badge ${count > 0 ? "badge-gold" : "badge-wood"}">${awakened ? "Despertada" : (count > 0 ? `Obtenida (x${count})` : "Sin hallar")}</span>
      </div>
    `;
  }).join("");

  const ownedRelics = state.relics || [];
  const relicBonuses = getRelicBonuses();
  const relicsHtml = RELIC_CATALOG.map(rel => {
    const found = ownedRelics.find(x => (typeof x === "string" ? x === rel.name : x.id === rel.id));
    const count = typeof found === "object" && found?.count ? found.count : (found ? 1 : 0);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(rel.emoji)} ${escapeHtml(rel.name)} ${count > 0 ? `<span class="badge badge-gold">x${count}</span>` : ""}</div>
          <div class="card-sub">${escapeHtml(rel.perkText)} · ${escapeHtml(rel.rarity)} (${escapeHtml(rel.sourceLabel)})</div>
        </div>
        <span class="badge ${count > 0 ? "badge-gold" : "badge-wood"}">${count > 0 ? `Obtenida (x${count})` : "Por hallar"}</span>
      </div>
    `;
  }).join("");

  const unlockedTitleDefs = UNIFIED_TITLES_AND_ACHIEVEMENTS.filter(t => t.check(state));
  const titlesHtml = UNIFIED_TITLES_AND_ACHIEVEMENTS.map(t => {
    const unlocked = t.check(state);
    const equipped = state.equippedTitleId === t.id;
    const safeId = escapeJsAttr(t.id);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">🏅 "${escapeHtml(t.title)}" <span class="badge badge-silver">${escapeHtml(t.achName)}</span></div>
          <div class="card-sub">${escapeHtml(t.desc)} · <strong>${escapeHtml(t.perkText)}</strong></div>
        </div>
        ${unlocked
          ? `<button class="${equipped ? "btn-secondary" : "btn-gold"}" onclick="equipTitleById('${safeId}')">${equipped ? "Equipado" : "Equipar"}</button>`
          : `<span class="badge badge-wood">Bloqueado</span>`}
      </div>
    `;
  }).join("");

  const allMemories = state.openedRecord || [];
  const filteredMemories = getFilteredMemories();
  const memFilterMode = getMemoryFilterMode();
  const showMemPins = getShowMemoryPins();
  const maxMemoryCap = MAX_MEMORY_BASE + (state.territories || []).length * 10;
  const memHtml = filteredMemories.length
    ? filteredMemories.slice(0, 35).map(item => {
        const realIdx = allMemories.indexOf(item);
        const whenStr = item.at
          ? new Date(item.at).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
          : "";
        const hasCoords = typeof item.lat === "number" && typeof item.lon === "number";
        const placeText = getMemoryPlaceText(item);
        const coordsText = formatMemoryCoords(item.lat, item.lon);
        const isPinned = Boolean(item.pinned);
        const isLandmark = Boolean(item.highlight || item.highlightName);
        return `
          <div class="card-row">
            <div>
              <div class="card-title">${isPinned ? "📌 " : (isLandmark ? "🏛️ " : "")}${escapeHtml(item.title)} <span class="badge badge-silver">${escapeHtml(item.rarity || "Cofre")}</span></div>
              <div class="card-sub">${escapeHtml(whenStr)}${isPinned ? " · Fijado 📌" : ""}${isLandmark ? " · Hito 🏛️" : ""}</div>
              <div class="card-sub" style="color:#93c5fd;">📌 ${escapeHtml(placeText)}</div>
              <div class="card-sub" style="color:#cbd5e1;">🌐 ${escapeHtml(coordsText)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              ${realIdx >= 0 ? `<button class="btn-secondary" onclick="togglePinMemory(${realIdx})">${isPinned ? "Desfijar" : "Fijar"}</button>` : ""}
              ${hasCoords && realIdx >= 0 ? `<button class="btn-secondary" onclick="focusMemoryLocation(${realIdx})">📍 Ver</button>` : ""}
            </div>
          </div>
        `;
      }).join("")
    : `<p class="card-sub">No hay recuerdos que coincidan con este filtro.</p>`;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Equipo, Zonas y Recuerdos</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>

    <details class="accordion-box" open>
      <summary>🎒 Mochila de Objetos (${Object.values(state.inventory || {}).reduce((a, b) => a + (b || 0), 0)})</summary>
      <div class="accordion-body">
        ${invEntries}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏴‍☠️ Territorios (${terrList.length}/${MAX_TERRITORIES})</summary>
      <div class="accordion-body">
        ${terrHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>📖 Compendio de Tripulación (${crewOwned.length}/${CREW_DEX_POOL.length})</summary>
      <div class="accordion-body">
        ${crewHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🍎 Frutas del Diablo (${fruitBonuses.ownedCount}/${DEVIL_FRUIT_CATALOG.length} · +${fruitBonuses.lootBonusPct}% botín)</summary>
      <div class="accordion-body">
        ${fruitsHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏺 Reliquias (${relicBonuses.ownedCount}/${RELIC_CATALOG.length} · +${relicBonuses.lootBonusPct}% botín)</summary>
      <div class="accordion-body">
        ${relicsHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏅 Títulos y Logros (${unlockedTitleDefs.length}/${UNIFIED_TITLES_AND_ACHIEVEMENTS.length})</summary>
      <div class="accordion-body">
        ${titlesHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🗺️ Recuerdos en el Mapa (${allMemories.length}/${maxMemoryCap})</summary>
      <div class="accordion-body">
        <div class="control-row" style="margin-top:0;margin-bottom:8px;">
          <button class="btn-secondary" onclick="toggleMemoryPinsOnMap()">${showMemPins ? "Ocultar chinchetas" : "Mostrar chinchetas"}</button>
          <button class="${memFilterMode === "all" ? "btn-gold" : "btn-secondary"}" onclick="setMemoryFilterAndRefresh('all')">Todos (${allMemories.length})</button>
          <button class="${memFilterMode === "pinned" ? "btn-gold" : "btn-secondary"}" onclick="setMemoryFilterAndRefresh('pinned')">Fijados 📌 (${allMemories.filter(x => x.pinned).length})</button>
          <button class="${memFilterMode === "landmark" ? "btn-gold" : "btn-secondary"}" onclick="setMemoryFilterAndRefresh('landmark')">Hitos 🏛️ (${allMemories.filter(x => x.highlight || x.highlightName).length})</button>
        </div>
        ${memHtml}
      </div>
    </details>
  `);
}

export function renderShopSheet(activeCategory = "all") {
  const categories = [
    { id: "all", label: "Todo" },
    { id: "consumable", label: "Objetos y Bufos" },
    { id: "route", label: "Ruta y Faros" },
    { id: "upgrade", label: "Mejoras" }
  ];
  const catButtons = categories.map(c =>
    `<button class="${activeCategory === c.id ? "btn-gold" : "btn-secondary"}" onclick="renderShopSheet('${escapeJsAttr(c.id)}')">${escapeHtml(c.label)}</button>`
  ).join("");

  const filtered = activeCategory === "all"
    ? SHOP_ITEMS
    : SHOP_ITEMS.filter(s => s.category === activeCategory);

  const itemsHtml = filtered.map(item => {
    const isMaxLoot = item.type === "loot_upgrade" && state.lootBonusPct >= 45;
    const discPrice = Math.max(10, Math.round(item.price * getPortDiscountFactor()));
    const hasDisc = discPrice < item.price;
    const canAfford = state.berries >= discPrice && !isMaxLoot;
    const safeId = escapeJsAttr(item.id);
    const priceLabel = isMaxLoot ? "Máximo" : (hasDisc ? `${discPrice} 💰 (antes ${item.price})` : `${item.price} 💰`);
    return `
      <div class="card-row">
        <div>
          <div class="card-title">${escapeHtml(item.emoji)} ${escapeHtml(item.name)}</div>
          <div class="card-sub">${escapeHtml(item.desc)}</div>
        </div>
        <button class="btn-gold" ${!canAfford ? "disabled" : ""} onclick="buyShopEntry('${safeId}')">${escapeHtml(priceLabel)}</button>
      </div>
    `;
  }).join("");

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Tienda · ${state.berries.toLocaleString("es-ES")} 💰</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>
    ${isPortRushHourActive() ? `<div class="card-row" style="border-color:rgba(251,191,36,0.65);background:rgba(251,191,36,0.12);margin-bottom:10px;"><div><div class="card-title">⚓ ¡Hora Punta en el Puerto (-15% dto.)!</div><div class="card-sub">Descuento activo en compras y rebaja de perfil.</div></div><span class="badge badge-gold">-15%</span></div>` : ""}
    <div class="control-row" style="margin-top:0;margin-bottom:10px;">
      ${catButtons}
    </div>
    ${itemsHtml}
  `);
}

export function renderConfigSheet() {
  const poseOptions = Object.entries(LOGPOSE_MODES)
    .map(([k, v]) => `<option value="${escapeHtml(k)}" ${state.logPoseMode === k ? "selected" : ""}>${escapeHtml(v)}</option>`)
    .join("");
  const filterOptions = Object.entries(MAP_NODE_FILTERS)
    .map(([k, v]) => `<option value="${escapeHtml(k)}" ${state.nodeFilter === k ? "selected" : ""}>${escapeHtml(v)}</option>`)
    .join("");
  const curWeather = getCurrentWeatherObj();

  const pointerCardsHtml = GPS_POINTER_STYLES.map(ps => {
    const unlocked = isPointerUnlocked(ps.id);
    const active = state.pointerStyleId === ps.id;
    const safeId = escapeJsAttr(ps.id);
    return `
      <div class="card-row" style="border-color:${active ? "rgba(251,191,36,0.85)" : "rgba(255,255,255,0.08)"};background:${active ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.03)"};">
        <div>
          <div class="card-title" style="display:flex;align-items:center;gap:8px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:999px;background:${escapeHtml(ps.color)};color:#0b1120;font-size:13px;box-shadow:${escapeHtml(ps.glow)};border:1.5px solid ${escapeHtml(ps.ringColor || "#fff")};">${escapeHtml(ps.emoji)}</span>
            <span>${escapeHtml(ps.name)}</span>
            <span class="badge badge-silver">${escapeHtml(ps.rarity)}</span>
          </div>
          <div class="card-sub">${escapeHtml(ps.desc)}${!unlocked ? ` · Hallazgo en tesoros (${Math.round((ps.dropChance || 0.15) * 100)}% base)` : ""}</div>
        </div>
        ${unlocked
          ? `<button class="${active ? "btn-secondary" : "btn-gold"}" onclick="setGpsPointerStyle('${safeId}')">${active ? "Activo" : "Usar"}</button>`
          : `<span class="badge badge-wood">🔒 En cofres</span>`}
      </div>
    `;
  }).join("");

  const customPoints = state.customLandmarks || [];
  const customPointsHtml = customPoints.length
    ? customPoints.map((cp, idx) => `
        <div class="card-row">
          <div>
            <div class="card-title">🏛️ ${escapeHtml(cp.name || "Hito marcado")}</div>
            <div class="card-sub">🌐 ${Number(cp.lat).toFixed(5)}, ${Number(cp.lon).toFixed(5)}</div>
          </div>
          <button class="btn-secondary" onclick="removeCustomLandmark(${idx})">Borrar</button>
        </div>
      `).join("")
    : `<p class="card-sub">Sin hitos personalizados guardados todavía.</p>`;

  openSheet(`
    <div class="sheet-head">
      <h3 style="margin: 0;">Ajustes del Log Pose</h3>
      <button class="close-btn" onclick="closeSheet()">✕</button>
    </div>

    <div class="control-row" style="margin-top:0;margin-bottom:10px;">
      <button class="btn-secondary" onclick="toggleFullscreenMode()">⛶ Pantalla completa</button>
    </div>
    <div class="cfg-grid">
      <div class="cfg-item">
        <label for="cfgLogPose">Modo del Log Pose</label>
        <select id="cfgLogPose">${poseOptions}</select>
      </div>
      <div class="cfg-item">
        <label for="cfgNodeFilter">Filtro en el mapa</label>
        <select id="cfgNodeFilter">${filterOptions}</select>
      </div>
      <div class="cfg-item">
        <label for="cfgRadius">Radio de generación (m)</label>
        <input id="cfgRadius" type="number" min="200" max="2500" step="50" value="${state.radiusMeters}" />
      </div>
      <div class="cfg-item">
        <label for="cfgPoorAcc">Umbral GPS impreciso (m)</label>
        <input id="cfgPoorAcc" type="number" min="20" max="300" step="5" value="${state.maxPoorAccuracyMeters}" />
      </div>
      <div class="cfg-item">
        <label for="cfgSnapOsm">Ajustar a calles/caminos OSM</label>
        <select id="cfgSnapOsm">
          <option value="1" ${state.snapToOsm ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.snapToOsm ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
      <div class="cfg-item">
        <label for="cfgFilterGps">Filtrar saltos GPS malos</label>
        <select id="cfgFilterGps">
          <option value="1" ${state.filterPoorGps ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.filterPoorGps ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
      <div class="cfg-item">
        <label for="cfgSmooth">Suavizado de posición</label>
        <select id="cfgSmooth">
          <option value="1" ${state.smoothMarker ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.smoothMarker ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
      <div class="cfg-item">
        <label for="cfgFollow">Seguir cámara con GPS</label>
        <select id="cfgFollow">
          <option value="1" ${state.followCamera ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.followCamera ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
      <div class="cfg-item">
        <label for="cfgDailyRoute">Ruta recorrida del día</label>
        <select id="cfgDailyRoute">
          <option value="1" ${state.showDailyRoute ? "selected" : ""}>Visible en mapa</option>
          <option value="0" ${!state.showDailyRoute ? "selected" : ""}>Oculta</option>
        </select>
      </div>
      <div class="cfg-item">
        <label for="cfgAutoRespawn">Dado (5m) / Auto (~500m)</label>
        <select id="cfgAutoRespawn">
          <option value="1" ${state.autoRespawn ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.autoRespawn ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
      <div class="cfg-item">
        <label>Clima actual (${escapeHtml(curWeather.emoji)} ${escapeHtml(curWeather.name)})</label>
        <div class="card-sub" style="margin-top:2px;">Automática cada 15 min</div>
      </div>
      <div class="cfg-item">
        <label for="cfgSound">Sonido y vibración</label>
        <select id="cfgSound">
          <option value="1" ${state.soundFeedback ? "selected" : ""}>Activado</option>
          <option value="0" ${!state.soundFeedback ? "selected" : ""}>Desactivado</option>
        </select>
      </div>
    </div>

    <div class="control-row">
      <button class="btn-gold" onclick="saveConfigFromSheet()">Guardar ajustes</button>
    </div>

    <details class="accordion-box">
      <summary>🎯 Punteros GPS (${(state.unlockedPointerIds || ["compass_gold"]).length}/${GPS_POINTER_STYLES.length} · Activo: ${escapeHtml(getActivePointerStyle().name)})</summary>
      <div class="accordion-body">
        ${pointerCardsHtml}
      </div>
    </details>

    <details class="accordion-box">
      <summary>🏛️ Hitos personalizados de zona (${customPoints.length})</summary>
      <div class="accordion-body">
        <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
          <input id="customLandmarkName" type="text" placeholder="Ej. Mirador del Puerto, Plaza Mayor..." style="flex:1;min-width:160px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:12px;" />
          <button class="btn-gold" onclick="addCustomLandmarkHere()">📌 Marcar aquí</button>
        </div>
        ${customPointsHtml}
      </div>
    </details>

    <div class="section-label">Partida y copia de seguridad</div>
    <div class="control-row">
      <button class="btn-secondary" onclick="exportSaveJson()">Exportar JSON</button>
      <button class="btn-secondary" onclick="importSaveJson()">Importar JSON</button>
      <button class="btn-danger" onclick="resetProgress()">Reiniciar partida</button>
    </div>
  `);
}

function setGpsPointerStyle(styleId) {
  if (!isPointerUnlocked(styleId)) {
    showToast("🔒 Aún no has desbloqueado este puntero en tesoros");
    return;
  }
  state.pointerStyleId = styleId;
  applyPointerVisualStyle();
  saveProgress();
  updateHud();
  renderConfigSheet();
  const st = getActivePointerStyle();
  showToast(`🎯 Puntero GPS equipado: ${st.emoji} ${st.name}`);
}

function addCustomLandmarkHere() {
  if (!state.hasRealGps || typeof state.lat !== "number" || typeof state.lon !== "number") {
    showToast("Espera a tener señal GPS real para marcar un hito");
    return;
  }
  const input = document.getElementById("customLandmarkName");
  const name = (input?.value || "").trim();
  if (!name) {
    showToast("Escribe un nombre para el hito");
    return;
  }
  if (!Array.isArray(state.customLandmarks)) state.customLandmarks = [];
  state.customLandmarks.unshift({
    id: `lm_${Date.now()}`,
    name,
    lat: state.lat,
    lon: state.lon,
    createdAt: Date.now()
  });
  state.customLandmarks = state.customLandmarks.slice(0, 60);
  if (Array.isArray(state.openedRecord)) {
    state.openedRecord = pruneMemoriesSmart(state.openedRecord.map(item => {
      if (typeof item.lat === "number" && typeof item.lon === "number" && distanceMeters(item.lat, item.lon, state.lat, state.lon) <= 180) {
        return {
          ...item,
          pinned: true,
          highlight: true,
          highlightName: name,
          placeName: `${name} (${Math.round(distanceMeters(item.lat, item.lon, state.lat, state.lon))} m)`
        };
      }
      return item;
    }));
  }
  saveProgress();
  renderMemories();
  renderConfigSheet();
  showToast(`🏛️ Hito guardado: ${name}`);
}

function removeCustomLandmark(idx) {
  if (!Array.isArray(state.customLandmarks) || !state.customLandmarks[idx]) return;
  const removed = state.customLandmarks[idx];
  state.customLandmarks.splice(idx, 1);
  if (Array.isArray(state.openedRecord)) {
    state.openedRecord = pruneMemoriesSmart(state.openedRecord.map(item => {
      if (item.highlightName === removed.name) {
        return { ...item, highlight: false, highlightName: null, placeName: null };
      }
      return item;
    }));
  }
  saveProgress();
  renderMemories();
  renderConfigSheet();
  showToast("Hito eliminado");
}

function toggleMemoryPinsOnMap() {
  setShowMemoryPins(!getShowMemoryPins());
  renderMemories();
  renderInventorySheet();
  showToast(getShowMemoryPins() ? "Chinchetas de recuerdos visibles en el mapa" : "Chinchetas de recuerdos ocultas");
}

function setMemoryFilterAndRefresh(mode) {
  setMemoryFilterMode(mode);
  renderMemories();
  renderInventorySheet();
}

function cycleSeaWeatherNow() {
  rotateSeaWeatherIfNeeded(Date.now(), true);
  saveProgress();
  updateHud();
  renderConfigSheet();
  const w = getCurrentWeatherObj();
  showToast(`🌦️ Nuevo clima: ${w.emoji} ${w.name}`);
}

function saveConfigFromSheet() {
  const prevRadius = state.radiusMeters;
  state.logPoseMode = document.getElementById("cfgLogPose").value;
  state.nodeFilter = document.getElementById("cfgNodeFilter").value;
  state.radiusMeters = Math.max(200, Math.min(2500, Number(document.getElementById("cfgRadius").value) || 650));
  state.maxPoorAccuracyMeters = Math.max(20, Math.min(300, Number(document.getElementById("cfgPoorAcc").value) || 75));
  state.snapToOsm = document.getElementById("cfgSnapOsm").value === "1";
  state.filterPoorGps = document.getElementById("cfgFilterGps").value === "1";
  state.smoothMarker = document.getElementById("cfgSmooth").value === "1";
  state.followCamera = document.getElementById("cfgFollow").value === "1";
  state.showDailyRoute = document.getElementById("cfgDailyRoute").value === "1";
  state.autoRespawn = document.getElementById("cfgAutoRespawn").value === "1";
  state.autoWeather = true;
  rotateSeaWeatherIfNeeded(Date.now(), false);
  state.soundFeedback = document.getElementById("cfgSound").value === "1";

  openRadiusCircle.setRadius(getActiveOpenRadius());
  saveProgress();
  renderChests();
  renderDailyRoute();
  updateHud();
  closeSheet();
  showToast("Ajustes guardados");
  if (
    Math.abs(state.radiusMeters - prevRadius) >= 100 &&
    state.gpsGraceDone &&
    state.hasRealGps &&
    typeof state.lat === "number" &&
    typeof state.lon === "number"
  ) {
    void generateChests(30, false);
  }
}

function exportSaveJson() {
  try {
    const payload = JSON.stringify(exportSaveData(), null, 2);
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `grand-line-go-partida-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("Archivo JSON de partida descargado");
  } catch (_) {
    showToast("No se pudo exportar el archivo JSON");
  }
}

function importSaveJson() {
  const fileInput = document.getElementById("importJsonFileInput");
  if (!fileInput) {
    showToast("No se encontró el selector de archivos");
    return;
  }
  fileInput.value = "";
  fileInput.onchange = async (ev) => {
    const file = ev?.target?.files?.[0];
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText.trim());
      if (!applyLoadedSave(parsed)) {
        showToast("Archivo de partida no válido");
        return;
      }
      saveProgress();
      renderChests();
      renderTerritories();
      renderMemories();
      renderSupplyPosts();
      renderDailyRoute();
      applyPointerVisualStyle();
      updateHud();
      showToast("Partida importada desde archivo");
    } catch (_) {
      showToast("No se pudo leer el archivo JSON");
    }
  };
  fileInput.click();
}

function resetProgress() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

registerEncounterSheetHooks({
  onRenderMissionsSheet: renderMissionsSheet,
  onRenderInventorySheet: renderInventorySheet,
  onRenderShopSheet: renderShopSheet
});

window.cancelMinigame = cancelMinigame;
window.closeSheet = closeSheet;
window.claimMission = claimMission;
window.claimEndgameGoal = claimEndgameGoal;
window.claimSevenDayReward = claimSevenDayReward;
window.startTreasureChain = startTreasureChain;
window.useInventoryItem = useInventoryItem;
window.buyShopEntry = buyShopEntry;
window.renderMissionsSheet = renderMissionsSheet;
window.renderInventorySheet = renderInventorySheet;
window.renderShopSheet = renderShopSheet;
window.renderConfigSheet = renderConfigSheet;
window.saveConfigFromSheet = saveConfigFromSheet;
window.exportSaveJson = exportSaveJson;
window.importSaveJson = importSaveJson;
window.resetProgress = resetProgress;
window.collectTerritoryTribute = collectTerritoryTribute;
window.upgradeTerritory = upgradeTerritory;
window.investInTerritoryTribute = investInTerritoryTribute;
window.renameTerritory = renameTerritory;
window.focusTerritoryMarkerOnMap = focusTerritoryMarkerOnMap;
window.openTerritoryManageSheet = openTerritoryManageSheet;
window.togglePinMemory = togglePinMemory;
window.focusMemoryLocation = focusMemoryLocation;
window.toggleMemoryPinsOnMap = toggleMemoryPinsOnMap;
window.setMemoryFilterAndRefresh = setMemoryFilterAndRefresh;
window.addCustomLandmarkHere = addCustomLandmarkHere;
window.removeCustomLandmark = removeCustomLandmark;
window.cycleSeaWeatherNow = cycleSeaWeatherNow;
window.setGpsPointerStyle = setGpsPointerStyle;
window.equipTitleById = equipTitleById;
window.toggleFullscreenMode = toggleFullscreenMode;
window.openSupplyPostModal = openSupplyPostModal;
window.spinSupplyPost = spinSupplyPost;
window.selectRadarTarget = selectRadarTarget;
window.selectRadarStop = selectRadarStop;
window.collectTreasureFromLocalRadar = collectTreasureFromLocalRadar;
window.launchEncounterMinigame = launchEncounterMinigame;
window.forceOpenSealedChest = forceOpenSealedChest;
window.lowerWantedProfile = lowerWantedProfile;