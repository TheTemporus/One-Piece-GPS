export const STORAGE_KEY = "grand_line_go_save_v14";
export const POI_CACHE_KEY = "grand_line_go_poi_cache_v1";
export const BASE_RADIUS_METERS = 35;
export const AUTO_SPAWN_INTERVAL_MS = 5 * 60 * 1000;
export const MAX_ACTIVE_NODES = 16;
export const MAX_MEMORY_BASE = 250;
export const MAX_TERRITORIES = 500;
export const POI_MATCH_METERS = 180;
export const SUPPLY_COOLDOWN_MS = 15 * 60 * 1000;
export const WEATHER_ROTATION_MS = 15 * 60 * 1000;
export const DICE_COOLDOWN_MS = 30 * 60 * 1000;
export const AMBUSH_COOLDOWN_MS = 3 * 60 * 1000;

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
  { level: 1, minScore: 3, title: "Corsario de la Ruta", bounty: 45000000, lootMult: 1.12, diffBonus: 1, penaltyMult: 1.15, emoji: "🏴‍☠️" },
  { level: 2, minScore: 7, title: "Amenaza de la Marina", bounty: 120000000, lootMult: 1.24, diffBonus: 2, penaltyMult: 1.32, emoji: "⚔️" },
  { level: 3, minScore: 12, title: "Supernova del Grand Line", bounty: 320000000, lootMult: 1.38, diffBonus: 3, penaltyMult: 1.52, emoji: "🔥" },
  { level: 4, minScore: 20, title: "Emperador en Solitario", bounty: 850000000, lootMult: 1.55, diffBonus: 4, penaltyMult: 1.75, emoji: "👑" }
];

export const CREW_DEX_POOL = [
  { id: "luffy_spark", name: "Espíritu del Sombrero de Paja", role: "Capitán", rarity: "Raro", emoji: "👒", perkText: "+4% Berries en cofres" },
  { id: "zoro_blade", name: "Espadachín de Tres Sables", role: "Combate", rarity: "Épico", emoji: "🗡️", perkText: "+8% Berries en enemigos" },
  { id: "nami_log", name: "Navegante de Tormentas", role: "Log Pose", rarity: "Raro", emoji: "🍊", perkText: "+4 m de radio base" },
  { id: "sanji_sake", name: "Cocinero del All Blue", role: "Suministros", rarity: "Raro", emoji: "🍳", perkText: "+15 Berries en faros ⚓" },
  { id: "chopper_herb", name: "Médico de la Tripulación", role: "Defensa", rarity: "Común", emoji: "🩺", perkText: "-10% penalización al caer" },
  { id: "robin_poneglyph", name: "Arqueóloga de Poneglyphs", role: "Cadenas", rarity: "Épico", emoji: "📜", perkText: "+25 Berries en pasos de cadena" },
  { id: "franky_ship", name: "Carpintero del Thousand Sunny", role: "Territorios", rarity: "Raro", emoji: "🔧", perkText: "+8 Berries por territorio en tributo" },
  { id: "brook_soul", name: "Músico del Sake de Binks", role: "Racha", rarity: "Épico", emoji: "🎻", perkText: "+2% botín por racha actual" },
  { id: "jinbe_sea", name: "Timonel del Gran Mar", role: "Clima", rarity: "Legendario", emoji: "🦈", perkText: "+5% botín bajo cualquier clima" },
  { id: "sunny_figure", name: "Mascarón del León Dorado", role: "Emblema", rarity: "Legendario", emoji: "🦁", perkText: "+6% botín global adicional" }
];

export const ENDGAME_GOALS = [
  {
    id: "eg_emperador",
    title: "Coronación de Emperador",
    desc: "Alcanza 20 puntos de Wanted (Emperador en Solitario)",
    metric: "wantedScore",
    target: 20,
    rewardBerries: 320
  },
  {
    id: "eg_compendio",
    title: "Tripulación Completa del Nuevo Mundo",
    desc: "Captura los 10 emblemas del Compendio",
    metric: "crewCount",
    target: CREW_DEX_POOL.length,
    rewardBerries: 380
  },
  {
    id: "eg_imperio",
    title: "Señor de las Caletas y Bastiones",
    desc: "Conquista 8 territorios en tu travesía",
    metric: "territoriesCount",
    target: 8,
    rewardBerries: 340
  },
  {
    id: "eg_cadenas",
    title: "Cazatesoros de Laugh Tale",
    desc: "Completa 5 búsquedas del tesoro en cadena",
    metric: "chainsCompleted",
    target: 5,
    rewardBerries: 420
  },
  {
    id: "eg_fortuna",
    title: "Tesoro del Rey Pirata",
    desc: "Acumula 5.000 Berries en tu caja",
    metric: "berries",
    target: 5000,
    rewardBerries: 500
  }
];

export const ITEM_CATALOG = {
  shield: {
    id: "shield",
    name: "Escudo de Tripulación",
    emoji: "🛡️",
    desc: "Anula derrotas en minijuegos, trampas o emboscadas.",
    usable: false
  },
  magnet: {
    id: "magnet",
    name: "Imán de Tesoros",
    emoji: "🧲",
    desc: "Aumenta +35 m el radio de alcance durante 3 encuentros.",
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
    desc: "Bufo caro: mantén pulsado un punto del mapa (radio de 95 m) y recoge tesoros dentro de ese radio.",
    usable: true
  },
  frenzy_lure: {
    id: "frenzy_lure",
    name: "Cebo de Marea Salvaje",
    emoji: "🍖",
    desc: "Bufo caro: invoca +4 encuentros extra y sube +20% el botín en los próximos 2 combates/cofres.",
    usable: true
  }
};

export const SHOP_ITEMS = [
  {
    id: "buy_shield",
    name: "Escudo de Tripulación",
    emoji: "🛡️",
    category: "consumable",
    price: 250,
    desc: "Te salva de perder Berries o racha si fallas un minijuego.",
    type: "item",
    itemId: "shield"
  },
  {
    id: "buy_magnet",
    name: "Imán de Tesoros",
    emoji: "🧲",
    category: "consumable",
    price: 300,
    desc: "+35 m de alcance para cofres y enemigos (3 usos).",
    type: "item",
    itemId: "magnet"
  },
  {
    id: "buy_rum",
    name: "Barril de Sake de Binks",
    emoji: "🍶",
    category: "consumable",
    price: 420,
    desc: "x2 Berries en los siguientes 2 encuentros ganados.",
    type: "item",
    itemId: "rum"
  },
  {
    id: "buy_local_radar",
    name: "Radar Local de Caleta (Bufo)",
    emoji: "📡",
    category: "consumable",
    price: 950,
    desc: "Bufo original y caro: mantén pulsado un punto del mapa (95 m) y recoge tesoros cercanos.",
    type: "item",
    itemId: "local_radar"
  },
  {
    id: "buy_frenzy_lure",
    name: "Cebo de Marea Salvaje (Bufo)",
    emoji: "🍖",
    category: "consumable",
    price: 1100,
    desc: "Bufo original y caro: +4 encuentros y +20% Berries en 2 victorias.",
    type: "item",
    itemId: "frenzy_lure"
  },
  {
    id: "spawn_gold",
    name: "Llamada de Cofre de Oro",
    emoji: "👑",
    category: "route",
    price: 500,
    desc: "Hace aparecer un Cofre de Oro cerca de tu posición.",
    type: "gold_chest"
  },
  {
    id: "reset_post_cd",
    name: "Soborno en Faro Cercano",
    emoji: "⚓",
    category: "route",
    price: 180,
    desc: "Quita el enfriamiento del puesto de suministros más cercano.",
    type: "reset_post"
  },
  {
    id: "upgrade_loot",
    name: "Mejora: Botín de Capitán",
    emoji: "⚓",
    category: "upgrade",
    price: 850,
    desc: "Sube +15% permanente los Berries ganados (hasta +45%).",
    type: "loot_upgrade"
  },
  {
    id: "crew_mystery_box",
    name: "Caja Misteriosa de Tripulación",
    emoji: "🎁",
    category: "upgrade",
    price: 650,
    desc: "Busca un emblema del Compendio o da +120 Berries si ya los tienes todos.",
    type: "crew_box"
  }
];

export const ENEMY_TEMPLATES = [
  { name: "Buggy el Payaso", emoji: "🤡", mult: 3.2, penalty: 85 },
  { name: "Patrulla de la Marina", emoji: "⚓", mult: 3.8, penalty: 100 },
  { name: "Banda de Arlong", emoji: "🦈", mult: 4.6, penalty: 125 },
  { name: "Cazarrecompensas Baroque", emoji: "🕶️", mult: 5.2, penalty: 140 },
  { name: "Piratas de Krieg", emoji: "🛡️", mult: 4.1, penalty: 110 },
  { name: "Banda de Bellamy", emoji: "💫", mult: 4.4, penalty: 118 },
  { name: "Familia Franky", emoji: "🔧", mult: 4.8, penalty: 130 },
  { name: "Piratas de Thriller Bark", emoji: "👻", mult: 5.5, penalty: 148 },
  { name: "Piratas de Kid", emoji: "🧲", mult: 5.8, penalty: 156 },
  { name: "Piratas de Heart", emoji: "🩺", mult: 5.4, penalty: 145 },
  { name: "Piratas de Kuja", emoji: "🐍", mult: 5.7, penalty: 152 },
  { name: "Banda de Kurohige", emoji: "🌑", mult: 6.4, penalty: 175 }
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
  { id: "m_open_3", title: "Saqueador de Rutas", desc: "Completa 3 encuentros hoy", target: 3, rewardBerries: 85, metric: "openedCount" },
  { id: "m_enemy_2", title: "Cazapiratas y Marinos", desc: "Gana 2 combates contra enemigos hoy", target: 2, rewardBerries: 110, metric: "enemiesWonCount" },
  { id: "m_gold_1", title: "Fiebre del Oro", desc: "Abre 1 Cofre de Oro o Maldito hoy", target: 1, rewardBerries: 120, metric: "goldOpenedCount" },
  { id: "m_streak_3", title: "Racha Sin Miedo", desc: "Alcanza una racha de 3 victorias hoy", target: 3, rewardBerries: 95, metric: "streakCount" },
  { id: "m_terr_1", title: "Bandera en la Costa", desc: "Conquista o refuerza 1 territorio hoy", target: 1, rewardBerries: 90, metric: "territoriesClaimedToday" },
  { id: "m_post_2", title: "Avituallamiento en Faro", desc: "Gira 2 paradas de suministro hoy", target: 2, rewardBerries: 75, metric: "postsSpunToday" }
];

export function getLocalDayKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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

export const state = {
  lat: 39.0465,
  lon: -1.5889,
  accuracy: null,
  bestAccuracy: null,
  hasRealGps: false,
  gpsWarningText: "",
  deviceHeading: null,
  compassActive: false,
  berries: 300,
  openedCount: 0,
  enemiesWonCount: 0,
  streakCount: 0,
  bestStreak: 0,
  bestSingleLoot: 0,
  allInStake: 0,
  wantedScore: 0,
  lootBonusPct: 0,
  magnetCharges: 0,
  doubleLootCharges: 0,
  frenzyCharges: 0,
  localRadarActiveUntil: 0,
  localRadarCenter: null,
  localRadarRadius: 95,
  inventory: { shield: 1, magnet: 1, rum: 1, local_radar: 0, frenzy_lure: 0 },
  relics: [],
  collectedCrew: [],
  supplyPosts: [],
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
  busterCallUntil: 0,
  busterCallWonCount: 0,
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
  secretEggsFound: []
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
  { id: "fb_open_1", title: "Encargo Exprés del Den Den Mushi", desc: "Resuelve 1 encuentro en menos de 3 minutos", target: 1, reward: 65, durationMs: 3 * 60 * 1000, kind: "any" },
  { id: "fb_enemy_1", title: "Caza Relámpago de la Marina", desc: "Gana 1 combate contra enemigo en 3 minutos", target: 1, reward: 85, durationMs: 3 * 60 * 1000, kind: "enemy" }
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
    const baseReward = 45 + idx * 15;
    return { index: idx, dayNum: idx + 1, dayKey: k, isToday, isPast, claimed, reward: baseReward };
  });
  return { cycleStartKey, dayIndexInCycle, days };
}

export function syncDailyTracker(nowTs = Date.now()) {
  const todayKey = getLocalDayKey(nowTs);
  if (state.dailyRouteDay !== todayKey) {
    state.dailyRouteDay = todayKey;
    state.dailyRoutePoints = [];
  }
  if (state.missionsDayKey !== todayKey) {
    state.missionsDayKey = todayKey;
    state.missions = generateDailyMissionsForDay(todayKey);
  }
  if (!state.sevenDayCycleStart) {
    state.sevenDayCycleStart = todayKey;
  }
  if (!Array.isArray(state.sevenDayClaimedKeys)) {
    state.sevenDayClaimedKeys = [];
  }

  if (!state.lastPlayDay) {
    state.lastPlayDay = todayKey;
    state.daysPlayed = Math.max(1, state.daysPlayed || 1);
    state.dailyStreak = Math.max(1, state.dailyStreak || 1);
    getSevenDayCycleInfo(nowTs);
    return;
  }
  if (state.lastPlayDay === todayKey) {
    getSevenDayCycleInfo(nowTs);
    return;
  }

  const prevMs = dayKeyToLocalMidnightMs(state.lastPlayDay);
  const currMs = dayKeyToLocalMidnightMs(todayKey);
  const diffDays = prevMs !== null && currMs !== null
    ? Math.round((currMs - prevMs) / (24 * 60 * 60 * 1000))
    : 1;

  state.daysPlayed = (state.daysPlayed || 1) + 1;
  state.dailyStreak = diffDays === 1 ? (state.dailyStreak || 0) + 1 : 1;
  state.lastPlayDay = todayKey;
  getSevenDayCycleInfo(nowTs);
}

export function getWantedTier(score = state.wantedScore) {
  let current = WANTED_TIERS[0];
  for (const t of WANTED_TIERS) {
    if (score >= t.minScore) current = t;
  }
  return current;
}

export function getLowerProfileCost(score = state.wantedScore) {
  const cleanScore = Math.max(0, Number(score) || 0);
  return 180 + cleanScore * 65;
}

export function getTerritoryRadiusForLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1);
  return Math.min(135, 36 + (lv - 1) * 11);
}

export function getDevilFruitBonuses(chest = null) {
  const owned = Array.isArray(state.devilFruits) ? state.devilFruits : [];
  if (!owned.length) {
    return {
      lootBonusPct: 0,
      penaltyReductionPct: 0,
      fruitDropBoost: 1.0,
      ownedCount: 0,
      awakenedCount: 0
    };
  }
  const byId = new Map(DEVIL_FRUIT_CATALOG.map(d => [d.id, d]));
  let rawLoot = 0;
  let rawPen = 0;
  let rawDrop = 0;
  let matchBonusPct = 0;
  let awakenedCount = 0;

  const isEnemy = chest?.rarity?.kind === "enemy";
  const sourceId = isEnemy ? "enemy" : chest?.rarity?.id;

  for (const entry of owned) {
    const def = byId.get(entry.id);
    if (!def) continue;
    const isAwakened = Boolean(entry.awakened);
    if (isAwakened) awakenedCount += 1;

    const rarityLoot = def.rarity === "Mítica" ? 1.6 : (def.rarity === "Legendaria" || def.rarity === "Épica" ? 1.1 : 0.75);
    rawLoot += rarityLoot + (isAwakened ? 1.0 : 0);
    rawPen += 1.0 + (isAwakened ? 0.9 : 0);
    rawDrop += 0.015 + (isAwakened ? 0.02 : 0);

    if (sourceId && Array.isArray(def.sources) && def.sources.includes(sourceId)) {
      matchBonusPct += isAwakened ? 1.8 : 0.9;
    }
  }

  const scaledLoot = rawLoot <= 16 ? rawLoot * 0.8 : 12.8 + (rawLoot - 16) * 0.5;
  const totalLootPct = Math.min(36, Math.round((scaledLoot + Math.min(7, matchBonusPct * 0.7)) * 10) / 10);
  const penaltyReductionPct = Math.min(22, Math.round(rawPen * 0.75 * 10) / 10);
  const fruitDropBoost = Math.min(1.5, Math.round((1.0 + rawDrop * 0.7) * 100) / 100);

  return {
    lootBonusPct: totalLootPct,
    penaltyReductionPct,
    fruitDropBoost,
    ownedCount: owned.length,
    awakenedCount
  };
}

export function getRelicBonuses(chest = null) {
  const owned = Array.isArray(state.relics) ? state.relics : [];
  if (!owned.length) {
    return {
      lootBonusPct: 0,
      penaltyReductionPct: 0,
      radiusBonus: 0,
      postBonus: 0,
      chainBonus: 0,
      diceSecReduction: 0,
      ownedCount: 0
    };
  }
  const byId = new Map(RELIC_CATALOG.map(r => [r.id, r]));
  const isEnemy = chest?.rarity?.kind === "enemy";
  let lootBonusPct = 0;
  let penaltyReductionPct = 0;
  let radiusBonus = 0;
  let postBonus = 0;
  let chainBonus = 0;
  let diceSecReduction = 0;
  const uniqueIds = new Set();

  for (const item of owned) {
    const id = typeof item === "string" ? RELIC_CATALOG.find(r => r.name === item)?.id : item?.id;
    const def = id ? byId.get(id) : null;
    if (!def) continue;
    uniqueIds.add(def.id);
    const count = typeof item === "object" && item?.count ? item.count : 1;
    const stackMult = 1 + Math.min(2, (count - 1) * 0.25);

    const weatherMatches = !Array.isArray(def.weatherIds) || def.weatherIds.includes(state.weatherId);
    if (weatherMatches) {
      lootBonusPct += (def.lootPct || 0) * stackMult;
    }
    if (isEnemy && def.enemyOnlyPct) {
      lootBonusPct += def.enemyOnlyPct * stackMult;
    }
    penaltyReductionPct += (def.penPct || 0) * stackMult;
    radiusBonus += def.radiusBonus || 0;
    postBonus += Math.round((def.postBonus || 0) * stackMult);
    chainBonus += Math.round((def.chainBonus || 0) * stackMult);
    diceSecReduction += def.diceSecReduction || 0;
  }

  return {
    lootBonusPct: Math.min(24, Math.round(lootBonusPct * 10) / 10),
    penaltyReductionPct: Math.min(12, Math.round(penaltyReductionPct * 10) / 10),
    radiusBonus: Math.min(5, radiusBonus),
    postBonus,
    chainBonus,
    diceSecReduction: Math.min(12, diceSecReduction),
    ownedCount: uniqueIds.size
  };
}

export function getEquippedTitleObj() {
  const found = UNIFIED_TITLES_AND_ACHIEVEMENTS.find(t => t.id === state.equippedTitleId);
  if (found && found.check(state)) return found;
  return UNIFIED_TITLES_AND_ACHIEVEMENTS[0];
}

export function getActivePointerStyle() {
  return GPS_POINTER_STYLES.find(p => p.id === state.pointerStyleId) || GPS_POINTER_STYLES[0];
}

export function getTerritoryReachBonus(lat = state.lat, lon = state.lon) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const inside = (state.territories || []).some(t => {
    if (typeof t.lat !== "number" || typeof t.lon !== "number") return false;
    const dLat = toRad(t.lat - lat);
    const dLon = toRad(t.lon - lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(t.lat)) * Math.sin(dLon / 2) ** 2;
    const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return dist <= (t.radius || getTerritoryRadiusForLevel(t.level || 1));
  });
  return inside ? 22 : 0;
}

export function getActiveOpenRadius() {
  const weather = SEA_WEATHER_EVENTS.find(w => w.id === state.weatherId) || SEA_WEATHER_EVENTS[0];
  const namiBonus = hasCrewPerk("nami_log") ? 4 : 0;
  const relicBonus = getRelicBonuses().radiusBonus || 0;
  const territoryBonus = getTerritoryReachBonus(state.lat, state.lon);
  return Math.max(
    15,
    BASE_RADIUS_METERS +
      (state.magnetCharges > 0 ? 35 : 0) +
      (weather.bonusRadius || 0) +
      namiBonus +
      relicBonus +
      territoryBonus
  );
}

export function exportSaveData() {
  return {
    version: 14,
    berries: state.berries,
    openedCount: state.openedCount,
    enemiesWonCount: state.enemiesWonCount,
    streakCount: state.streakCount,
    bestStreak: state.bestStreak,
    bestSingleLoot: state.bestSingleLoot,
    wantedScore: state.wantedScore,
    chainsCompleted: state.chainsCompleted,
    lastTreasureChainDay: state.lastTreasureChainDay || null,
    lootBonusPct: state.lootBonusPct,
    magnetCharges: state.magnetCharges,
    doubleLootCharges: state.doubleLootCharges,
    frenzyCharges: state.frenzyCharges || 0,
    inventory: state.inventory,
    relics: state.relics,
    collectedCrew: state.collectedCrew,
    supplyPosts: state.supplyPosts,
    claimedEndgameIds: state.claimedEndgameIds,
    daysPlayed: state.daysPlayed,
    dailyStreak: state.dailyStreak,
    lastPlayDay: state.lastPlayDay,
    missionsDayKey: state.missionsDayKey || getLocalDayKey(),
    sevenDayCycleStart: state.sevenDayCycleStart || getLocalDayKey(),
    sevenDayClaimedKeys: Array.isArray(state.sevenDayClaimedKeys) ? state.sevenDayClaimedKeys : [],
    dailyBonusClaimedDay: state.dailyBonusClaimedDay,
    missions: state.missions,
    territories: state.territories,
    openedRecord: state.openedRecord,
    dailyRoutePoints: Array.isArray(state.dailyRoutePoints) ? state.dailyRoutePoints : [],
    dailyRouteDay: state.dailyRouteDay || getLocalDayKey(),
    showDailyRoute: typeof state.showDailyRoute === "boolean" ? state.showDailyRoute : true,
    nodeFilter: state.nodeFilter,
    snapToOsm: state.snapToOsm,
    filterPoorGps: state.filterPoorGps,
    smoothMarker: state.smoothMarker,
    followCamera: state.followCamera,
    autoRespawn: state.autoRespawn,
    autoWeather: state.autoWeather,
    lastWeatherChangeAt: state.lastWeatherChangeAt,
    soundFeedback: state.soundFeedback,
    radiusMeters: state.radiusMeters,
    logPoseMode: state.logPoseMode,
    weatherId: state.weatherId,
    customLandmarks: state.customLandmarks,
    visitedPlaces: state.visitedPlaces,
    devilFruits: state.devilFruits,
    sakeSipCount: state.sakeSipCount,
    allInStreakCount: state.allInStreakCount,
    busterCallUntil: state.busterCallUntil,
    busterCallWonCount: state.busterCallWonCount,
    flashBounty: state.flashBounty,
    flashBountyDoneCount: state.flashBountyDoneCount,
    unlockedFunnyIds: state.unlockedFunnyIds,
    equippedTitleId: state.equippedTitleId || "ut_grumete",
    pointerStyleId: state.pointerStyleId || "compass_gold",
    unlockedPointerIds: Array.isArray(state.unlockedPointerIds) && state.unlockedPointerIds.length ? state.unlockedPointerIds : ["compass_gold"],
    lastEasterKey: state.lastEasterKey || null,
    lastDiceRollAt: state.lastDiceRollAt || 0,
    lastAmbushAt: state.lastAmbushAt || 0,
    ambushesWonCount: state.ambushesWonCount || 0,
    secretEggsFound: Array.isArray(state.secretEggsFound) ? state.secretEggsFound : []
  };
}

export function applyLoadedSave(p) {
  if (!p || typeof p !== "object") return false;
  if (typeof p.berries === "number") state.berries = p.berries;
  if (typeof p.openedCount === "number") state.openedCount = p.openedCount;
  if (typeof p.enemiesWonCount === "number") state.enemiesWonCount = p.enemiesWonCount;
  if (typeof p.streakCount === "number") state.streakCount = p.streakCount;
  if (typeof p.bestStreak === "number") state.bestStreak = p.bestStreak;
  if (typeof p.bestSingleLoot === "number") state.bestSingleLoot = p.bestSingleLoot;
  if (typeof p.wantedScore === "number") state.wantedScore = p.wantedScore;
  if (typeof p.chainsCompleted === "number") state.chainsCompleted = p.chainsCompleted;
  if (typeof p.lastTreasureChainDay === "string" || p.lastTreasureChainDay === null) {
    state.lastTreasureChainDay = p.lastTreasureChainDay;
  }
  if (typeof p.lootBonusPct === "number") state.lootBonusPct = p.lootBonusPct;
  if (typeof p.magnetCharges === "number") state.magnetCharges = p.magnetCharges;
  if (typeof p.doubleLootCharges === "number") state.doubleLootCharges = p.doubleLootCharges;
  if (typeof p.frenzyCharges === "number") state.frenzyCharges = p.frenzyCharges;
  if (p.inventory && typeof p.inventory === "object") {
    const mergedInv = { shield: 0, magnet: 0, rum: 0, local_radar: 0, frenzy_lure: 0, ...p.inventory };
    if (typeof p.inventory.magnet === "number" && typeof p.magnetCharges !== "number") {
      mergedInv.magnet = p.inventory.magnet;
    }
    state.inventory = mergedInv;
  }
  if (Array.isArray(p.relics)) state.relics = p.relics;
  if (Array.isArray(p.collectedCrew)) state.collectedCrew = p.collectedCrew;
  if (Array.isArray(p.supplyPosts)) state.supplyPosts = p.supplyPosts;
  if (Array.isArray(p.claimedEndgameIds)) state.claimedEndgameIds = p.claimedEndgameIds;
  if (typeof p.daysPlayed === "number") state.daysPlayed = p.daysPlayed;
  if (typeof p.dailyStreak === "number") state.dailyStreak = p.dailyStreak;
  if (typeof p.lastPlayDay === "string") state.lastPlayDay = p.lastPlayDay;
  if (typeof p.missionsDayKey === "string") state.missionsDayKey = p.missionsDayKey;
  if (typeof p.sevenDayCycleStart === "string") state.sevenDayCycleStart = p.sevenDayCycleStart;
  if (Array.isArray(p.sevenDayClaimedKeys)) state.sevenDayClaimedKeys = p.sevenDayClaimedKeys;
  if (typeof p.dailyBonusClaimedDay === "string" || p.dailyBonusClaimedDay === null) {
    state.dailyBonusClaimedDay = p.dailyBonusClaimedDay;
  }
  if (Array.isArray(p.missions)) state.missions = p.missions;
  if (Array.isArray(p.territories)) {
    state.territories = p.territories.map(t => ({
      ...t,
      customName: typeof t.customName === "string" ? t.customName : "",
      pendingInvestment: typeof t.pendingInvestment === "number" ? t.pendingInvestment : 0,
      lastTributeDay: typeof t.lastTributeDay === "string" ? t.lastTributeDay : null
    }));
  }
  if (Array.isArray(p.openedRecord)) state.openedRecord = p.openedRecord;
  if (Array.isArray(p.dailyRoutePoints)) state.dailyRoutePoints = p.dailyRoutePoints;
  if (typeof p.dailyRouteDay === "string") state.dailyRouteDay = p.dailyRouteDay;
  if (typeof p.showDailyRoute === "boolean") state.showDailyRoute = p.showDailyRoute;
  if (typeof p.nodeFilter === "string") state.nodeFilter = p.nodeFilter;
  if (typeof p.snapToOsm === "boolean") state.snapToOsm = p.snapToOsm;
  if (typeof p.filterPoorGps === "boolean") state.filterPoorGps = p.filterPoorGps;
  if (typeof p.smoothMarker === "boolean") state.smoothMarker = p.smoothMarker;
  if (typeof p.followCamera === "boolean") state.followCamera = p.followCamera;
  if (typeof p.autoRespawn === "boolean") state.autoRespawn = p.autoRespawn;
  if (typeof p.autoWeather === "boolean") state.autoWeather = p.autoWeather;
  if (typeof p.lastWeatherChangeAt === "number") state.lastWeatherChangeAt = p.lastWeatherChangeAt;
  if (typeof p.soundFeedback === "boolean") state.soundFeedback = p.soundFeedback;
  if (typeof p.radiusMeters === "number") state.radiusMeters = p.radiusMeters;
  if (typeof p.logPoseMode === "string") state.logPoseMode = p.logPoseMode;
  if (typeof p.weatherId === "string" && SEA_WEATHER_EVENTS.some(w => w.id === p.weatherId)) {
    state.weatherId = p.weatherId;
  }
  if (Array.isArray(p.customLandmarks)) state.customLandmarks = p.customLandmarks;
  if (Array.isArray(p.visitedPlaces)) state.visitedPlaces = p.visitedPlaces;
  if (Array.isArray(p.devilFruits)) state.devilFruits = p.devilFruits;
  if (typeof p.sakeSipCount === "number") state.sakeSipCount = p.sakeSipCount;
  if (typeof p.allInStreakCount === "number") state.allInStreakCount = p.allInStreakCount;
  if (typeof p.busterCallUntil === "number") state.busterCallUntil = p.busterCallUntil;
  if (typeof p.busterCallWonCount === "number") state.busterCallWonCount = p.busterCallWonCount;
  if (p.flashBounty && typeof p.flashBounty === "object") state.flashBounty = p.flashBounty;
  if (typeof p.flashBountyDoneCount === "number") state.flashBountyDoneCount = p.flashBountyDoneCount;
  if (Array.isArray(p.unlockedFunnyIds)) state.unlockedFunnyIds = p.unlockedFunnyIds;
  if (typeof p.equippedTitleId === "string") state.equippedTitleId = p.equippedTitleId;
  if (typeof p.pointerStyleId === "string") state.pointerStyleId = p.pointerStyleId;
  if (Array.isArray(p.unlockedPointerIds) && p.unlockedPointerIds.length) state.unlockedPointerIds = Array.from(new Set(["compass_gold", ...p.unlockedPointerIds]));
  if (typeof p.lastEasterKey === "string" || p.lastEasterKey === null) state.lastEasterKey = p.lastEasterKey;
  if (typeof p.lastDiceRollAt === "number") state.lastDiceRollAt = p.lastDiceRollAt;
  if (typeof p.lastAmbushAt === "number") state.lastAmbushAt = p.lastAmbushAt;
  if (typeof p.ambushesWonCount === "number") state.ambushesWonCount = p.ambushesWonCount;
  if (Array.isArray(p.secretEggsFound)) state.secretEggsFound = Array.from(new Set(p.secretEggsFound));
  state.bestStreak = Math.max(state.bestStreak || 0, state.streakCount || 0);
  syncDailyTracker();
  rotateSeaWeatherIfNeeded();
  return true;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) applyLoadedSave(JSON.parse(raw));
    else syncDailyTracker();
  } catch (_) {
    syncDailyTracker();
  }
}

export function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exportSaveData()));
}

export function pruneMemoriesSmart(list) {
  const protectedItems = list.filter(item => Boolean(item.pinned || item.highlight));
  const normalItems = list.filter(item => !item.pinned && !item.highlight);
  const allowedNormal = Math.max(0, MAX_MEMORY_BASE - protectedItems.length);
  const keptNormal = normalItems.slice(0, allowedNormal);
  const keptSet = new Set([...protectedItems, ...keptNormal]);
  return list.filter(item => keptSet.has(item));
}
