export const STORAGE_KEY = "grand_line_go_save_v14";
export const POI_CACHE_KEY = "grand_line_go_poi_cache_v1";
export const BASE_RADIUS_METERS = 35;
export const AUTO_SPAWN_INTERVAL_MS = 5 * 60 * 1000;
export const AUTO_RESPAWN_DISTANCE_M = 500;
export const GPS_STARTUP_GRACE_MS = 20 * 1000;
export const MAX_ACTIVE_NODES = 48;
export const MAX_ACTIVE_POSTS = 7;
export const MAX_MEMORY_BASE = 250;
export const MAX_TERRITORIES = 500;
export const POI_MATCH_METERS = 180;
export const SUPPLY_COOLDOWN_MS = 15 * 60 * 1000;
export const SUPPLY_POST_LIFETIME_MS = 15 * 60 * 1000;
export const WEATHER_ROTATION_MS = 15 * 60 * 1000;
export const DICE_COOLDOWN_MS = 5 * 60 * 1000;
export const AMBUSH_COOLDOWN_MS = 3 * 60 * 1000;
export const MAGNET_DURATION_MS = 5 * 60 * 1000;
export const BUSTER_CALL_MIN_INTERVAL_MS = 10 * 60 * 1000;
export const BUSTER_CALL_MAX_INTERVAL_MS = 15 * 60 * 1000;
export const BUSTER_CALL_DURATION_MS = 3 * 60 * 1000;
export const TAVERN_ALLY_MIN_DURATION_MS = 2 * 60 * 60 * 1000;
export const TAVERN_ALLY_MAX_DURATION_MS = 3 * 60 * 60 * 1000;
export const MAX_ACTIVE_TAVERN_ALLIES = 2;
export const MAX_DAILY_ROUTE_POINTS = 350;

export const TERRITORY_BASE_RADIUS_M = 5;
export const TERRITORY_RADIUS_PER_LEVEL_M = 5;
export const TERRITORY_BASE_CONQUEST_COST = 240;
export const TERRITORY_CONQUEST_STEP_FACTOR = 0.4;

export const LOGPOSE_MODES = {
  auto: "Más cercano",
  valuable: "Más valioso",
  enemy: "Enemigos",
  hunt: "Caza / Cadena"
};

export const MAP_NODE_FILTERS = {
  all: "Todos",
  chests: "Solo Cofres",
  enemies: "Solo Enemigos",
  chains: "Solo Cadenas"
};

export const CHEST_RARITIES = {
  wood: { id: "wood", name: "Cofre de Madera", emoji: "📦", color: "#d97706", baseBerries: 45, mult: 1.0, penalty: 25, kind: "chest", rounds: 1 },
  silver: { id: "silver", name: "Cofre de Plata", emoji: "🥈", color: "#94a3b8", baseBerries: 70, mult: 1.45, penalty: 40, kind: "chest", rounds: 1 },
  gold: { id: "gold", name: "Cofre de Oro", emoji: "👑", color: "#fbbf24", baseBerries: 95, mult: 2.5, penalty: 75, kind: "chest", rounds: 2 },
  cursed: { id: "cursed", name: "Cofre Maldito", emoji: "💀", color: "#a855f7", baseBerries: 110, mult: 3.3, penalty: 105, kind: "chest", rounds: 3 }
};

export const SEA_WEATHER_EVENTS = [
  {
    id: "calm",
    name: "Brisa favorable",
    emoji: "🌬️",
    desc: "Alcance base +10 m y rumbo estable en la zona.",
    bonusRadius: 10,
    berryMult: 1.0,
    fruitDropMult: 1.0,
    penaltyMult: 1.0,
    wobbleAmp: 0,
    circleColor: "#38bdf8",
    lineColor: "#38bdf8"
  },
  {
    id: "storm",
    name: "Tormenta del Grand Line",
    emoji: "⚡",
    desc: "La aguja oscila y los combates aprietan, pero +20% Berries.",
    bonusRadius: 0,
    berryMult: 1.2,
    fruitDropMult: 1.1,
    penaltyMult: 1.15,
    wobbleAmp: 14,
    circleColor: "#60a5fa",
    lineColor: "#f87171"
  },
  {
    id: "gold_rush",
    name: "Marea Dorada",
    emoji: "✨",
    desc: "+5 m de alcance, +15% Berries y más probabilidad de Frutas.",
    bonusRadius: 5,
    berryMult: 1.15,
    fruitDropMult: 1.28,
    penaltyMult: 1.0,
    wobbleAmp: 0,
    circleColor: "#fbbf24",
    lineColor: "#fbbf24"
  },
  {
    id: "tail_wind",
    name: "Knock Up Stream",
    emoji: "🌪️",
    desc: "Corriente ascendente: +18 m de alcance y +10% Berries.",
    bonusRadius: 18,
    berryMult: 1.1,
    fruitDropMult: 1.05,
    penaltyMult: 0.95,
    wobbleAmp: 4,
    circleColor: "#34d399",
    lineColor: "#34d399"
  },
  {
    id: "florian_fog",
    name: "Niebla de Florian",
    emoji: "🌫️",
    desc: "Bruma densa (-6 m alcance), pero +40% de hallar Frutas del Diablo.",
    bonusRadius: -6,
    berryMult: 1.05,
    fruitDropMult: 1.4,
    penaltyMult: 1.05,
    wobbleAmp: 10,
    circleColor: "#cbd5e1",
    lineColor: "#e2e8f0"
  },
  {
    id: "volcanic_sea",
    name: "Mar de Punk Hazard",
    emoji: "🌋",
    desc: "Aguas ardientes: +28% Berries y +15% probabilidad de Frutas, pero +20% riesgo al caer.",
    bonusRadius: 2,
    berryMult: 1.28,
    fruitDropMult: 1.15,
    penaltyMult: 1.2,
    wobbleAmp: 6,
    circleColor: "#fb7185",
    lineColor: "#fb7185"
  },
  {
    id: "calm_belt",
    name: "Calm Belt",
    emoji: "⚓",
    desc: "Calma absoluta sin oscilaciones en el Log Pose ni en el pulso.",
    bonusRadius: 6,
    berryMult: 1.05,
    fruitDropMult: 1.0,
    penaltyMult: 0.85,
    wobbleAmp: 0,
    circleColor: "#2dd4bf",
    lineColor: "#2dd4bf"
  }
];

export const WANTED_TIERS = [
  { level: 0, minScore: 0, title: "Novato del East Blue", bounty: 15000000, lootMult: 1.0, diffBonus: 0, penaltyMult: 1.0, emoji: "🌊" },
  { level: 1, minScore: 3, title: "Corsario de la Ruta", bounty: 45000000, lootMult: 1.1, diffBonus: 1, penaltyMult: 1.15, emoji: "🏴‍☠️" },
  { level: 2, minScore: 7, title: "Amenaza de la Marina", bounty: 120000000, lootMult: 1.2, diffBonus: 2, penaltyMult: 1.32, emoji: "⚔️" },
  { level: 3, minScore: 12, title: "Supernova del Grand Line", bounty: 320000000, lootMult: 1.32, diffBonus: 3, penaltyMult: 1.52, emoji: "🔥" },
  { level: 4, minScore: 20, title: "Emperador en Solitario", bounty: 850000000, lootMult: 1.45, diffBonus: 4, penaltyMult: 1.75, emoji: "👑" }
];

export const CREW_DEX_POOL = [
  { id: "luffy_spark", name: "Espíritu del Sombrero de Paja", role: "Capitán", rarity: "Raro", emoji: "👒", perkText: "+4% Berries en cofres" },
  { id: "zoro_blade", name: "Espadachín de Tres Sables", role: "Combate", rarity: "Épico", emoji: "🗡️", perkText: "+8% Berries en enemigos" },
  { id: "nami_log", name: "Navegante de Tormentas", role: "Log Pose", rarity: "Raro", emoji: "🍊", perkText: "+4 m de radio base" },
  { id: "sanji_sake", name: "Cocinero del All Blue", role: "Suministros", rarity: "Raro", emoji: "🍳", perkText: "+12 Berries en faros ⚓" },
  { id: "chopper_herb", name: "Médico de la Tripulación", role: "Defensa", rarity: "Común", emoji: "🩺", perkText: "-10% penalización al caer" },
  { id: "robin_poneglyph", name: "Arqueóloga de Poneglyphs", role: "Cadenas", rarity: "Épico", emoji: "📜", perkText: "+20 Berries en pasos de cadena" },
  { id: "franky_ship", name: "Carpintero del Thousand Sunny", role: "Territorios", rarity: "Raro", emoji: "🔧", perkText: "+6 Berries por territorio en tributo" },
  { id: "brook_soul", name: "Músico del Sake de Binks", role: "Racha", rarity: "Épico", emoji: "🎻", perkText: "+2% botín por racha actual" },
  { id: "jinbe_sea", name: "Timonel del Gran Mar", role: "Clima", rarity: "Legendario", emoji: "🦈", perkText: "+5% botín bajo cualquier clima" },
  { id: "sunny_figure", name: "Mascarón del León Dorado", role: "Emblema", rarity: "Legendario", emoji: "🦁", perkText: "+6% botín global adicional" }
];

export const TAVERN_ALLY_POOL = [
  {
    id: "ally_bepo",
    name: "Bepo de la Taberna",
    role: "Vigía ágil",
    emoji: "🐻‍❄️",
    hireCost: 140,
    berryMult: 1.12,
    radiusBonus: 8,
    penaltyReducePct: 12,
    cooldownReducePct: 0,
    hpBonus: 20,
    atkBonus: 6,
    desc: "+12% Berries, +8 m alcance y -12% penalización (2–3 h)."
  },
  {
    id: "ally_bartolomeo",
    name: "Bartolomeo el Fan",
    role: "Escudo de barrera",
    emoji: "🟢",
    hireCost: 185,
    berryMult: 1.08,
    radiusBonus: 4,
    penaltyReducePct: 25,
    cooldownReducePct: 5,
    hpBonus: 35,
    atkBonus: 10,
    desc: "-25% penalización, +35 PV en combate RPG y +8% Berries (2–3 h)."
  },
  {
    id: "ally_caribou",
    name: "Caribou del Pantano",
    role: "Saqueador de rutas",
    emoji: "🐊",
    hireCost: 165,
    berryMult: 1.22,
    radiusBonus: 0,
    penaltyReducePct: 0,
    cooldownReducePct: 10,
    hpBonus: 15,
    atkBonus: 12,
    desc: "+22% Berries y -10% enfriamiento en paradas (2–3 h)."
  },
  {
    id: "ally_ace_flame",
    name: "Portgas de Taberna",
    role: "Asalto ardiente",
    emoji: "🔥",
    hireCost: 230,
    berryMult: 1.25,
    radiusBonus: 10,
    penaltyReducePct: 10,
    cooldownReducePct: 10,
    hpBonus: 25,
    atkBonus: 18,
    desc: "+25% Berries, +10 m alcance y +18 ATQ en combate RPG (2–3 h)."
  },
  {
    id: "ally_crocus",
    name: "Crocus del Faro",
    role: "Veterano del Cabo",
    emoji: "🌺",
    hireCost: 150,
    berryMult: 1.10,
    radiusBonus: 12,
    penaltyReducePct: 18,
    cooldownReducePct: 15,
    hpBonus: 30,
    atkBonus: 5,
    desc: "+12 m alcance, -18% penalización y -15% enfriamiento (2–3 h)."
  }
];

export const ADMIRAL_TEMPLATES = [
  {
    id: "adm_akainu",
    name: "Almirante Sakazuki",
    title: "Justicia Absoluta de Magma",
    emoji: "🌋",
    mult: 5.8,
    penalty: 210,
    hp: 150,
    atk: 28,
    rounds: 3,
    isAdmiral: true
  },
  {
    id: "adm_kizaru",
    name: "Almirante Borsalino",
    title: "Destello de Luz del Buster Call",
    emoji: "✨",
    mult: 5.5,
    penalty: 195,
    hp: 135,
    atk: 25,
    rounds: 3,
    isAdmiral: true
  },
  {
    id: "adm_aokiji",
    name: "Almirante Kuzan",
    title: "Frente Helado de la Marina",
    emoji: "❄️",
    mult: 5.4,
    penalty: 185,
    hp: 140,
    atk: 23,
    rounds: 3,
    isAdmiral: true
  },
  {
    id: "adm_fujitora",
    name: "Almirante Issho",
    title: "Gravedad del Nuevo Mundo",
    emoji: "☄️",
    mult: 5.7,
    penalty: 200,
    hp: 145,
    atk: 26,
    rounds: 3,
    isAdmiral: true
  },
  {
    id: "adm_ryokugyu",
    name: "Almirante Aramaki",
    title: "Bosque de Hierro Marino",
    emoji: "🌿",
    mult: 5.3,
    penalty: 180,
    hp: 138,
    atk: 22,
    rounds: 3,
    isAdmiral: true
  }
];

export const ENDGAME_GOALS = [
  {
    id: "eg_emperador",
    title: "Coronación de Emperador",
    desc: "Alcanza 20 puntos de Wanted (Emperador en Solitario)",
    metric: "wantedScore",
    target: 20,
    rewardBerries: 260
  },
  {
    id: "eg_compendio",
    title: "Tripulación Completa del Nuevo Mundo",
    desc: "Captura los 10 emblemas del Compendio",
    metric: "crewCount",
    target: CREW_DEX_POOL.length,
    rewardBerries: 320
  },
  {
    id: "eg_imperio",
    title: "Señor de las Caletas y Bastiones",
    desc: "Conquista 8 territorios en tu travesía",
    metric: "territoriesCount",
    target: 8,
    rewardBerries: 280
  },
  {
    id: "eg_cadenas",
    title: "Cazatesoros de Laugh Tale",
    desc: "Completa 5 búsquedas del tesoro en cadena",
    metric: "chainsCompleted",
    target: 5,
    rewardBerries: 350
  },
  {
    id: "eg_fortuna",
    title: "Tesoro del Rey Pirata",
    desc: "Acumula 5.000 Berries en tu caja",
    metric: "berries",
    target: 5000,
    rewardBerries: 420
  }
];

export const ITEM_CATALOG = {
  shield: {
    id: "shield",
    name: "Escudo de Tripulación",
    emoji: "🛡️",
    desc: "Anula derrotas en minijuegos o trampas.",
    usable: false
  },
  magnet: {
    id: "magnet",
    name: "Imán de Tesoros",
    emoji: "🧲",
    desc: "Aumenta +35 m el radio de alcance durante 5 minutos.",
    usable: true
  },
  rum: {
    id: "rum",
    name: "Barril de Sake de Binks",
    emoji: "🍶",
    desc: "Duplica (x2) los Berries de los próximos 2 encuentros.",
    usable: true
  },
  local_radar: {
    id: "local_radar",
    name: "Radar Local de Caleta",
    emoji: "📡",
    desc: "Bufo caro (1 uso): mantén pulsado un punto del mapa (radio de 95 m) y recoge tesoros dentro de ese radio.",
    usable: true
  },
  frenzy_lure: {
    id: "frenzy_lure",
    name: "Cebo de Marea Salvaje",
    emoji: "🍖",
    desc: "Bufo caro: invoca +12 encuentros extra y sube +15% el botín en los próximos 2 combates/cofres.",
    usable: true
  }
};

export const SHOP_ITEMS = [
  {
    id: "buy_shield",
    name: "Escudo de Tripulación",
    emoji: "🛡️",
    category: "consumable",
    price: 280,
    desc: "Te salva de perder Berries, racha o romper el cofre si fallas un minijuego.",
    type: "item",
    itemId: "shield"
  },
  {
    id: "buy_magnet",
    name: "Imán de Tesoros",
    emoji: "🧲",
    category: "consumable",
    price: 340,
    desc: "+35 m de alcance para cofres y enemigos durante 5 minutos.",
    type: "item",
    itemId: "magnet"
  },
  {
    id: "buy_rum",
    name: "Barril de Sake de Binks",
    emoji: "🍶",
    category: "consumable",
    price: 480,
    desc: "x2 Berries en los siguientes 2 encuentros ganados.",
    type: "item",
    itemId: "rum"
  },
  {
    id: "buy_local_radar",
    name: "Radar Local de Caleta (1 uso)",
    emoji: "📡",
    category: "consumable",
    price: 1150,
    desc: "Bufo caro de 1 uso: mantén pulsado un punto del mapa (95 m) y recoge tesoros cercanos.",
    type: "item",
    itemId: "local_radar"
  },
  {
    id: "buy_frenzy_lure",
    name: "Cebo de Marea Salvaje (Bufo)",
    emoji: "🍖",
    category: "consumable",
    price: 1300,
    desc: "Bufo caro: +12 encuentros y +15% Berries en 2 victorias.",
    type: "item",
    itemId: "frenzy_lure"
  },
  {
    id: "spawn_gold",
    name: "Llamada de Cofre de Oro",
    emoji: "👑",
    category: "route",
    price: 580,
    desc: "Hace aparecer un Cofre de Oro cerca de tu posición.",
    type: "gold_chest"
  },
  {
    id: "reset_post_cd",
    name: "Soborno en Faro Cercano",
    emoji: "⚓",
    category: "route",
    price: 220,
    desc: "Reinicia el ciclo de 15 min de la parada más cercana.",
    type: "reset_post"
  }
];

export const ENEMY_TEMPLATES = [
  { name: "Buggy el Payaso", emoji: "🤡", mult: 2.6, penalty: 90, hp: 65, atk: 12 },
  { name: "Patrulla de la Marina", emoji: "⚓", mult: 3.1, penalty: 105, hp: 75, atk: 14 },
  { name: "Banda de Arlong", emoji: "🦈", mult: 3.7, penalty: 130, hp: 90, atk: 17 },
  { name: "Cazarrecompensas Baroque", emoji: "🕶️", mult: 4.1, penalty: 145, hp: 95, atk: 18 },
  { name: "Piratas de Krieg", emoji: "🛡️", mult: 3.3, penalty: 115, hp: 80, atk: 15 },
  { name: "Banda de Bellamy", emoji: "💫", mult: 3.6, penalty: 122, hp: 85, atk: 16 },
  { name: "Familia Franky", emoji: "🔧", mult: 3.9, penalty: 135, hp: 92, atk: 17 },
  { name: "Piratas de Thriller Bark", emoji: "👻", mult: 4.4, penalty: 155, hp: 105, atk: 20 },
  { name: "Piratas de Kid", emoji: "🧲", mult: 4.6, penalty: 162, hp: 112, atk: 21 },
  { name: "Piratas de Heart", emoji: "🩺", mult: 4.3, penalty: 150, hp: 100, atk: 19 },
  { name: "Piratas de Kuja", emoji: "🐍", mult: 4.5, penalty: 158, hp: 108, atk: 20 },
  { name: "Banda de Kurohige", emoji: "🌑", mult: 5.1, penalty: 180, hp: 125, atk: 24 }
];

export const RELIC_CATALOG = [
  { id: "rel_poneglyph_roto", name: "Poneglyph de Piedra Salina", rarity: "Legendaria", emoji: "🗿", sourceLabel: "Oro / Maldito", perkText: "+2.0% botín por reliquia (hasta +24%)", lootPct: 2.0 },
  { id: "rel_log_eterno", name: "Log Pose de Cristal de Skypiea", rarity: "Épica", emoji: "🧭", sourceLabel: "Oro / Maldito", perkText: "+1.5% botín y +1 m de radio base", lootPct: 1.5, radiusBonus: 1 },
  { id: "rel_brujula_marea", name: "Brújula del Viento de Wano", rarity: "Épica", emoji: "🎐", sourceLabel: "Oro / Maldito", perkText: "+1.5% botín en clima de Tormenta o Marea", lootPct: 1.5, weatherIds: ["storm", "gold_rush"] },
  { id: "rel_sable_oxidado", name: "Hoja de Kurogane Ancestral", rarity: "Legendaria", emoji: "⚔️", sourceLabel: "Oro / Maldito", perkText: "+2.5% botín contra enemigos", lootPct: 2.5, enemyOnlyPct: 2.5 },
  { id: "rel_moneda_dorada", name: "Doblón del Rey de las Caletas", rarity: "Rara", emoji: "🪙", sourceLabel: "Oro / Maldito", perkText: "+1.2% botín y -1.0% penalización al caer", lootPct: 1.2, penPct: 1.0 },
  { id: "rel_linterna_faro", name: "Linterna del Faro Olvidado", rarity: "Rara", emoji: "🏮", sourceLabel: "Oro / Maldito", perkText: "+1.2% botín y +10 Berries en faros ⚓", lootPct: 1.2, postBonus: 10 },
  { id: "rel_mapa_quemado", name: "Carta Náutica de Tinta Negra", rarity: "Épica", emoji: "📜", sourceLabel: "Oro / Maldito", perkText: "+1.8% botín y +15 Berries en cadenas", lootPct: 1.8, chainBonus: 15 },
  { id: "rel_anillo_coral", name: "Sello de Coral del Abismo", rarity: "Mítica", emoji: "🪸", sourceLabel: "Oro / Maldito", perkText: "+3.0% botín global y -1.5% penalización", lootPct: 3.0, penPct: 1.5 },
  { id: "rel_reloj_arena", name: "Clepsidra de la Marea Lenta", rarity: "Épica", emoji: "⏳", sourceLabel: "Oro / Maldito", perkText: "+1.5% botín y -2s freno del dado", lootPct: 1.5, diceSecReduction: 2 },
  { id: "rel_caracola_eco", name: "Caracola del Eco Pirata", rarity: "Rara", emoji: "🐚", sourceLabel: "Oro / Maldito", perkText: "+1.2% botín en primera visita de zona", lootPct: 1.2 }
];

export const RELIC_POOL = RELIC_CATALOG.map(r => r.name);

export const GPS_POINTER_STYLES = [
  { id: "compass_gold", name: "Rosa Dorada del Capitán", emoji: "🧭", color: "#fbbf24", glow: "0 0 14px rgba(251,191,36,0.75)", ringColor: "#fde68a", shape: "circle", rarity: "Inicial", starter: true, dropChance: 0, desc: "El puntero de toda la vida antes de hacerte de oro." },
  { id: "cyan_radar", name: "Estela del Grand Line", emoji: "🌊", color: "#38bdf8", glow: "0 0 16px rgba(56,189,248,0.85)", ringColor: "#7dd3fc", shape: "pulse", rarity: "Común", starter: false, dropChance: 0.24, desc: "Olas azul celeste con pulso de marea viva." },
  { id: "emerald_isle", name: "Brisa de Caleta", emoji: "🌿", color: "#34d399", glow: "0 0 15px rgba(52,211,153,0.8)", ringColor: "#6ee7b7", shape: "circle", rarity: "Común", starter: false, dropChance: 0.24, desc: "Verde fresco de isla oculta y cala tranquila." },
  { id: "ember_spark", name: "Brasa de Fogón", emoji: "🕯️", color: "#fb923c", glow: "0 0 15px rgba(251,146,60,0.8)", ringColor: "#fdba74", shape: "diamond", rarity: "Común", starter: false, dropChance: 0.22, desc: "Llama cálida en rombo para no perder el calor de la ruta." },
  { id: "crimson_fury", name: "Furia Escarlata", emoji: "🔥", color: "#fb7185", glow: "0 0 18px rgba(251,113,133,0.9)", ringColor: "#fda4af", shape: "star", rarity: "Rara", starter: false, dropChance: 0.18, desc: "Estrella encendida para cazar patrullas y retos." },
  { id: "amethyst_myth", name: "Eco del Nuevo Mundo", emoji: "✨", color: "#c084fc", glow: "0 0 18px rgba(192,132,252,0.9)", ringColor: "#e9d5ff", shape: "halo", rarity: "Rara", starter: false, dropChance: 0.18, desc: "Destello violeta con aro místico." },
  { id: "pirate_skull", name: "Calavera del Corsario", emoji: "🏴‍☠️", color: "#f8fafc", glow: "0 0 18px rgba(248,250,252,0.85)", ringColor: "#fbbf24", shape: "diamond", rarity: "Épica", starter: false, dropChance: 0.15, desc: "Bandera pirata en rombo con borde dorado." },
  { id: "thunder_bolt", name: "Rayo de Skypiea", emoji: "⚡", color: "#facc15", glow: "0 0 20px rgba(250,204,21,0.95)", ringColor: "#38bdf8", shape: "star", rarity: "Épica", starter: false, dropChance: 0.15, desc: "Chispa eléctrica de alta tensión." },
  { id: "sakura_blade", name: "Pétalo de Wano", emoji: "🌸", color: "#f472b6", glow: "0 0 18px rgba(244,114,182,0.88)", ringColor: "#fbcfe8", shape: "halo", rarity: "Épica", starter: false, dropChance: 0.15, desc: "Elegancia rosada de los confines de Wano." },
  { id: "abyss_kraken", name: "Fauces del Abismo", emoji: "🐙", color: "#2dd4bf", glow: "0 0 20px rgba(45,212,191,0.9)", ringColor: "#c084fc", shape: "pulse", rarity: "Legendaria", starter: false, dropChance: 0.12, desc: "Turquesa profundo de las fosas marinas." },
  { id: "sun_god_nika", name: "Sol de la Liberación", emoji: "☀️", color: "#ffbe0b", glow: "0 0 24px rgba(255,190,11,1)", ringColor: "#fb7185", shape: "sunburst", rarity: "Mítica", starter: false, dropChance: 0.10, desc: "Resplandor solar mítico que ilumina todo el mapa." },
  { id: "void_eclipse", name: "Eclipse del Poneglyph", emoji: "🌑", color: "#a855f7", glow: "0 0 22px rgba(168,85,247,0.95)", ringColor: "#fde047", shape: "sunburst", rarity: "Mítica", starter: false, dropChance: 0.10, desc: "Anillo oscuro con corona dorada de leyenda." }
];

export const UNIFIED_TITLES_AND_ACHIEVEMENTS = [
  {
    id: "ut_grumete",
    title: "Grumete de Guardia con Resaca",
    achName: "Primer Paso en el Embarcadero",
    desc: "Disponible desde el inicio: tu carta de presentación oficial antes de hacerte temible.",
    perkText: "Sin penalización extra · Título base",
    lootPct: 0,
    check: () => true
  },
  {
    id: "ut_zero_tribute",
    title: "Bolsillo Vacío pero con Estilo",
    achName: "Cobro al Límite",
    desc: "Cobra un tributo de territorio teniendo menos de 50 Berries en caja.",
    perkText: "+2% botín al llevar título equipado",
    lootPct: 2,
    check: (s) => (s.unlockedFunnyIds || []).includes("fa_zero_tribute")
  },
  {
    id: "ut_sake_party",
    title: "Capitán Resaca de Binks",
    achName: "Brindis en Alta Mar",
    desc: "Usa el Barril de Sake de Binks al menos 3 veces en la partida.",
    perkText: "+3% botín al llevar título equipado",
    lootPct: 3,
    check: (s) => (s.unlockedFunnyIds || []).includes("fa_sake_party") || (s.sakeSipCount || 0) >= 3
  },
  {
    id: "ut_buster_survivor",
    title: "Sobreviviente del Buster Call",
    achName: "Bajo el Fuego de la Marina",
    desc: "Gana un encuentro durante una alerta de Buster Call de la Marina.",
    perkText: "+4% botín al llevar título equipado",
    lootPct: 4,
    check: (s) => (s.unlockedFunnyIds || []).includes("fa_buster_survivor") || (s.busterCallWonCount || 0) >= 1
  },
  {
    id: "ut_fruit_collector",
    title: "Cazador de Frutas del Diablo",
    achName: "Paladar del Nuevo Mundo",
    desc: "Consigue al menos 5 Frutas del Diablo distintas.",
    perkText: "+3% botín al llevar título equipado",
    lootPct: 3,
    check: (s) => (s.unlockedFunnyIds || []).includes("fa_fruit_collector") || (s.devilFruits || []).length >= 5
  },
  {
    id: "ut_flash_hero",
    title: "Respuesta Puru Puru Puru",
    achName: "Reflejos de Den Den Mushi",
    desc: "Completa un encargo flash del Den Den Mushi a tiempo.",
    perkText: "+3% botín al llevar título equipado",
    lootPct: 3,
    check: (s) => (s.unlockedFunnyIds || []).includes("fa_flash_hero") || (s.flashBountyDoneCount || 0) >= 1
  },
  {
    id: "ut_roundabout_scourge",
    title: "Azote de las Rotondas y Caletas",
    achName: "Veterano de Combates",
    desc: "Gana al menos 3 combates contra enemigos y mantén racha de 2 o más.",
    perkText: "+3% botín al llevar título equipado",
    lootPct: 3,
    check: (s) => (s.enemiesWonCount || 0) >= 3 && (s.streakCount || 0) >= 2
  },
  {
    id: "ut_all_in_maniac",
    title: "Apostador Sin Freno del Nuevo Mundo",
    achName: "Sangre Caliente en la Mesa",
    desc: "Encadena 2 o más encuentros apostando Berries.",
    perkText: "+4% botín al llevar título equipado",
    lootPct: 4,
    check: (s) => (s.allInStreakCount || 0) >= 2
  }
];

export const DAILY_MISSION_TEMPLATES = [
  { id: "m_open_3", title: "Saqueador de Rutas", desc: "Completa 3 encuentros hoy", target: 3, rewardBerries: 70, metric: "openedCount" },
  { id: "m_enemy_2", title: "Cazapiratas y Marinos", desc: "Gana 2 combates contra enemigos hoy", target: 2, rewardBerries: 95, metric: "enemiesWonCount" },
  { id: "m_gold_1", title: "Fiebre del Oro", desc: "Abre 1 Cofre de Oro o Maldito hoy", target: 1, rewardBerries: 100, metric: "goldOpenedCount" },
  { id: "m_streak_3", title: "Racha Sin Miedo", desc: "Alcanza una racha de 3 victorias hoy", target: 3, rewardBerries: 80, metric: "streakCount" },
  { id: "m_terr_1", title: "Bandera en la Costa", desc: "Conquista o refuerza 1 territorio hoy", target: 1, rewardBerries: 75, metric: "territoriesClaimedToday" },
  { id: "m_post_2", title: "Avituallamiento en Faro", desc: "Gira 2 paradas de suministro hoy", target: 2, rewardBerries: 65, metric: "postsSpunToday" }
];

export function getLocalDayKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isEndOfDayPurgeWindow(nowTs = Date.now()) {
  const d = new Date(nowTs);
  return d.getHours() === 23 && d.getMinutes() >= 59;
}

export function getBusterCallIntervalMs(wantedScore = state.wantedScore) {
  const lv = Math.max(0, Math.min(4, Math.floor((Number(wantedScore) || 0) / 5)));
  const span = BUSTER_CALL_MAX_INTERVAL_MS - BUSTER_CALL_MIN_INTERVAL_MS;
  const factor = Math.max(0, 1 - lv * 0.22);
  const jitter = (Math.random() * 0.25 - 0.125) * span;
  const raw = BUSTER_CALL_MIN_INTERVAL_MS + span * factor + jitter;
  return Math.max(BUSTER_CALL_MIN_INTERVAL_MS, Math.min(BUSTER_CALL_MAX_INTERVAL_MS, Math.round(raw)));
}

export function scheduleNextBusterCall(nowTs = Date.now(), wantedScore = state.wantedScore) {
  const intervalMs = getBusterCallIntervalMs(wantedScore);
  state.nextBusterCallAt = nowTs + intervalMs;
  return state.nextBusterCallAt;
}

export function generateDailyMissionsForDay(dayKey = getLocalDayKey()) {
  let seed = 0;
  for (let i = 0; i < dayKey.length; i++) {
    seed = (seed * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  const pool = [...DAILY_MISSION_TEMPLATES];
  const picked = [];
  while (picked.length < 4 && pool.length > 0) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const idx = seed % pool.length;
    const tpl = pool.splice(idx, 1)[0];
    picked.push({
      id: tpl.id,
      title: tpl.title,
      desc: tpl.desc,
      target: tpl.target,
      progress: 0,
      rewardBerries: tpl.rewardBerries,
      metric: tpl.metric,
      claimed: false
    });
  }
  return picked;
}

export function defaultMissions(dayKey = getLocalDayKey()) {
  return generateDailyMissionsForDay(dayKey);
}

export function isPortRushHourActive(nowTs = Date.now()) {
  const hr = new Date(nowTs).getHours();
  return (hr >= 18 && hr < 22) || (hr >= 0 && hr < 3);
}

export function getPortDiscountFactor(nowTs = Date.now()) {
  return isPortRushHourActive(nowTs) ? 0.85 : 1.0;
}

export const state = {
  lat: null,
  lon: null,
  accuracy: null,
  bestAccuracy: null,
  hasRealGps: false,
  gpsStartedAt: Date.now(),
  gpsGraceDone: false,
  gpsWarningText: "",
  deviceHeading: null,
  compassActive: false,
  berries: 220,
  openedCount: 0,
  enemiesWonCount: 0,
  goldOpenedToday: 0,
  territoriesClaimedToday: 0,
  postsSpunToday: 0,
  streakCount: 0,
  bestStreak: 0,
  bestSingleLoot: 0,
  allInStake: 0,
  wantedScore: 0,
  lootBonusPct: 0,
  magnetCharges: 0,
  magnetExpiresAt: 0,
  doubleLootCharges: 0,
  frenzyCharges: 0,
  localRadarCharges: 0,
  localRadarActiveUntil: 0,
  localRadarCenter: null,
  localRadarRadius: 95,
  inventory: { shield: 1, magnet: 1, rum: 1, local_radar: 0, frenzy_lure: 0 },
  relics: [],
  collectedCrew: [],
  supplyPosts: [],
  tavernNodes: [],
  activeAllies: [],
  claimedEndgameIds: [],
  daysPlayed: 1,
  dailyStreak: 1,
  lastPlayDay: getLocalDayKey(),
  missionsDayKey: getLocalDayKey(),
  sevenDayCycleStart: getLocalDayKey(),
  sevenDayClaimedKeys: [],
  dailyBonusClaimedDay: null,
  missions: defaultMissions(getLocalDayKey()),
  territories: [],
  openedRecord: [],
  dailyRoutePoints: [],
  dailyRouteDay: getLocalDayKey(),
  showDailyRoute: true,
  chests: [],
  activeChain: null,
  chainsCompleted: 0,
  lastTreasureChainDay: null,
  selectedChestId: null,
  nodeFilter: "all",
  snapToOsm: true,
  filterPoorGps: true,
  smoothMarker: true,
  followCamera: false,
  autoRespawn: true,
  autoWeather: true,
  lastWeatherChangeAt: Date.now(),
  soundFeedback: true,
  lastNearbyAlertId: null,
  maxPoorAccuracyMeters: 75,
  minMoveJitterMeters: 2.5,
  radiusMeters: 650,
  logPoseMode: "auto",
  weatherId: "calm",
  customLandmarks: [],
  visitedPlaces: [],
  devilFruits: [],
  sakeSipCount: 0,
  allInStreakCount: 0,
  lastBusterCallAt: 0,
  nextBusterCallAt: 0,
  busterCallUntil: 0,
  busterCallWonCount: 0,
  globalEnemyCooldownUntil: 0,
  activeAdmirals: [],
  enemyAlertTracker: {},
  morgansNews: [],
  flashBounty: null,
  flashBountyDoneCount: 0,
  unlockedFunnyIds: [],
  equippedTitleId: "ut_grumete",
  pointerStyleId: "compass_gold",
  unlockedPointerIds: ["compass_gold"],
  lastEasterKey: null,
  lastDiceRollAt: 0,
  lastAmbushAt: 0,
  ambushesWonCount: 0,
  secretEggsFound: [],
  lastEncounterAt: 0,
  quickWalkStreak: 0,
  recentExploreSpots: [],
  funnyCounters: {
    lateNightChests: 0,
    roundBerriesHits: 0,
    quickChainWins: 0
  },
  funnyMilestonesClaimed: []
};

export const DEVIL_FRUIT_CATALOG = [
  { id: "df_gomu", name: "Gomu Gomu no Mi", rarity: "Mítica", emoji: "👒", sources: ["wood", "silver", "gold", "cursed", "enemy"], chance: 0.14, perk: "Estira la suerte del capitán como si fuera goma" },
  { id: "df_bara", name: "Bara Bara no Mi", rarity: "Común", emoji: "🤡", sources: ["wood", "silver", "enemy"], chance: 0.24, perk: "Separa piezas y evita cortes tontos" },
  { id: "df_sube", name: "Sube Sube no Mi", rarity: "Común", emoji: "🏋️", sources: ["wood", "silver"], chance: 0.24, perk: "Suaviza los movimientos del capitán" },
  { id: "df_bomu", name: "Bomu Bomu no Mi", rarity: "Común", emoji: "💣", sources: ["wood", "silver"], chance: 0.24, perk: "Hace explotar de risa las trampas" },
  { id: "df_kiro", name: "Kiro Kiro no Mi", rarity: "Común", emoji: "⚖️", sources: ["wood", "silver"], chance: 0.22, perk: "Ajusta el peso de la mochila en marcha" },
  { id: "df_dorudoru", name: "Doru Doru no Mi", rarity: "Común", emoji: "🕯️", sources: ["wood", "silver"], chance: 0.22, perk: "Moldea cera para sellar el botín" },
  { id: "df_hana", name: "Hana Hana no Mi", rarity: "Común", emoji: "🌸", sources: ["wood", "silver", "gold"], chance: 0.20, perk: "Revisa esquinas y faros a la vez" },
  { id: "df_supa", name: "Supa Supa no Mi", rarity: "Rara", emoji: "🗡️", sources: ["silver", "gold", "enemy"], chance: 0.19, perk: "Afila el corte en cada encuentro" },
  { id: "df_ori", name: "Ori Ori no Mi", rarity: "Rara", emoji: "⛓️", sources: ["silver", "gold", "enemy"], chance: 0.18, perk: "Atrapa enemigos con grilletes de hierro" },
  { id: "df_mane", name: "Mane Mane no Mi", rarity: "Rara", emoji: "🎭", sources: ["silver", "gold"], chance: 0.18, perk: "Cambia de cara para colarse en patrullas" },
  { id: "df_bari", name: "Bari Bari no Mi", rarity: "Rara", emoji: "🛡️", sources: ["silver", "gold", "cursed"], chance: 0.18, perk: "Levanta barreras de pura chulería" },
  { id: "df_suke", name: "Suke Suke no Mi", rarity: "Rara", emoji: "👻", sources: ["silver", "gold", "cursed"], chance: 0.17, perk: "Pasa desapercibido ante los vigías" },
  { id: "df_kage", name: "Kage Kage no Mi", rarity: "Épica", emoji: "👤", sources: ["silver", "gold", "cursed", "enemy"], chance: 0.16, perk: "Maneja sombras y alarga rachas" },
  { id: "df_nikyu", name: "Nikyu Nikyu no Mi", rarity: "Épica", emoji: "🐾", sources: ["gold", "cursed"], chance: 0.16, perk: "Manda volar problemas a otro islote" },
  { id: "df_ope", name: "Ope Ope no Mi", rarity: "Épica", emoji: "🩺", sources: ["gold", "cursed"], chance: 0.16, perk: "Reordena el mapa dentro de su ROOM" },
  { id: "df_ito", name: "Ito Ito no Mi", rarity: "Épica", emoji: "🧵", sources: ["gold", "cursed", "enemy"], chance: 0.15, perk: "Mueve hilos invisibles en el tablero" },
  { id: "df_mochi", name: "Mochi Mochi no Mi", rarity: "Épica", emoji: "🍡", sources: ["gold", "cursed", "enemy"], chance: 0.15, perk: "Esquiva golpes con mochi elástico" },
  { id: "df_zushi", name: "Zushi Zushi no Mi", rarity: "Épica", emoji: "☄️", sources: ["gold", "cursed", "enemy"], chance: 0.15, perk: "Llama meteoritos con gravedad pura" },
  { id: "df_gura", name: "Gura Gura no Mi", rarity: "Mítica", emoji: "🌊", sources: ["gold", "cursed", "enemy"], chance: 0.12, perk: "Hace temblar los cimientos del mar" },
  { id: "df_uta", name: "Uta Uta no Mi", rarity: "Legendaria", emoji: "🎶", sources: ["gold", "cursed"], chance: 0.13, perk: "Pone banda sonora épica a cada saqueo" },
  { id: "df_moku", name: "Moku Moku no Mi", rarity: "Rara", emoji: "💨", sources: ["silver", "enemy"], chance: 0.19, perk: "Deja humo tras escapar de apuros" },
  { id: "df_suna", name: "Suna Suna no Mi", rarity: "Rara", emoji: "🏜️", sources: ["silver", "gold"], chance: 0.19, perk: "Levanta polvareda en caletas secas" },
  { id: "df_mera", name: "Mera Mera no Mi", rarity: "Épica", emoji: "🔥", sources: ["gold", "cursed", "enemy"], chance: 0.18, perk: "Enciende el botín con fuego de Logia" },
  { id: "df_goro", name: "Goro Goro no Mi", rarity: "Épica", emoji: "⚡", sources: ["gold", "cursed", "enemy"], chance: 0.17, perk: "Dispara rayos a la velocidad del rayo" },
  { id: "df_hie", name: "Hie Hie no Mi", rarity: "Épica", emoji: "❄️", sources: ["gold", "cursed", "enemy"], chance: 0.17, perk: "Congela el pulso del rival un instante" },
  { id: "df_pika", name: "Pika Pika no Mi", rarity: "Épica", emoji: "✨", sources: ["gold", "cursed", "enemy"], chance: 0.16, perk: "Se mueve a la velocidad de la luz" },
  { id: "df_magu", name: "Magu Magu no Mi", rarity: "Épica", emoji: "🌋", sources: ["gold", "cursed", "enemy"], chance: 0.15, perk: "Derrite hasta las cadenas de la Marina" },
  { id: "df_yami", name: "Yami Yami no Mi", rarity: "Mítica", emoji: "🌑", sources: ["gold", "cursed", "enemy"], chance: 0.12, perk: "Absorbe sombras y tenta a la suerte" },
  { id: "df_ushi", name: "Ushi Ushi no Mi: Bisonte", rarity: "Común", emoji: "🐃", sources: ["wood", "silver", "enemy"], chance: 0.22, perk: "Carga frontal sin mirar atrás" },
  { id: "df_tori_fenix", name: "Tori Tori no Mi: Fénix", rarity: "Mítica", emoji: "🔥🐦", sources: ["gold", "cursed", "enemy"], chance: 0.12, perk: "Llama azul que renace tras cada golpe" },
  { id: "df_inu_okuchi", name: "Inu Inu no Mi: Okuchi no Makami", rarity: "Mítica", emoji: "🐺", sources: ["gold", "cursed", "enemy"], chance: 0.11, perk: "Guardián místico de Wano y sus cofres" },
  { id: "df_nika", name: "Hito Hito no Mi: Modelo Nika", rarity: "Mítica", emoji: "☀️", sources: ["gold", "cursed", "enemy"], chance: 0.11, perk: "Risa del Tambor de la Liberación en el Grand Line" }
];

export const FLASH_BOUNTY_TEMPLATES = [
  { id: "fb_open_1", title: "Encargo Exprés del Den Den Mushi", desc: "Resuelve 1 encuentro en menos de 3 minutos", target: 1, reward: 55, durationMs: 3 * 60 * 1000, kind: "any" },
  { id: "fb_enemy_1", title: "Caza Relámpago de la Marina", desc: "Gana 1 combate contra enemigo en 3 minutos", target: 1, reward: 75, durationMs: 3 * 60 * 1000, kind: "enemy" }
];

export const FUNNY_ACHIEVEMENTS = [
  { id: "fa_zero_tribute", title: "Bolsillo Vacío pero con Estilo", desc: "Cobra un tributo de territorio teniendo menos de 50 Berries en caja" },
  { id: "fa_sake_party", title: "¿Quién Trató de Sake el Barco?", desc: "Usa el Barril de Sake de Binks al menos 3 veces en la partida" },
  { id: "fa_buster_survivor", title: "Sobreviviente del Buster Call", desc: "Gana un encuentro durante una alerta de Buster Call de la Marina" },
  { id: "fa_fruit_collector", title: "Cazador de Frutas del Diablo", desc: "Consigue al menos 5 Frutas del Diablo distintas" },
  { id: "fa_flash_hero", title: "Respuesta Puru Puru Puru", desc: "Completa un encargo flash del Den Den Mushi a tiempo" }
];

export function hasCrewPerk(crewId) {
  return (state.collectedCrew || []).some(c => c.id === crewId);
}

export function getActiveAllies(nowTs = Date.now()) {
  const list = Array.isArray(state.activeAllies) ? state.activeAllies : [];
  return list.filter(a => a && Number(a.expiresAt || 0) > nowTs);
}

export function getTavernAllyBonuses(nowTs = Date.now()) {
  const allies = getActiveAllies(nowTs);
  let berryMult = 1.0;
  let radiusBonus = 0;
  let penaltyReducePct = 0;
  let cooldownReducePct = 0;
  let hpBonus = 0;
  let atkBonus = 0;

  for (const a of allies) {
    berryMult *= Number(a.berryMult) || 1.0;
    radiusBonus += Number(a.radiusBonus) || 0;
    penaltyReducePct += Number(a.penaltyReducePct) || 0;
    cooldownReducePct += Number(a.cooldownReducePct) || 0;
    hpBonus += Number(a.hpBonus) || 0;
    atkBonus += Number(a.atkBonus) || 0;
  }

  return {
    berryMult: Math.min(1.65, Math.round(berryMult * 100) / 100),
    radiusBonus: Math.min(25, radiusBonus),
    penaltyReducePct: Math.min(45, penaltyReducePct),
    cooldownReducePct: Math.min(35, cooldownReducePct),
    hpBonus: Math.min(90, hpBonus),
    atkBonus: Math.min(45, atkBonus),
    allies
  };
}

export function publishMorgansEdition({ headline, subhead, tag = "EDICIÓN EXTRA", berries = state.berries, wanted = state.wantedScore }) {
  if (!Array.isArray(state.morgansNews)) state.morgansNews = [];
  const item = {
    id: `morgans_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    dayKey: getLocalDayKey(),
    tag,
    headline: String(headline || "¡Gran noticia en los mares!"),
    subhead: String(subhead || ""),
    berries: Number(berries) || 0,
    wanted: Number(wanted) || 0
  };
  state.morgansNews.unshift(item);
  if (state.morgansNews.length > 35) state.morgansNews.length = 35;
  return item;
}

export function getEndgameProgress(goal) {
  if (!goal) return 0;
  if (goal.metric === "wantedScore") return state.wantedScore || 0;
  if (goal.metric === "crewCount") return (state.collectedCrew || []).length;
  if (goal.metric === "territoriesCount") return (state.territories || []).length;
  if (goal.metric === "chainsCompleted") return state.chainsCompleted || 0;
  if (goal.metric === "berries") return state.berries || 0;
  return 0;
}

export function rotateSeaWeatherIfNeeded(nowTs = Date.now(), forceNext = false) {
  if (!forceNext && !state.autoWeather) return false;
  const elapsed = nowTs - (state.lastWeatherChangeAt || 0);
  if (!forceNext && elapsed < WEATHER_ROTATION_MS) return false;

  const pool = SEA_WEATHER_EVENTS.filter(w => w.id !== state.weatherId);
  const candidates = pool.length ? pool : SEA_WEATHER_EVENTS;
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  state.weatherId = picked.id;
  state.lastWeatherChangeAt = nowTs;
  return true;
}

function dayKeyToLocalMidnightMs(dayKey) {
  const parts = String(dayKey || "").split("-");
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getTime();
}

export function getSevenDayCycleInfo(nowTs = Date.now()) {
  const todayKey = getLocalDayKey(nowTs);
  const todayMs = dayKeyToLocalMidnightMs(todayKey) || nowTs;
  const startKey = state.sevenDayCycleStart || todayKey;
  let startMs = dayKeyToLocalMidnightMs(startKey) || todayMs;
  const dayMs = 24 * 60 * 60 * 1000;
  let diffDays = Math.floor((todayMs - startMs) / dayMs);
  if (diffDays < 0) {
    state.sevenDayCycleStart = todayKey;
    startMs = todayMs;
    diffDays = 0;
  }
  while (diffDays >= 7) {
    startMs += 7 * dayMs;
    diffDays -= 7;
  }
  const cycleStartKey = getLocalDayKey(startMs);
  state.sevenDayCycleStart = cycleStartKey;
  const dayIndexInCycle = Math.min(6, Math.max(0, diffDays));
  const days = Array.from({ length: 7 }, (_, idx) => {
    const k = getLocalDayKey(startMs + idx * dayMs);
    const isToday = idx === dayIndexInCycle;
    const isPast = idx < dayIndexInCycle;
    const claimed = Array.isArray(state.sevenDayClaimedKeys) && state.sevenDayClaimedKeys.includes(k);
    const baseReward = 35 + idx * 12;
    return { index: idx, dayNum: idx + 1, dayKey: k, isToday, isPast, claimed, reward: baseReward };
  });
  return { cycleStartKey, dayIndexInCycle, days };
}

export function syncDailyTracker(nowTs = Date.now()) {
  const todayKey = getLocalDayKey(nowTs);
  if (state.missionsDayKey !== todayKey) {
    state.missionsDayKey = todayKey;
    state.missions = generateDailyMissionsForDay(todayKey);
    state.goldOpenedToday = 0;
    state.territoriesClaimedToday = 0;
    state.postsSpunToday = 0;
  }
  if (state.dailyRouteDay !== todayKey || isEndOfDayPurgeWindow(nowTs)) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
  }
  if (!state.lastPlayDay) {
    state.lastPlayDay = todayKey;
    state.daysPlayed = Math.max(1, state.daysPlayed || 1);
    state.dailyStreak = Math.max(1, state.dailyStreak || 1);
    return;
  }
  if (state.lastPlayDay === todayKey) return;

  const prevMs = dayKeyToLocalMidnightMs(state.lastPlayDay);
  const currMs = dayKeyToLocalMidnightMs(todayKey);
  const dayMs = 24 * 60 * 60 * 1000;
  state.daysPlayed = (state.daysPlayed || 1) + 1;
  if (prevMs !== null && currMs !== null && currMs - prevMs === dayMs) {
    state.dailyStreak = (state.dailyStreak || 1) + 1;
  } else {
    state.dailyStreak = 1;
  }
  state.lastPlayDay = todayKey;
}

export function getTerritoryRadiusForLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1);
  return TERRITORY_BASE_RADIUS_M + (lv - 1) * TERRITORY_RADIUS_PER_LEVEL_M;
}

export function getTerritoryConquestCost(currentCount = (state.territories || []).length) {
  const n = Math.max(0, Number(currentCount) || 0);
  return Math.round(TERRITORY_BASE_CONQUEST_COST * (1 + n * TERRITORY_CONQUEST_STEP_FACTOR));
}

export function getDevilFruitBonuses(chest = null) {
  const list = Array.isArray(state.devilFruits) ? state.devilFruits : [];
  if (!list.length) {
    return { lootBonusPct: 0, penaltyReductionPct: 0, fruitDropBoost: 1.0, ownedCount: 0, awakenedCount: 0 };
  }
  let lootBonusPct = 0;
  let penaltyReductionPct = 0;
  let fruitDropBoost = 1.0;
  let awakenedCount = 0;

  for (const item of list) {
    const def = DEVIL_FRUIT_CATALOG.find(d => d.id === item.id);
    if (!def) continue;
    const count = Math.max(1, Number(item.count) || 1);
    const awakened = Boolean(item.awakened);
    if (awakened) awakenedCount += 1;

    const rarityBase = def.rarity === "Mítica" ? 3.5 : (def.rarity === "Legendaria" ? 3.0 : (def.rarity === "Épica" ? 2.2 : (def.rarity === "Rara" ? 1.5 : 1.0)));
    lootBonusPct += rarityBase + Math.min(2.0, (count - 1) * 0.5) + (awakened ? 2.5 : 0);
    penaltyReductionPct += (awakened ? 2.0 : 0.8);
    fruitDropBoost += (awakened ? 0.05 : 0.02);

    if (chest && Array.isArray(def.sources)) {
      const isEnemy = chest.rarity?.kind === "enemy";
      const matchSrc = (isEnemy && def.sources.includes("enemy")) || (!isEnemy && def.sources.includes(chest.rarity?.id));
      if (matchSrc) {
        lootBonusPct += awakened ? 3.0 : 1.5;
      }
    }
  }

  return {
    lootBonusPct: Math.min(45, Math.round(lootBonusPct * 10) / 10),
    penaltyReductionPct: Math.min(25, Math.round(penaltyReductionPct * 10) / 10),
    fruitDropBoost: Math.min(1.6, Math.round(fruitDropBoost * 100) / 100),
    ownedCount: list.length,
    awakenedCount
  };
}

export function getRelicBonuses(chest = null) {
  const list = Array.isArray(state.relics) ? state.relics : [];
  if (!list.length) {
    return { lootBonusPct: 0, penaltyReductionPct: 0, radiusBonus: 0, postBonus: 0, chainBonus: 0, diceSecReduction: 0, ownedCount: 0 };
  }
  let lootBonusPct = 0;
  let penaltyReductionPct = 0;
  let radiusBonus = 0;
  let postBonus = 0;
  let chainBonus = 0;
  let diceSecReduction = 0;
  let ownedCount = 0;

  for (const entry of list) {
    const def = typeof entry === "string"
      ? RELIC_CATALOG.find(r => r.name === entry)
      : RELIC_CATALOG.find(r => r.id === entry.id || r.name === entry.name);
    if (!def) continue;
    ownedCount += 1;
    const count = typeof entry === "object" && entry.count ? Math.max(1, Number(entry.count) || 1) : 1;
    const stackMult = 1 + Math.min(1.0, (count - 1) * 0.25);

    lootBonusPct += (def.lootPct || 1.0) * stackMult;
    penaltyReductionPct += (def.penPct || 0) * stackMult;
    radiusBonus += def.radiusBonus || 0;
    postBonus += (def.postBonus || 0) * count;
    chainBonus += (def.chainBonus || 0) * count;
    diceSecReduction += def.diceSecReduction || 0;

    if (chest) {
      const isEnemy = chest.rarity?.kind === "enemy";
      if (def.enemyOnlyPct && isEnemy) {
        lootBonusPct += def.enemyOnlyPct * stackMult;
      }
      if (Array.isArray(def.weatherIds) && def.weatherIds.includes(state.weatherId)) {
        lootBonusPct += 1.5 * stackMult;
      }
    }
  }

  return {
    lootBonusPct: Math.min(35, Math.round(lootBonusPct * 10) / 10),
    penaltyReductionPct: Math.min(15, Math.round(penaltyReductionPct * 10) / 10),
    radiusBonus: Math.min(8, radiusBonus),
    postBonus,
    chainBonus,
    diceSecReduction: Math.min(12, diceSecReduction),
    ownedCount
  };
}

export function getEquippedTitleObj() {
  const found = UNIFIED_TITLES_AND_ACHIEVEMENTS.find(t => t.id === state.equippedTitleId);
  if (found && found.check(state)) return found;
  return UNIFIED_TITLES_AND_ACHIEVEMENTS[0];
}

export function getActivePointerStyle() {
  const list = Array.isArray(state.unlockedPointerIds) ? state.unlockedPointerIds : ["compass_gold"];
  const found = GPS_POINTER_STYLES.find(p => p.id === state.pointerStyleId && (p.starter || list.includes(p.id)));
  return found || GPS_POINTER_STYLES[0];
}

export function getWantedTier() {
  let current = WANTED_TIERS[0];
  for (const tier of WANTED_TIERS) {
    if (state.wantedScore >= tier.minScore) current = tier;
  }
  return current;
}

export function getLowerProfileCost() {
  const lv = getWantedTier().level || 0;
  return 110 + lv * 55;
}

export function isMagnetActive(nowTs = Date.now()) {
  if (Number(state.magnetExpiresAt || 0) > nowTs) return true;
  if (Number(state.magnetCharges || 0) > 0) {
    state.magnetExpiresAt = nowTs + MAGNET_DURATION_MS;
    state.magnetCharges = 0;
    return true;
  }
  return false;
}

export function getActiveOpenRadius(territoryBonus = 0, nowTs = Date.now()) {
  const magnetBonus = isMagnetActive(nowTs) ? 35 : 0;
  const namiBonus = hasCrewPerk("nami_log") ? 4 : 0;
  const relicBonus = getRelicBonuses().radiusBonus || 0;
  const allyBonus = getTavernAllyBonuses(nowTs).radiusBonus || 0;
  const weatherObj = SEA_WEATHER_EVENTS.find(w => w.id === state.weatherId) || SEA_WEATHER_EVENTS[0];
  const weatherBonus = weatherObj.bonusRadius || 0;
  return Math.max(20, BASE_RADIUS_METERS + magnetBonus + namiBonus + relicBonus + allyBonus + weatherBonus + territoryBonus);
}

export function pruneExpiredSupplyPostsList(posts, nowTs = Date.now()) {
  if (!Array.isArray(posts)) return [];
  const effectiveLifetime = Number(SUPPLY_POST_LIFETIME_MS) > 0
    ? Number(SUPPLY_POST_LIFETIME_MS)
    : 15 * 60 * 1000;
  return posts.filter(post => {
    if (!post || typeof post !== "object") return false;
    const createdAt = Number(post.createdAt || post.lastSpinAt || nowTs);
    const expiresAt = Number(post.expiresAt || (createdAt + effectiveLifetime));
    return expiresAt > nowTs;
  });
}

export function pruneSupplyPostsList(list, nowTs = Date.now()) {
  const arr = Array.isArray(list) ? list : [];
  const valid = arr.filter(p => {
    if (!p || typeof p !== "object") return false;
    const expiresAt = Number(p.expiresAt || ((p.createdAt || nowTs) + SUPPLY_POST_LIFETIME_MS));
    return nowTs < expiresAt;
  });
  if (valid.length <= MAX_ACTIVE_POSTS) return valid;
  if (state.hasRealGps && typeof state.lat === "number" && typeof state.lon === "number") {
    const d2 = (a, b) => (a.lat - state.lat) ** 2 + (a.lon - state.lon) ** 2 - ((b.lat - state.lat) ** 2 + (b.lon - state.lon) ** 2);
    return [...valid].sort(d2).slice(0, MAX_ACTIVE_POSTS);
  }
  return valid.slice(0, MAX_ACTIVE_POSTS);
}

export function pruneMemoriesSmart(list) {
  const arr = Array.isArray(list) ? [...list] : [];
  const maxKeep = MAX_MEMORY_BASE + (state.territories || []).length * 10;
  if (arr.length <= maxKeep) return arr;

  const protectedItems = [];
  const normalItems = [];
  for (const item of arr) {
    if (item && (item.pinned || item.highlight || item.highlightName)) {
      protectedItems.push(item);
    } else {
      normalItems.push(item);
    }
  }
  const allowedNormal = Math.max(0, maxKeep - protectedItems.length);
  return [...protectedItems, ...normalItems.slice(0, allowedNormal)];
}

export function exportSaveData() {
  syncDailyTracker();
  const nowTs = Date.now();
  const activePosts = pruneSupplyPostsList(state.supplyPosts, nowTs);
  const persistedChests = Array.isArray(state.chests)
    ? state.chests.filter(c => c && !c.opened).slice(0, MAX_ACTIVE_NODES)
    : [];
  const persistedRoute = state.dailyRouteDay === getLocalDayKey(nowTs) && !isEndOfDayPurgeWindow(nowTs) && Array.isArray(state.dailyRoutePoints)
    ? state.dailyRoutePoints.slice(-MAX_DAILY_ROUTE_POINTS)
    : [];
  return {
    version: 14,
    exportedAt: new Date().toISOString(),
    berries: state.berries,
    openedCount: state.openedCount,
    enemiesWonCount: state.enemiesWonCount,
    goldOpenedToday: state.goldOpenedToday,
    territoriesClaimedToday: state.territoriesClaimedToday,
    postsSpunToday: state.postsSpunToday,
    streakCount: state.streakCount,
    bestStreak: state.bestStreak,
    bestSingleLoot: state.bestSingleLoot,
    wantedScore: state.wantedScore,
    lootBonusPct: state.lootBonusPct,
    magnetCharges: state.magnetCharges,
    magnetExpiresAt: state.magnetExpiresAt,
    doubleLootCharges: state.doubleLootCharges,
    frenzyCharges: state.frenzyCharges,
    localRadarCharges: state.localRadarCharges,
    localRadarActiveUntil: state.localRadarActiveUntil,
    inventory: state.inventory,
    relics: state.relics,
    collectedCrew: state.collectedCrew,
    supplyPosts: activePosts,
    tavernNodes: Array.isArray(state.tavernNodes) ? state.tavernNodes.slice(0, 12) : [],
    activeAllies: getActiveAllies(nowTs),
    claimedEndgameIds: state.claimedEndgameIds,
    daysPlayed: state.daysPlayed,
    dailyStreak: state.dailyStreak,
    lastPlayDay: state.lastPlayDay,
    missionsDayKey: state.missionsDayKey,
    sevenDayCycleStart: state.sevenDayCycleStart,
    sevenDayClaimedKeys: state.sevenDayClaimedKeys,
    dailyBonusClaimedDay: state.dailyBonusClaimedDay,
    missions: state.missions,
    territories: (state.territories || []).map(t => ({
      ...t,
      radius: getTerritoryRadiusForLevel(t?.level || 1)
    })),
    openedRecord: pruneMemoriesSmart(state.openedRecord),
    dailyRoutePoints: persistedRoute,
    dailyRouteDay: state.dailyRouteDay,
    showDailyRoute: state.showDailyRoute,
    chests: persistedChests,
    activeChain: state.activeChain,
    selectedChestId: state.selectedChestId,
    chainsCompleted: state.chainsCompleted,
    lastTreasureChainDay: state.lastTreasureChainDay,
    nodeFilter: state.nodeFilter,
    snapToOsm: state.snapToOsm,
    filterPoorGps: state.filterPoorGps,
    smoothMarker: state.smoothMarker,
    followCamera: state.followCamera,
    autoRespawn: state.autoRespawn,
    autoWeather: state.autoWeather,
    lastWeatherChangeAt: state.lastWeatherChangeAt,
    soundFeedback: state.soundFeedback,
    maxPoorAccuracyMeters: state.maxPoorAccuracyMeters,
    radiusMeters: state.radiusMeters,
    logPoseMode: state.logPoseMode,
    weatherId: state.weatherId,
    customLandmarks: state.customLandmarks,
    visitedPlaces: state.visitedPlaces,
    devilFruits: state.devilFruits,
    sakeSipCount: state.sakeSipCount,
    allInStreakCount: state.allInStreakCount,
    lastBusterCallAt: state.lastBusterCallAt,
    nextBusterCallAt: state.nextBusterCallAt,
    busterCallUntil: state.busterCallUntil,
    busterCallWonCount: state.busterCallWonCount,
    globalEnemyCooldownUntil: Number(state.globalEnemyCooldownUntil || 0),
    morgansNews: Array.isArray(state.morgansNews) ? state.morgansNews.slice(0, 35) : [],
    flashBounty: state.flashBounty,
    flashBountyDoneCount: state.flashBountyDoneCount,
    unlockedFunnyIds: state.unlockedFunnyIds,
    equippedTitleId: state.equippedTitleId,
    pointerStyleId: state.pointerStyleId,
    unlockedPointerIds: state.unlockedPointerIds,
    lastEasterKey: state.lastEasterKey,
    lastDiceRollAt: state.lastDiceRollAt,
    lastAmbushAt: state.lastAmbushAt,
    ambushesWonCount: state.ambushesWonCount,
    secretEggsFound: state.secretEggsFound,
    lastEncounterAt: state.lastEncounterAt,
    quickWalkStreak: state.quickWalkStreak,
    recentExploreSpots: state.recentExploreSpots,
    funnyCounters: state.funnyCounters,
    funnyMilestonesClaimed: state.funnyMilestonesClaimed
  };
}

export function applyLoadedSave(parsed) {
  if (!parsed || typeof parsed !== "object") return false;
  const nowTs = Date.now();
  state.berries = typeof parsed.berries === "number" ? parsed.berries : 220;
  state.openedCount = typeof parsed.openedCount === "number" ? parsed.openedCount : 0;
  state.enemiesWonCount = typeof parsed.enemiesWonCount === "number" ? parsed.enemiesWonCount : 0;
  state.goldOpenedToday = typeof parsed.goldOpenedToday === "number" ? parsed.goldOpenedToday : 0;
  state.territoriesClaimedToday = typeof parsed.territoriesClaimedToday === "number" ? parsed.territoriesClaimedToday : 0;
  state.postsSpunToday = typeof parsed.postsSpunToday === "number" ? parsed.postsSpunToday : 0;
  state.streakCount = typeof parsed.streakCount === "number" ? parsed.streakCount : 0;
  state.bestStreak = typeof parsed.bestStreak === "number" ? parsed.bestStreak : state.streakCount;
  state.bestSingleLoot = typeof parsed.bestSingleLoot === "number" ? parsed.bestSingleLoot : 0;
  state.wantedScore = typeof parsed.wantedScore === "number" ? parsed.wantedScore : 0;
  state.lootBonusPct = typeof parsed.lootBonusPct === "number" ? parsed.lootBonusPct : 0;
  state.magnetExpiresAt = typeof parsed.magnetExpiresAt === "number" ? parsed.magnetExpiresAt : 0;
  state.magnetCharges = typeof parsed.magnetCharges === "number" ? parsed.magnetCharges : 0;
  if (state.magnetCharges > 0 && state.magnetExpiresAt <= nowTs) {
    state.magnetExpiresAt = nowTs + MAGNET_DURATION_MS;
    state.magnetCharges = 0;
  }
  state.doubleLootCharges = typeof parsed.doubleLootCharges === "number" ? parsed.doubleLootCharges : 0;
  state.frenzyCharges = typeof parsed.frenzyCharges === "number" ? parsed.frenzyCharges : 0;
  const legacyRadarActive = typeof parsed.localRadarActiveUntil === "number" && nowTs < parsed.localRadarActiveUntil ? 1 : 0;
  state.localRadarCharges = typeof parsed.localRadarCharges === "number"
    ? Math.max(0, Math.round(parsed.localRadarCharges))
    : legacyRadarActive;
  state.localRadarActiveUntil = 0;
  state.inventory = {
    shield: parsed.inventory?.shield ?? 1,
    magnet: parsed.inventory?.magnet ?? 1,
    rum: parsed.inventory?.rum ?? 1,
    local_radar: parsed.inventory?.local_radar ?? 0,
    frenzy_lure: parsed.inventory?.frenzy_lure ?? 0
  };
  state.relics = Array.isArray(parsed.relics) ? parsed.relics : [];
  state.collectedCrew = Array.isArray(parsed.collectedCrew) ? parsed.collectedCrew : [];
  state.supplyPosts = pruneSupplyPostsList(parsed.supplyPosts, nowTs);
  state.tavernNodes = Array.isArray(parsed.tavernNodes) ? parsed.tavernNodes.slice(0, 12) : [];
  state.activeAllies = Array.isArray(parsed.activeAllies)
    ? parsed.activeAllies.filter(a => a && Number(a.expiresAt || 0) > nowTs)
    : [];
  state.claimedEndgameIds = Array.isArray(parsed.claimedEndgameIds) ? parsed.claimedEndgameIds : [];
  state.daysPlayed = typeof parsed.daysPlayed === "number" ? Math.max(1, parsed.daysPlayed) : 1;
  state.dailyStreak = typeof parsed.dailyStreak === "number" ? Math.max(1, parsed.dailyStreak) : 1;
  state.lastPlayDay = typeof parsed.lastPlayDay === "string" ? parsed.lastPlayDay : getLocalDayKey(nowTs);
  state.missionsDayKey = typeof parsed.missionsDayKey === "string" ? parsed.missionsDayKey : getLocalDayKey(nowTs);
  state.sevenDayCycleStart = typeof parsed.sevenDayCycleStart === "string" ? parsed.sevenDayCycleStart : getLocalDayKey(nowTs);
  state.sevenDayClaimedKeys = Array.isArray(parsed.sevenDayClaimedKeys) ? parsed.sevenDayClaimedKeys : [];
  state.dailyBonusClaimedDay = typeof parsed.dailyBonusClaimedDay === "string" ? parsed.dailyBonusClaimedDay : null;
  state.missions = Array.isArray(parsed.missions) && parsed.missions.length
    ? parsed.missions
    : generateDailyMissionsForDay(state.missionsDayKey);
  state.territories = Array.isArray(parsed.territories)
    ? parsed.territories.slice(0, MAX_TERRITORIES).map(t => ({
        ...t,
        radius: getTerritoryRadiusForLevel(t?.level || 1)
      }))
    : [];
  const rawRecord = Array.isArray(parsed.openedRecord) ? parsed.openedRecord : [];
  state.openedRecord = pruneMemoriesSmart(rawRecord);
  state.dailyRouteDay = typeof parsed.dailyRouteDay === "string" ? parsed.dailyRouteDay : getLocalDayKey(nowTs);
  state.dailyRoutePoints = state.dailyRouteDay === getLocalDayKey(nowTs) && !isEndOfDayPurgeWindow(nowTs) && Array.isArray(parsed.dailyRoutePoints)
    ? parsed.dailyRoutePoints.slice(-MAX_DAILY_ROUTE_POINTS)
    : [];
  state.showDailyRoute = typeof parsed.showDailyRoute === "boolean" ? parsed.showDailyRoute : true;
  state.chests = Array.isArray(parsed.chests)
    ? parsed.chests.filter(c => c && !c.opened).slice(0, MAX_ACTIVE_NODES)
    : [];
  state.activeChain = parsed.activeChain && typeof parsed.activeChain === "object" ? parsed.activeChain : null;
  state.selectedChestId = typeof parsed.selectedChestId === "string" ? parsed.selectedChestId : null;
  state.chainsCompleted = typeof parsed.chainsCompleted === "number" ? parsed.chainsCompleted : 0;
  state.lastTreasureChainDay = typeof parsed.lastTreasureChainDay === "string" ? parsed.lastTreasureChainDay : null;
  state.nodeFilter = MAP_NODE_FILTERS[parsed.nodeFilter] ? parsed.nodeFilter : "all";
  state.snapToOsm = typeof parsed.snapToOsm === "boolean" ? parsed.snapToOsm : true;
  state.filterPoorGps = typeof parsed.filterPoorGps === "boolean" ? parsed.filterPoorGps : true;
  state.smoothMarker = typeof parsed.smoothMarker === "boolean" ? parsed.smoothMarker : true;
  state.followCamera = typeof parsed.followCamera === "boolean" ? parsed.followCamera : false;
  state.autoRespawn = typeof parsed.autoRespawn === "boolean" ? parsed.autoRespawn : true;
  state.autoWeather = typeof parsed.autoWeather === "boolean" ? parsed.autoWeather : true;
  state.lastWeatherChangeAt = typeof parsed.lastWeatherChangeAt === "number" ? parsed.lastWeatherChangeAt : nowTs;
  state.soundFeedback = typeof parsed.soundFeedback === "boolean" ? parsed.soundFeedback : true;
  state.maxPoorAccuracyMeters = typeof parsed.maxPoorAccuracyMeters === "number" ? parsed.maxPoorAccuracyMeters : 75;
  state.radiusMeters = typeof parsed.radiusMeters === "number" ? parsed.radiusMeters : 650;
  state.logPoseMode = LOGPOSE_MODES[parsed.logPoseMode] ? parsed.logPoseMode : "auto";
  state.weatherId = SEA_WEATHER_EVENTS.some(w => w.id === parsed.weatherId) ? parsed.weatherId : "calm";
  state.customLandmarks = Array.isArray(parsed.customLandmarks) ? parsed.customLandmarks.slice(0, 60) : [];
  state.visitedPlaces = Array.isArray(parsed.visitedPlaces) ? parsed.visitedPlaces.slice(0, 80) : [];
  state.devilFruits = Array.isArray(parsed.devilFruits) ? parsed.devilFruits.slice(0, 40) : [];
  state.sakeSipCount = typeof parsed.sakeSipCount === "number" ? parsed.sakeSipCount : 0;
  state.allInStreakCount = typeof parsed.allInStreakCount === "number" ? parsed.allInStreakCount : 0;
  state.lastBusterCallAt = typeof parsed.lastBusterCallAt === "number" ? parsed.lastBusterCallAt : 0;
  state.nextBusterCallAt = typeof parsed.nextBusterCallAt === "number" ? parsed.nextBusterCallAt : 0;
  state.busterCallUntil = typeof parsed.busterCallUntil === "number" ? parsed.busterCallUntil : 0;
  state.busterCallWonCount = typeof parsed.busterCallWonCount === "number" ? parsed.busterCallWonCount : 0;
  state.globalEnemyCooldownUntil = typeof parsed.globalEnemyCooldownUntil === "number" ? parsed.globalEnemyCooldownUntil : 0;
  state.activeAdmirals = [];
  state.enemyAlertTracker = {};
  state.morgansNews = Array.isArray(parsed.morgansNews) ? parsed.morgansNews.slice(0, 35) : [];
  state.flashBounty = parsed.flashBounty && typeof parsed.flashBounty === "object" ? parsed.flashBounty : null;
  state.flashBountyDoneCount = typeof parsed.flashBountyDoneCount === "number" ? parsed.flashBountyDoneCount : 0;
  state.unlockedFunnyIds = Array.isArray(parsed.unlockedFunnyIds) ? parsed.unlockedFunnyIds : [];
  state.equippedTitleId = typeof parsed.equippedTitleId === "string" ? parsed.equippedTitleId : "ut_grumete";
  state.unlockedPointerIds = Array.isArray(parsed.unlockedPointerIds) && parsed.unlockedPointerIds.length
    ? [...new Set(["compass_gold", ...parsed.unlockedPointerIds])]
    : ["compass_gold"];
  state.pointerStyleId = typeof parsed.pointerStyleId === "string" ? parsed.pointerStyleId : "compass_gold";
  state.lastEasterKey = typeof parsed.lastEasterKey === "string" ? parsed.lastEasterKey : null;
  state.lastDiceRollAt = typeof parsed.lastDiceRollAt === "number" && parsed.lastDiceRollAt > 0 ? parsed.lastDiceRollAt : 0;
  state.lastAmbushAt = typeof parsed.lastAmbushAt === "number" && parsed.lastAmbushAt > 0 ? parsed.lastAmbushAt : 0;
  state.ambushesWonCount = typeof parsed.ambushesWonCount === "number" ? parsed.ambushesWonCount : 0;
  state.secretEggsFound = Array.isArray(parsed.secretEggsFound) ? parsed.secretEggsFound : [];
  state.lastEncounterAt = typeof parsed.lastEncounterAt === "number" ? parsed.lastEncounterAt : 0;
  state.quickWalkStreak = typeof parsed.quickWalkStreak === "number" ? parsed.quickWalkStreak : 0;
  state.recentExploreSpots = Array.isArray(parsed.recentExploreSpots) ? parsed.recentExploreSpots.slice(-25) : [];
  state.funnyCounters = {
    lateNightChests: Number(parsed.funnyCounters?.lateNightChests) || 0,
    roundBerriesHits: Number(parsed.funnyCounters?.roundBerriesHits) || 0,
    quickChainWins: Number(parsed.funnyCounters?.quickChainWins) || 0
  };
  state.funnyMilestonesClaimed = Array.isArray(parsed.funnyMilestonesClaimed) ? parsed.funnyMilestonesClaimed : [];

  state.lat = null;
  state.lon = null;
  state.hasRealGps = false;
  state.gpsStartedAt = nowTs;
  state.gpsGraceDone = false;

  rotateSeaWeatherIfNeeded(nowTs, false);
  syncDailyTracker(nowTs);
  return true;
}

export function saveProgress() {
  try {
    state.openedRecord = pruneMemoriesSmart(state.openedRecord);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(exportSaveData()));
  } catch (_) {}
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      syncDailyTracker(Date.now());
      return;
    }
    applyLoadedSave(JSON.parse(raw));
  } catch (_) {}
}