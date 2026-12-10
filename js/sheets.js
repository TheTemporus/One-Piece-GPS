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
  SEA_WEATHER_EVENTS,
  SHOP_ITEMS,
  STORAGE_KEY,
  UNIFIED_TITLES_AND_ACHIEVEMENTS,
  applyLoadedSave,
  exportSaveData,
  getActiveOpenRadius,
  getActivePointerStyle,
  getLocalDayKey,
  getRelicBonuses,
  getSevenDayCycleInfo,
  getTerritoryRadiusForLevel,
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
  map,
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
  generateChests,
  getTerritoryDisplayName,
  investInTerritoryTribute,
  launchEncounterMinigame,
  lowerWantedProfile,
  openSupplyPostModal,
  registerEncounterSheetHooks,
  renameTerritory,
  spinSupplyPost,
  startTreasureChain,
  togglePinMemory,
  upgradeTerritory,
  useInventoryItem
} from "./encounters.js";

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

registerEncounterSheetHooks({
  onRenderMissionsSheet: renderMissionsSheet,
  onRenderInventorySheet: renderInventorySheet,
  onRenderShopSheet: renderShopSheet
});
