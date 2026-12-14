let activeTimers = [];
let activeCleanups = [];
let minigameActive = false;
let activeRoundToken = 0;
let isAdvancingRound = false;

export function isMinigameActive() {
  return Boolean(minigameActive);
}

export function isRoundTransitionInProgress() {
  return Boolean(isAdvancingRound);
}

function trackTimer(id, kind = "interval") {
  activeTimers.push({ id, kind });
  return id;
}

function trackCleanup(fn) {
  activeCleanups.push(fn);
}

function cleanupCurrentRoundResources() {
  for (const t of activeTimers) {
    if (t.kind === "timeout") clearTimeout(t.id);
    else clearInterval(t.id);
  }
  activeTimers = [];

  for (const fn of activeCleanups) {
    try {
      fn();
    } catch (_) {}
  }
  activeCleanups = [];
}

export function clearActiveMinigame() {
  minigameActive = false;
  isAdvancingRound = false;
  activeRoundToken += 1;
  cleanupCurrentRoundResources();
}

function getRankTier(chest) {
  const rarityId = chest?.rarity?.id || "wood";
  if (rarityId === "cursed") return 3;
  if (rarityId === "gold") return 2;
  if (rarityId === "silver") return 1;
  return 0;
}

function getTotalRounds(chest) {
  const raw = Number(chest?.rounds ?? chest?.rarity?.rounds ?? 1);
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(4, Math.floor(raw));
}

function getDifficultyConfig(chest, roundNum = 1) {
  const isEnemy = chest?.rarity?.kind === "enemy" || Boolean(chest?.isAmbush);
  const isAmbush = Boolean(chest?.isAmbush);
  const tier = getRankTier(chest);
  const roundBoost = Math.max(0, roundNum - 1) * 0.65;
  const hardScale = (isEnemy ? 1 : 0) + (isAmbush ? 1 : 0) + tier + roundBoost;
  return {
    isEnemy,
    isAmbush,
    tier,
    roundNum,
    isHard: hardScale >= 2,
    pulseStep: 2.2 + hardScale * 0.45,
    blitzSeconds: Math.max(4, 7 - Math.floor(hardScale * 0.7)),
    lockSeconds: Math.max(4, 7 - Math.floor(hardScale * 0.7)),
    huntSeconds: Math.max(4, 7 - Math.floor(hardScale * 0.7)),
    huntTargetHits: Math.min(5, 2 + Math.floor((hardScale + 1) / 2)),
    cannonSpeed: 1.8 + hardScale * 0.35,
    reflexSeconds: Math.max(4, 7 - Math.floor(hardScale * 0.7)),
    reflexTargetHits: Math.min(7, 4 + Math.floor((hardScale + 1) / 2)),
    mineGoal: Math.min(5, 2 + Math.floor((hardScale + 1) / 2))
  };
}

function buildRoundHeader(baseHeader, roundNum, totalRounds) {
  if (totalRounds <= 1) return baseHeader;
  return `${baseHeader} · <strong>Ronda ${roundNum}/${totalRounds}</strong>`;
}

function bindCloseButton(onClose) {
  const closeBtn = document.getElementById("mgCloseBtn");
  if (!closeBtn) return;
  closeBtn.disabled = false;
  closeBtn.style.pointerEvents = "auto";
  closeBtn.onclick = ev => {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    onClose();
  };
}

const MINIGAMES = {
  pulse: {
    id: "pulse",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let pos = 0;
      let dir = 1;
      let resolved = false;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">⚡ Golpe de Haki</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">Pulsa cuando la barra esté en la franja dorada</div>
          <div class="pulse-track">
            <div class="pulse-zone"></div>
            <div class="pulse-needle" id="pulseNeedle"></div>
          </div>
          <button type="button" class="btn-gold" id="hitPulseBtn" style="width:100%;padding:12px;">¡GOLPEAR AHORA!</button>
        </div>
      `, false);

      bindCloseButton(cancel);
      const needle = document.getElementById("pulseNeedle");

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          pos += dir * cfg.pulseStep;
          if (pos >= 92) {
            pos = 92;
            dir = -1;
          }
          if (pos <= 0) {
            pos = 0;
            dir = 1;
          }
          if (needle) needle.style.left = `${pos}%`;
        }, 20),
        "interval"
      );

      const hitBtn = document.getElementById("hitPulseBtn");
      if (hitBtn) {
        hitBtn.onclick = () => {
          if (resolved) return;
          resolved = true;
          const center = pos + 4;
          const ok = center >= 37 && center <= 63;
          advanceOrFinish(ok, ok ? "Golpe certero" : "Fuera de tiempo");
        };
      }
    }
  },

  duel: {
    id: "duel",
    mount({ roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet, showToast }) {
      let resolved = false;
      const enemyMoves = ["attack", "guard", "counter"];
      const enemyPick = enemyMoves[Math.floor(Math.random() * enemyMoves.length)];
      const moveLabel = {
        attack: "Ataque",
        guard: "Guardia",
        counter: "Contraataque"
      };

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">⚔️ Duelo Pirata</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">Elige tu movimiento para superar al rival</div>
          <div class="card-sub">Ataque vence a Guardia · Guardia a Contraataque · Contraataque a Ataque (empate = ventaja de capitán)</div>
          <div class="duel-grid">
            <button type="button" class="duel-btn" data-move="attack"><span>🗡️</span><span>Ataque</span></button>
            <button type="button" class="duel-btn" data-move="guard"><span>🛡️</span><span>Guardia</span></button>
            <button type="button" class="duel-btn" data-move="counter"><span>⚡</span><span>Contra</span></button>
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);

      document.querySelectorAll(".duel-btn").forEach(btn => {
        btn.onclick = () => {
          if (resolved) return;
          resolved = true;
          const myMove = btn.dataset.move;
          const beats =
            (myMove === "attack" && enemyPick === "guard") ||
            (myMove === "guard" && enemyPick === "counter") ||
            (myMove === "counter" && enemyPick === "attack");
          const won = beats || (myMove === enemyPick && Math.random() < 0.55);
          showToast(`Rival usó ${moveLabel[enemyPick]} · ${won ? "¡Ganaste!" : "Te superó"}`);
          advanceOrFinish(won, won ? "Duelo ganado" : "Superado en el duelo");
        };
      });
    }
  },

  blitz: {
    id: "blitz",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let resolved = false;
      let timeLeft = cfg.blitzSeconds;
      let goodLeft = 0;
      const tiles = [];

      for (let i = 0; i < 9; i++) {
        const isGood = Math.random() < 0.52;
        if (isGood) goodLeft += 1;
        tiles.push({ idx: i, isGood });
      }
      if (goodLeft === 0) {
        tiles[0].isGood = true;
        goodLeft = 1;
      }

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">🏴‍☠️ Saqueo Relámpago</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">
            Toca los tesoros (💎) y evita las bombas (💣) · <span id="blitzTimer">${timeLeft}s</span>
          </div>
          <div class="loot-grid">
            ${tiles
              .map(
                t =>
                  `<button type="button" class="loot-tile" data-idx="${t.idx}" data-good="${t.isGood ? "1" : "0"}">${t.isGood ? "💎" : "💣"}</button>`
              )
              .join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const timerEl = document.getElementById("blitzTimer");

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          timeLeft -= 1;
          if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
          if (timeLeft <= 0) {
            resolved = true;
            advanceOrFinish(false, "Se acabó el tiempo de saqueo");
          }
        }, 1000),
        "interval"
      );

      document.querySelectorAll(".loot-tile").forEach(tile => {
        tile.onclick = () => {
          if (resolved || tile.classList.contains("picked")) return;
          tile.classList.add("picked");
          if (tile.dataset.good !== "1") {
            resolved = true;
            advanceOrFinish(false, "¡Pisaste una bomba!");
            return;
          }
          goodLeft -= 1;
          if (goodLeft <= 0) {
            resolved = true;
            advanceOrFinish(true, "Saqueo completado");
          }
        };
      });
    }
  },

  lockpick: {
    id: "lockpick",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      const symbols = [
        { id: "anchor", glyph: "⚓", name: "Ancla" },
        { id: "skull", glyph: "💀", name: "Calavera" },
        { id: "meat", glyph: "🍖", name: "Carne" }
      ];
      const seqLen = cfg.tier >= 2 || roundNum >= 2 ? 4 : 3;
      const seq = Array.from({ length: seqLen }, () => symbols[Math.floor(Math.random() * symbols.length)]);
      let stepIdx = 0;
      let timeLeft = cfg.lockSeconds;
      let resolved = false;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">🔐 Forzar Cerradura</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">
            Repite la secuencia · <span id="lockTimer">${timeLeft}s</span>
          </div>
          <div style="font-size:22px;letter-spacing:8px;margin:8px 0;">
            ${seq.map(s => s.glyph).join(" ")}
          </div>
          <div class="duel-grid">
            ${symbols
              .map(
                s =>
                  `<button type="button" class="duel-btn lock-btn" data-sym="${s.id}"><span>${s.glyph}</span><span>${s.name}</span></button>`
              )
              .join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const timerEl = document.getElementById("lockTimer");

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          timeLeft -= 1;
          if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
          if (timeLeft <= 0) {
            resolved = true;
            advanceOrFinish(false, "Cerradura bloqueada por tiempo");
          }
        }, 1000),
        "interval"
      );

      document.querySelectorAll(".lock-btn").forEach(btn => {
        btn.onclick = () => {
          if (resolved) return;
          const expected = seq[stepIdx]?.id;
          if (btn.dataset.sym !== expected) {
            resolved = true;
            advanceOrFinish(false, "Combinación incorrecta");
            return;
          }
          stepIdx += 1;
          if (stepIdx >= seq.length) {
            resolved = true;
            advanceOrFinish(true, "Cerradura abierta");
          }
        };
      });
    }
  },

  lookout_hunt: {
    id: "lookout_hunt",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let hits = 0;
      let timeLeft = cfg.huntSeconds;
      let activeCell = Math.floor(Math.random() * 9);
      let resolved = false;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">🎯 Caza de Vigías</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">
            Toca <span id="huntHits">0</span>/${cfg.huntTargetHits} objetivos (🎯) · <span id="huntTimer">${timeLeft}s</span>
          </div>
          <div class="loot-grid" id="huntGrid">
            ${Array.from({ length: 9 }, (_, i) =>
              `<button type="button" class="loot-tile hunt-tile" data-idx="${i}">${i === activeCell ? "🎯" : "🌊"}</button>`
            ).join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const hitsEl = document.getElementById("huntHits");
      const timerEl = document.getElementById("huntTimer");
      const tiles = [...document.querySelectorAll(".hunt-tile")];

      const paintBoard = () => {
        tiles.forEach((el, idx) => {
          el.textContent = idx === activeCell ? "🎯" : "🌊";
        });
      };

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          activeCell = (activeCell + 1 + Math.floor(Math.random() * 7)) % 9;
          paintBoard();
        }, cfg.isHard ? 580 : 740),
        "interval"
      );

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          timeLeft -= 1;
          if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
          if (timeLeft <= 0) {
            resolved = true;
            advanceOrFinish(false, "Se escaparon los vigías");
          }
        }, 1000),
        "interval"
      );

      tiles.forEach((el, idx) => {
        el.onclick = () => {
          if (resolved || idx !== activeCell) return;
          hits += 1;
          if (hitsEl) hitsEl.textContent = String(hits);
          if (hits >= cfg.huntTargetHits) {
            resolved = true;
            advanceOrFinish(true, "Objetivos abatidos");
            return;
          }
          activeCell = (activeCell + 2) % 9;
          paintBoard();
        };
      });
    }
  },

  barrel_shell: {
    id: "barrel_shell",
    mount({ roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet, showToast }) {
      let resolved = false;
      let winningIdx = Math.floor(Math.random() * 3);
      let swLeft = 3;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">🛢️ Trile de Barriles</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;" id="shellStatus">Mezclando barriles...</div>
          <div class="duel-grid">
            ${[0, 1, 2]
              .map(i => `<button type="button" class="duel-btn shell-btn" data-idx="${i}" disabled><span>🛢️</span><span>Barril ${i + 1}</span></button>`)
              .join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const statusEl = document.getElementById("shellStatus");
      const btns = [...document.querySelectorAll(".shell-btn")];

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          winningIdx = (winningIdx + 1 + Math.floor(Math.random() * 2)) % 3;
          swLeft -= 1;
          if (swLeft > 0) {
            if (statusEl) statusEl.textContent = `Mezclando... (${swLeft})`;
          } else {
            if (statusEl) statusEl.textContent = "¿En qué barril está el botín?";
            btns.forEach(b => {
              b.disabled = false;
            });
          }
        }, 420),
        "interval"
      );

      btns.forEach(btn => {
        btn.onclick = () => {
          if (resolved || btn.disabled) return;
          resolved = true;
          const pick = Number(btn.dataset.idx);
          const won = pick === winningIdx;
          showToast(won ? "¡Acertaste el barril!" : `Estaba en el Barril ${winningIdx + 1}`);
          advanceOrFinish(won, won ? "Barril acertado" : "Barril vacío");
        };
      });
    }
  },

  cannon_charge: {
    id: "cannon_charge",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let charge = 0;
      let holding = false;
      let resolved = false;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">💣 Carga del Cañón</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">Mantén pulsado y suelta entre 55% y 85% sin reventar</div>
          <div class="pulse-track">
            <div class="pulse-zone" style="left:55%;width:30%;"></div>
            <div class="pulse-needle" id="cannonBar" style="left:0%;"></div>
          </div>
          <div class="card-sub" id="cannonPct">Potencia: 0%</div>
          <button type="button" class="btn-gold" id="fireCannonBtn" style="width:100%;padding:12px;">MANTENER PARA CARGAR</button>
        </div>
      `, false);

      bindCloseButton(cancel);
      const btn = document.getElementById("fireCannonBtn");
      const bar = document.getElementById("cannonBar");
      const pctEl = document.getElementById("cannonPct");

      const releaseHold = e => {
        if (e) e.preventDefault();
        window.removeEventListener("pointerup", releaseHold);
        if (resolved || !holding) return;
        holding = false;
        resolved = true;
        const ok = charge >= 55 && charge <= 85;
        advanceOrFinish(ok, ok ? `Disparo al ${Math.round(charge)}%` : `Potencia fallida (${Math.round(charge)}%)`);
      };

      const startHold = e => {
        e.preventDefault();
        if (resolved) return;
        holding = true;
        if (btn) btn.textContent = "¡SUELTA EN LA ZONA!";
      };

      if (btn) btn.addEventListener("pointerdown", startHold);
      window.addEventListener("pointerup", releaseHold);
      trackCleanup(() => window.removeEventListener("pointerup", releaseHold));

      trackTimer(
        setInterval(() => {
          if (resolved || !holding) return;
          charge += cfg.cannonSpeed;
          if (charge >= 100) {
            charge = 100;
            holding = false;
            resolved = true;
            window.removeEventListener("pointerup", releaseHold);
            advanceOrFinish(false, "¡Cañón sobrecargado!");
            return;
          }
          if (bar) bar.style.left = `${Math.min(92, charge)}%`;
          if (pctEl) pctEl.textContent = `Potencia: ${Math.round(charge)}%`;
        }, 20),
        "interval"
      );
    }
  },

  reflex_burst: {
    id: "reflex_burst",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let hits = 0;
      let timeLeft = cfg.reflexSeconds;
      let litIdx = Math.floor(Math.random() * 3);
      let resolved = false;

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">⚡ Ráfaga de Reflejos</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">
            Pulsa el botón iluminado (🔥) <span id="reflexCount">0</span>/${cfg.reflexTargetHits} veces · <span id="reflexTimer">${timeLeft}s</span>
          </div>
          <div class="duel-grid">
            ${[0, 1, 2]
              .map(
                i =>
                  `<button type="button" class="duel-btn reflex-btn" data-idx="${i}"><span>${i === litIdx ? "🔥" : "⚪"}</span><span>Botón ${i + 1}</span></button>`
              )
              .join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const countEl = document.getElementById("reflexCount");
      const timerEl = document.getElementById("reflexTimer");
      const btns = [...document.querySelectorAll(".reflex-btn")];

      const renderLit = () => {
        btns.forEach((b, i) => {
          const span = b.querySelector("span");
          if (span) span.textContent = i === litIdx ? "🔥" : "⚪";
        });
      };

      trackTimer(
        setInterval(() => {
          if (resolved) return;
          timeLeft -= 1;
          if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
          if (timeLeft <= 0) {
            resolved = true;
            advanceOrFinish(false, "Se acabó el tiempo de reflejos");
          }
        }, 1000),
        "interval"
      );

      btns.forEach((b, i) => {
        b.onclick = () => {
          if (resolved) return;
          if (i !== litIdx) {
            resolved = true;
            advanceOrFinish(false, "Pulsaste el botón equivocado");
            return;
          }
          hits += 1;
          if (countEl) countEl.textContent = String(hits);
          if (hits >= cfg.reflexTargetHits) {
            resolved = true;
            advanceOrFinish(true, "Reflejos de capitán");
            return;
          }
          litIdx = (litIdx + 1 + Math.floor(Math.random() * 2)) % 3;
          renderLit();
        };
      });
    }
  },

  hidden_mines: {
    id: "hidden_mines",
    mount({ chest, roundNum, totalRounds, headerNote, cancel, advanceOrFinish, openSheet }) {
      const cfg = getDifficultyConfig(chest, roundNum);
      let safeFound = 0;
      let resolved = false;
      const trapSet = new Set();
      while (trapSet.size < 3) {
        trapSet.add(Math.floor(Math.random() * 9));
      }

      openSheet(`
        <div class="sheet-head">
          <h3 style="margin:0;">🧨 Campo de Minas</h3>
          <button type="button" class="close-btn" id="mgCloseBtn">✕</button>
        </div>
        <div class="card-sub">${buildRoundHeader(headerNote, roundNum, totalRounds)}</div>
        <div class="mg-box">
          <div style="font-size:13px;font-weight:700;">
            Abre <span id="mineFound">0</span>/${cfg.mineGoal} casillas limpias sin tocar una mina (3 trampas ocultas)
          </div>
          <div class="loot-grid">
            ${Array.from({ length: 9 }, (_, i) => `<button type="button" class="loot-tile mine-tile" data-idx="${i}">❓</button>`).join("")}
          </div>
        </div>
      `, false);

      bindCloseButton(cancel);
      const foundEl = document.getElementById("mineFound");
      const allTiles = [...document.querySelectorAll(".mine-tile")];

      const revealMines = () => {
        allTiles.forEach((t, i) => {
          if (trapSet.has(i) && !t.classList.contains("picked")) {
            t.textContent = "💣";
          }
        });
      };

      allTiles.forEach(tile => {
        tile.onclick = () => {
          if (resolved || tile.classList.contains("picked")) return;
          const idx = Number(tile.dataset.idx);
          tile.classList.add("picked");
          if (trapSet.has(idx)) {
            tile.textContent = "💥";
            revealMines();
            resolved = true;
            advanceOrFinish(false, "¡Detonaste una mina oculta!");
            return;
          }
          tile.textContent = "🪙";
          safeFound += 1;
          if (foundEl) foundEl.textContent = String(safeFound);
          if (safeFound >= cfg.mineGoal) {
            resolved = true;
            advanceOrFinish(true, "Campo cruzado sin rasguños");
          }
        };
      });
    }
  }
};

const ENEMY_MINIGAME_POOL = ["duel", "pulse", "cannon_charge", "reflex_burst", "lookout_hunt"];
const CHEST_MINIGAME_BY_RANK = {
  wood: ["blitz", "barrel_shell", "lockpick"],
  silver: ["lockpick", "blitz", "hidden_mines", "barrel_shell"],
  gold: ["hidden_mines", "lockpick", "pulse", "blitz"],
  cursed: ["hidden_mines", "cannon_charge", "reflex_burst", "lockpick"]
};

export function startRandomMinigame(chest, { openSheet, closeSheet, finalizeEncounter, showToast }) {
  clearActiveMinigame();
  minigameActive = true;
  activeRoundToken += 1;
  const sessionToken = activeRoundToken;

  const isEnemy = chest?.rarity?.kind === "enemy" || Boolean(chest?.isAmbush);
  const pool = isEnemy
    ? ENEMY_MINIGAME_POOL
    : (CHEST_MINIGAME_BY_RANK[chest?.rarity?.id] || CHEST_MINIGAME_BY_RANK.wood);

  const totalRounds = getTotalRounds(chest);
  const rankLabel = chest?.rarity?.name || "Encuentro";
  const rankEmoji = chest?.rarity?.emoji || "📦";
  const chestTitle = chest?.title || "Encuentro";
  const headerNote = chest?.isAmbush
    ? `⚠️ <strong>¡EMBOSCADA!</strong> · ${chestTitle} (${rankLabel})`
    : (isEnemy
        ? `Enfrentamiento contra <strong>${chestTitle}</strong> (${rankEmoji} · ${rankLabel})`
        : `Abriendo <strong>${chestTitle}</strong> · ${rankLabel}`);

  const cancel = () => {
    if (!minigameActive || sessionToken !== activeRoundToken) return;
    clearActiveMinigame();
    finalizeEncounter(chest, false, "Huiste desde el botón ✕");
  };

  const finish = (won, reasonText = "") => {
    if (!minigameActive || sessionToken !== activeRoundToken) return;
    clearActiveMinigame();
    finalizeEncounter(chest, won, reasonText);
  };

  const runRound = (roundNum, lastKey = null) => {
    if (!minigameActive || sessionToken !== activeRoundToken) return;
    cleanupCurrentRoundResources();

    const candidates = pool.length > 1 && lastKey ? pool.filter(k => k !== lastKey) : pool;
    const pickedKey = candidates[Math.floor(Math.random() * candidates.length)];
    const game = MINIGAMES[pickedKey] || MINIGAMES.pulse;

    let roundConsumed = false;
    const advanceOrFinish = (won, reasonText = "") => {
      if (roundConsumed || !minigameActive || sessionToken !== activeRoundToken) return;
      roundConsumed = true;
      cleanupCurrentRoundResources();

      if (!won) {
        finish(false, reasonText);
        return;
      }

      if (roundNum < totalRounds) {
        isAdvancingRound = true;
        showToast(`✅ Ronda ${roundNum}/${totalRounds} superada · ¡Siguiente ronda!`);
        const nextRoundNum = roundNum + 1;
        // Timer fuera de trackTimer para que cleanupCurrentRoundResources() no lo mate al cambiar de ronda
        setTimeout(() => {
          if (!minigameActive || sessionToken !== activeRoundToken) return;
          isAdvancingRound = false;
          runRound(nextRoundNum, pickedKey);
        }, 260);
        return;
      }

      isAdvancingRound = false;
      finish(true, totalRounds > 1 ? `Superado (${totalRounds} rondas)` : reasonText);
    };

    game.mount({
      chest,
      roundNum,
      totalRounds,
      headerNote,
      cancel,
      advanceOrFinish,
      openSheet,
      closeSheet,
      showToast
    });
  };

  runRound(1, null);
}