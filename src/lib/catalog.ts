export type FlagId = "potere" | "ambiente" | "entrambi";

export type PowerId = "fuoco" | "ghiaccio" | "fulmine" | "ombra" | "luce";

export type PlaceId = "vulcano" | "ghiacciaio" | "foresta" | "citta" | "spazio";

export type GestureId =
  | "arms_up"
  | "arms_wide"
  | "hands_chest"
  | "right_hand_up"
  | "hands_forward";

export interface FlagDefinition {
  id: FlagId;
  label: string;
  subtitle: string;
  route: string;
  accentHex: string;
  glowRgba: string;
  gradient: string;
}

export interface PowerDefinition {
  id: PowerId;
  name: string;
  epithet: string;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  ringStyle: string;
  frequencyHz: string;
  intensity: number;
}

export interface PlaceDefinition {
  id: PlaceId;
  name: string;
  realm: string;
  description: string;
  atmosphere: string;
  gestureId: GestureId;
  gestureLabel: string;
  gestureInstruction: string;
  primaryHex: string;
  secondaryHex: string;
  bgGradient: string;
}

export const FLAGS: FlagDefinition[] = [
  {
    id: "potere",
    label: "Potere",
    subtitle: "Nucleo Yoyo & Cerchi Olografici",
    route: "/potere",
    accentHex: "#38bdf8",
    glowRgba: "rgba(56, 189, 248, 0.45)",
    gradient: "from-sky-400 via-cyan-300 to-blue-600",
  },
  {
    id: "ambiente",
    label: "Ambiente",
    subtitle: "Varchi & Teletrasporto Gestuale",
    route: "/ambiente",
    accentHex: "#34d399",
    glowRgba: "rgba(52, 211, 153, 0.45)",
    gradient: "from-emerald-400 via-teal-300 to-cyan-600",
  },
  {
    id: "entrambi",
    label: "Entrambi",
    subtitle: "Fusione Aura + Reame",
    route: "/entrambi",
    accentHex: "#c084fc",
    glowRgba: "rgba(192, 132, 252, 0.48)",
    gradient: "from-fuchsia-400 via-purple-400 to-indigo-600",
  },
];

export const POWERS: PowerDefinition[] = [
  {
    id: "fuoco",
    name: "Fuoco",
    epithet: "Fiamma Solare",
    description:
      "Plasma incandescente che avvolge i polsi in scie termiche ad alta energia.",
    primaryHex: "#f97316",
    secondaryHex: "#ef4444",
    glowRgba: "rgba(249, 115, 22, 0.55)",
    ringStyle: "border-orange-400/80 shadow-[0_0_24px_rgba(249,115,22,0.55)]",
    frequencyHz: "528 Hz",
    intensity: 94,
  },
  {
    id: "ghiaccio",
    name: "Ghiaccio",
    epithet: "Zero Assoluto",
    description:
      "Cristalli olografici criogenici che rallentano la luce attorno al corpo.",
    primaryHex: "#38bdf8",
    secondaryHex: "#818cf8",
    glowRgba: "rgba(56, 189, 248, 0.55)",
    ringStyle: "border-sky-300/80 shadow-[0_0_24px_rgba(56,189,248,0.55)]",
    frequencyHz: "432 Hz",
    intensity: 88,
  },
  {
    id: "fulmine",
    name: "Fulmine",
    epithet: "Arco Voltaico",
    description:
      "Scariche elettromagnetiche istantanee sincronizzate con ogni scatto articolare.",
    primaryHex: "#facc15",
    secondaryHex: "#38bdf8",
    glowRgba: "rgba(250, 204, 21, 0.55)",
    ringStyle: "border-yellow-300/80 shadow-[0_0_24px_rgba(250,204,21,0.55)]",
    frequencyHz: "741 Hz",
    intensity: 97,
  },
  {
    id: "ombra",
    name: "Ombra",
    epithet: "Vuoto Quantistico",
    description:
      "Materia oscura fotonica che distorce lo spazio attorno alle mani.",
    primaryHex: "#a855f7",
    secondaryHex: "#312e81",
    glowRgba: "rgba(168, 85, 247, 0.55)",
    ringStyle: "border-purple-400/80 shadow-[0_0_24px_rgba(168,85,247,0.55)]",
    frequencyHz: "396 Hz",
    intensity: 91,
  },
  {
    id: "luce",
    name: "Luce",
    epithet: "Prisma Astrale",
    description:
      "Raggi coerenti dorati che illuminano la griglia dimensionale in tempo reale.",
    primaryHex: "#fef08a",
    secondaryHex: "#f472b6",
    glowRgba: "rgba(254, 240, 138, 0.55)",
    ringStyle: "border-amber-200/80 shadow-[0_0_24px_rgba(254,240,138,0.55)]",
    frequencyHz: "963 Hz",
    intensity: 99,
  },
];

export const PLACES: PlaceDefinition[] = [
  {
    id: "vulcano",
    name: "Vulcano",
    realm: "Caldera di Ossidiana",
    description:
      "Fiumi di magma luminoso sotto un cielo carico di cenere olografica.",
    atmosphere: "920 °C • Pressione alta • Tempesta termica",
    gestureId: "arms_up",
    gestureLabel: "Braccia alzate",
    gestureInstruction:
      "Alza entrambe le braccia sopra le spalle e mantieni la posizione per 1 secondo.",
    primaryHex: "#fb923c",
    secondaryHex: "#991b1b",
    bgGradient:
      "radial-gradient(circle at 50% 80%, rgba(234,88,12,0.38), rgba(127,29,29,0.25) 45%, rgba(6,8,15,0.95) 85%)",
  },
  {
    id: "ghiacciaio",
    name: "Ghiacciaio",
    realm: "Abisso Boreale",
    description:
      "Cattedrali di ghiaccio traslucido attraversate da aurore ciano.",
    atmosphere: "-48 °C • Rifrazione cristallina • Vento polare",
    gestureId: "arms_wide",
    gestureLabel: "Braccia aperte",
    gestureInstruction:
      "Apri entrambe le braccia lateralmente a croce e mantieni per 1 secondo.",
    primaryHex: "#38bdf8",
    secondaryHex: "#1d4ed8",
    bgGradient:
      "radial-gradient(circle at 50% 25%, rgba(56,189,248,0.34), rgba(30,58,138,0.28) 45%, rgba(6,8,15,0.95) 85%)",
  },
  {
    id: "foresta",
    name: "Foresta",
    realm: "Santuario Bioluminescente",
    description:
      "Alberi monumentali percorsi da vene smeraldo e spore fluttuanti.",
    atmosphere: "18 °C • Umidità 84% • Risonanza organica",
    gestureId: "hands_chest",
    gestureLabel: "Mani sul petto",
    gestureInstruction:
      "Porta entrambe le mani vicino al centro del petto e mantieni per 1 secondo.",
    primaryHex: "#34d399",
    secondaryHex: "#065f46",
    bgGradient:
      "radial-gradient(circle at 50% 70%, rgba(16,185,129,0.34), rgba(6,78,59,0.28) 45%, rgba(6,8,15,0.95) 85%)",
  },
  {
    id: "citta",
    name: "Città",
    realm: "Metropoli Neon 2099",
    description:
      "Grattacieli olografici sospesi nella pioggia elettrica della notte.",
    atmosphere: "21 °C • Rete neurale attiva • Pioggia acida",
    gestureId: "right_hand_up",
    gestureLabel: "Mano destra alzata",
    gestureInstruction:
      "Alza la mano destra sopra la spalla tenendo la sinistra abbassata per 1 secondo.",
    primaryHex: "#f472b6",
    secondaryHex: "#4338ca",
    bgGradient:
      "radial-gradient(circle at 50% 35%, rgba(244,114,182,0.3), rgba(67,56,202,0.3) 45%, rgba(6,8,15,0.95) 85%)",
  },
  {
    id: "spazio",
    name: "Spazio",
    realm: "Orizzonte degli Eventi",
    description:
      "Orbita profonda tra nebulose viola e anelli gravitazionali luminosi.",
    atmosphere: "0 G • Vuoto cosmico • Singolarità stabile",
    gestureId: "hands_forward",
    gestureLabel: "Mani in avanti",
    gestureInstruction:
      "Estendi le mani davanti a te all'altezza delle spalle verso la camera per 1 secondo.",
    primaryHex: "#c084fc",
    secondaryHex: "#1e1b4b",
    bgGradient:
      "radial-gradient(circle at 50% 45%, rgba(192,132,252,0.35), rgba(30,27,75,0.38) 48%, rgba(4,6,14,0.97) 88%)",
  },
];

export function getFlagById(id: FlagId): FlagDefinition {
  return FLAGS.find((f) => f.id === id) ?? FLAGS[0];
}

export function getPowerById(id: string | null | undefined): PowerDefinition | null {
  if (!id) return null;
  return POWERS.find((p) => p.id === id.toLowerCase()) ?? null;
}

export function getPlaceById(id: string | null | undefined): PlaceDefinition | null {
  if (!id) return null;
  return PLACES.find((p) => p.id === id.toLowerCase()) ?? null;
}

export function isValidPower(id: string): id is PowerId {
  return POWERS.some((p) => p.id === id.toLowerCase());
}

export function isValidPlace(id: string): id is PlaceId {
  return PLACES.some((p) => p.id === id.toLowerCase());
}
