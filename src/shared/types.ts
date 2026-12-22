// Domain types shared by every layer. Runtime checks for untrusted copies of these shapes
// (messages, storage, import files) live in ./validate.ts.

export type DayKey = string; // 'YYYY-MM-DD' in the user's local time zone

export type ScoringKind = 'guesses' | 'points' | 'time' | 'mistakes' | 'hints' | 'check';
export type Better = 'lower' | 'higher';

export interface Scoring {
  kind: ScoringKind;
  better: Better;
  /** Highest possible score (guesses out of N, points cap); null when unbounded. */
  max: number | null;
  /** What a fail counts as in averages (e.g. Wordle X = 7); null when the game can't be failed. */
  failValue: number | null;
}

export interface GlobalAverage {
  value: number;
  label: string;
  /** URL of the published figure. */
  source: string;
}

export interface Game {
  id: string;
  name: string;
  short: string;
  url: string;
  /** Hostnames whose pages may report this game's shares. Empty for custom games. */
  hosts: string[];
  color: string;
  scoring: Scoring;
  globalAvg: GlobalAverage | null;
  custom?: true;
  /** Custom games only: the badge drawn for the game (an uploaded picture, if any, wins). */
  icon?: CustomIcon;
}

/** Built-in symbols a custom game can wear (drawn in src/ui/components/glyphs.tsx). */
export const GLYPHS = [
  'star',
  'heart',
  'bolt',
  'music',
  'ball',
  'knight',
  'puzzle',
  'globe',
  'book',
  'film',
  'flag',
  'controller',
  'crown',
  'dice',
  'leaf',
  'rocket',
  'brain',
  'pencil',
  'camera',
  'pin',
  'clock',
  'trophy',
  'cat',
  'sparkle',
] as const;
export type GlyphId = (typeof GLYPHS)[number];

export interface CustomIcon {
  /** null shows the game's initials. */
  glyph: GlyphId | null;
  /** Badge colour, '#rrggbb'. */
  color: string;
}

/** What a parser extracts from share text. */
export interface Parsed {
  gameId: string;
  puzzleId: string;
  /** The puzzle's own date when derivable; otherwise the capture day is used. */
  dayKey: DayKey | null;
  /** null only when failed, or for check-off games. */
  score: number | null;
  failed: boolean;
  display: string;
  hard?: boolean;
}

export type ResultSource = 'auto' | 'paste' | 'manual';

export interface Result {
  id: string;
  playerId: string;
  gameId: string;
  puzzleId: string;
  dayKey: DayKey;
  score: number | null;
  failed: boolean;
  display: string;
  /** Original share text, kept so results can be re-parsed if a parser improves. */
  raw: string | null;
  source: ResultSource;
  /** "Better than X% of players" when the game's page showed it. */
  percentile: number | null;
  /** Epoch ms. */
  createdAt: number;
  v: number;
}

export const THEMES = ['pocket-light', 'pocket-dark', 'ink-paper', 'midnight'] as const;
export type ThemeId = (typeof THEMES)[number];

/** Synced across the user's Chrome profile (chrome.storage.sync). Keep it small: 8 KB per item. */
export interface Settings {
  /** Ordered ids of the games on the user's list. */
  dailies: string[];
  customGames: Game[];
  theme: ThemeId;
  /** Set once the onboarding tab has been completed. */
  onboarded: boolean;
}

export interface Profile {
  playerId: string;
  createdAt: number;
}

export interface ArcadeStats {
  high: number;
  plays: number;
}

/** Everything the extension stores, as written by EXPORT_DATA and read by IMPORT_DATA. */
export interface ExportFile {
  app: 'dillydaily';
  exportVersion: 1;
  exportedAt: number;
  settings: Settings;
  results: Result[];
  arcade: ArcadeStats;
  /** Custom games' pictures (PNG data URLs) by game id. Absent in files from older versions. */
  images?: Record<string, string>;
}
