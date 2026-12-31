import { CircleDot, Crosshair, Flame, Gamepad2, Goal, type LucideIcon } from "lucide-react";

export interface GameMeta {
  key: string;
  name: string;
  shortName: string;
  glyph: string;
  tagline: string;
  icon: LucideIcon;
  accentHex: string;
  /** Tailwind gradient classes for card artwork */
  artClass: string;
  chipClass: string;
  ringClass: string;
}

export const GAME_META: Record<string, GameMeta> = {
  efootball: {
    key: "efootball",
    name: "eFootball",
    shortName: "eFootball",
    glyph: "EF",
    tagline: "1v1 football · Single match",
    icon: CircleDot,
    accentHex: "#38bdf8",
    artClass: "from-sky-500/35 via-blue-700/20 to-transparent",
    chipClass: "bg-sky-400/12 text-sky-300 border-sky-400/25",
    ringClass: "ring-sky-400/30",
  },
  dls: {
    key: "dls",
    name: "Dream League Soccer",
    shortName: "DLS",
    glyph: "DLS",
    tagline: "1v1 football · Single match",
    icon: Goal,
    accentHex: "#34d399",
    artClass: "from-emerald-400/35 via-teal-700/20 to-transparent",
    chipClass: "bg-emerald-400/12 text-emerald-300 border-emerald-400/25",
    ringClass: "ring-emerald-400/30",
  },
  codm: {
    key: "codm",
    name: "Call of Duty Mobile",
    shortName: "CODM",
    glyph: "COD",
    tagline: "1v1 · Best of 5 rounds",
    icon: Crosshair,
    accentHex: "#fb923c",
    artClass: "from-orange-500/35 via-rose-700/20 to-transparent",
    chipClass: "bg-orange-400/12 text-orange-300 border-orange-400/25",
    ringClass: "ring-orange-400/30",
  },
  freefire: {
    key: "freefire",
    name: "Free Fire",
    shortName: "Free Fire",
    glyph: "FF",
    tagline: "1v1 · First to 3 rounds",
    icon: Flame,
    accentHex: "#facc15",
    artClass: "from-amber-400/35 via-orange-700/20 to-transparent",
    chipClass: "bg-amber-400/12 text-amber-300 border-amber-400/25",
    ringClass: "ring-amber-400/30",
  },
};

const FALLBACK_META: Omit<GameMeta, "key" | "name" | "shortName"> = {
  glyph: "GG",
  tagline: "Competitive 1v1",
  icon: Gamepad2,
  accentHex: "#3d7bff",
  artClass: "from-blue-500/30 via-indigo-700/20 to-transparent",
  chipClass: "bg-blue-400/12 text-blue-300 border-blue-400/25",
  ringClass: "ring-blue-400/30",
};

export function getGameMeta(gameKey: string, name?: string): GameMeta {
  const known = GAME_META[gameKey];
  if (known) {
    return name ? { ...known, name } : known;
  }
  return {
    key: gameKey,
    name: name ?? gameKey,
    shortName: name ?? gameKey,
    ...FALLBACK_META,
    glyph: (name ?? gameKey).slice(0, 2).toUpperCase(),
  };
}
