let activeMinigameTimer = null;
let activeMinigameCleanup = null;

export function clearActiveMinigame() {
  if (activeMinigameTimer) {
    clearInterval(activeMinigameTimer);
    clearTimeout(activeMinigameTimer);
    activeMinigameTimer = null;
  }
  if (typeof activeMinigameCleanup === "function") {
    activeMinigameCleanup();
    activeMinigameCleanup = null;
  }
}

export function startRandomMinigame(chest, { openSheet, closeSheet, finalizeEncounter, showToast }) {
  clearActiveMinigame();
  const games = ["pulse", "duel", "blitz"];
  const picked = games[Math.floor(Math.random() * games.length)];
  const isEnemy = chest.rarity.kind === "enemy";
  const headerNote = isEnemy
    ? `Enfrentamiento contra <strong>${chest.title}</strong> (${chest.rarity.emoji})`
    : `Abriendo <strong>${chest.title}</strong> · ${chest.rarity.name}`;

  const cancel = () => {
    clearActiveMinigame();
    closeSheet();
    showToast("Encuentro aplazado (sigue en el mapa)");
  };

  if (picked === "pulse") {
    let pos = 0;
    let dir = 1;
    let resolved = false;

    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">⚡ Golpe de Haki</h3>
        <button class="close-btn" id="mgCloseBtn">✕</button>
      </div>
      <div class="card-sub">${headerNote}</div>
      <div class="mg-box">
        <div style="font-size:13px;font-weight:700;">Pulsa cuando la barra esté en la franja dorada</div>
        <div class="pulse-track">
          <div class="pulse-zone"></div>
          <div class="pulse-needle" id="pulseNeedle"></div>
        </div>
        <button class="btn-gold" id="hitPulseBtn" style="width:100%;padding:12px;">¡GOLPEAR AHORA!</button>
      </div>
    `);
    document.getElementById("mgCloseBtn").onclick = cancel;

    const needle = document.getElementById("pulseNeedle");
    activeMinigameTimer = setInterval(() => {
      if (resolved) return;
      pos += dir * 2.8;
      if (pos >= 92) { pos = 92; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      if (needle) needle.style.left = `${pos}%`;
    }, 20);

    document.getElementById("hitPulseBtn").onclick = () => {
      if (resolved) return;
      resolved = true;
      const center = pos + 4;
      finalizeEncounter(chest, center >= 37 && center <= 63);
    };
  } else if (picked === "duel") {
    let resolved = false;
    const enemyMoves = ["attack", "guard", "counter"];
    const enemyPick = enemyMoves[Math.floor(Math.random() * enemyMoves.length)];
    const moveLabel = { attack: "Ataque", guard: "Guardia", counter: "Contraataque" };

    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">⚔️ Duelo Pirata</h3>
        <button class="close-btn" id="mgCloseBtn">✕</button>
      </div>
      <div class="card-sub">${headerNote}</div>
      <div class="mg-box">
        <div style="font-size:13px;font-weight:700;">Elige tu movimiento para superar al rival</div>
        <div class="card-sub">Ataque vence a Guardia · Guardia a Contraataque · Contraataque a Ataque</div>
        <div class="duel-grid">
          <button class="duel-btn" data-move="attack"><span>🗡️</span><span>Ataque</span></button>
          <button class="duel-btn" data-move="guard"><span>🛡️</span><span>Guardia</span></button>
          <button class="duel-btn" data-move="counter"><span>⚡</span><span>Contra</span></button>
        </div>
      </div>
    `);
    document.getElementById("mgCloseBtn").onclick = cancel;

    document.querySelectorAll(".duel-btn").forEach(b => {
      b.onclick = () => {
        if (resolved) return;
        resolved = true;
        const myMove = b.dataset.move;
        const beats =
          (myMove === "attack" && enemyPick === "guard") ||
          (myMove === "guard" && enemyPick === "counter") ||
          (myMove === "counter" && enemyPick === "attack");
        const won = beats || (myMove === enemyPick && Math.random() < 0.55);
        showToast(`Rival usó ${moveLabel[enemyPick]} · ${won ? "¡Ganaste!" : "Te superó"}`);
        finalizeEncounter(chest, won);
      };
    });
  } else {
    let resolved = false;
    let timeLeft = 5;
    let goodLeft = 0;
    const tiles = [];
    for (let i = 0; i < 9; i++) {
      const isGood = Math.random() < 0.52;
      if (isGood) goodLeft += 1;
      tiles.push({ idx: i, isGood });
    }
    if (goodLeft === 0) { tiles[0].isGood = true; goodLeft = 1; }

    openSheet(`
      <div class="sheet-head">
        <h3 style="margin:0;">🏴‍☠️ Saqueo Relámpago</h3>
        <button class="close-btn" id="mgCloseBtn">✕</button>
      </div>
      <div class="card-sub">${headerNote}</div>
      <div class="mg-box">
        <div style="font-size:13px;font-weight:700;">
          Toca los tesoros (💎) y evita las bombas (💣) · <span id="blitzTimer">${timeLeft}s</span>
        </div>
        <div class="loot-grid">
          ${tiles.map(t =>
            `<button class="loot-tile" data-idx="${t.idx}" data-good="${t.isGood ? "1" : "0"}">${t.isGood ? "💎" : "💣"}</button>`
          ).join("")}
        </div>
      </div>
    `);
    document.getElementById("mgCloseBtn").onclick = cancel;

    const timerEl = document.getElementById("blitzTimer");
    const intervalId = setInterval(() => {
      if (resolved) return;
      timeLeft -= 1;
      if (timerEl) timerEl.textContent = `${Math.max(0, timeLeft)}s`;
      if (timeLeft <= 0) {
        clearInterval(intervalId);
        resolved = true;
        finalizeEncounter(chest, false);
      }
    }, 1000);
    activeMinigameCleanup = () => clearInterval(intervalId);

    document.querySelectorAll(".loot-tile").forEach(tile => {
      tile.onclick = () => {
        if (resolved || tile.classList.contains("picked")) return;
        tile.classList.add("picked");
        if (tile.dataset.good !== "1") {
          resolved = true;
          finalizeEncounter(chest, false);
          return;
        }
        goodLeft -= 1;
        if (goodLeft <= 0) {
          resolved = true;
          finalizeEncounter(chest, true);
        }
      };
    });
  }
}
