/**
 * localStorage wrappers. Every access is wrapped in try/catch because storage
 * can be missing or throw (private windows, blocked site data); the game must
 * keep working without it.
 */
const PREFIX = 'akr:';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function store(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function load<T>(key: string, fallback: T, kv: KeyValueStore | null = store()): T {
  try {
    const raw = kv?.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown, kv: KeyValueStore | null = store()): void {
  try {
    kv?.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — ignore */
  }
}

// ------------------------------------------------------------ typed helpers

/** What we keep about a finished Daily Safari. */
export interface SafariResult {
  date: string;
  score: number;
  finds: number;
  /** Score for each of the 7 stops. */
  roundScores: number[];
  /** Number of finds per tier, index 0 = tier 1. */
  tierCounts: number[];
  rarestId: string | null;
}

export interface SafariStats {
  played: number;
  bestScore: number;
  streak: number;
  bestStreak: number;
  lastDate: string | null;
}

const EMPTY_STATS: SafariStats = { played: 0, bestScore: 0, streak: 0, bestStreak: 0, lastDate: null };

export function getSafariResult(date: string, kv?: KeyValueStore | null): SafariResult | null {
  return load<SafariResult | null>(`safari:${date}`, null, kv);
}

export function getSafariStats(kv?: KeyValueStore | null): SafariStats {
  return { ...EMPTY_STATS, ...load<Partial<SafariStats>>('stats', {}, kv) };
}

/** The calendar day before `date` (YYYY-MM-DD). */
export function previousDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const prev = new Date(y, m - 1, d - 1);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${prev.getFullYear()}-${p(prev.getMonth() + 1)}-${p(prev.getDate())}`;
}

/**
 * Records a finished safari once (a second call for the same date is ignored)
 * and updates streak/best. Returns the stats and whether the score is a new best.
 */
export function recordSafari(result: SafariResult, kv?: KeyValueStore | null): { stats: SafariStats; newBest: boolean; first: boolean } {
  const stats = getSafariStats(kv);
  if (getSafariResult(result.date, kv)) return { stats, newBest: false, first: false };
  save(`safari:${result.date}`, result, kv);
  const newBest = result.score > stats.bestScore;
  const streak = stats.lastDate === previousDate(result.date) ? stats.streak + 1 : 1;
  const next: SafariStats = {
    played: stats.played + 1,
    bestScore: Math.max(stats.bestScore, result.score),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastDate: result.date,
  };
  save('stats', next, kv);
  return { stats: next, newBest, first: true };
}

/** Field Journal: every animal this device has ever had accepted. */
export function getJournal(): Set<string> {
  return new Set(load<string[]>('journal', []));
}

export function addToJournal(ids: Iterable<string>): void {
  const journal = getJournal();
  for (const id of ids) journal.add(id);
  save('journal', [...journal]);
}

export function getSoundEnabled(): boolean {
  return load('sound', true);
}

export function setSoundEnabled(on: boolean): void {
  save('sound', on);
}

// ------------------------------------------------------------ saved games, archive, unlimited

/** An in-progress or finished game, stored by its id (see gameId() in engine.ts). */
export function saveGameState(id: string, state: unknown, kv?: KeyValueStore | null): void {
  save(`game:${id}`, state, kv);
  save('current', id, kv);
}

export function loadGameState<T>(id: string, kv?: KeyValueStore | null): T | null {
  return load<T | null>(`game:${id}`, null, kv);
}

export function currentGameId(kv?: KeyValueStore | null): string | null {
  return load<string | null>('current', null, kv);
}

/** Save a past day's result without touching streaks or stats (once per date). */
export function recordArchive(result: SafariResult, kv?: KeyValueStore | null): boolean {
  if (getSafariResult(result.date, kv)) return false;
  save(`safari:${result.date}`, result, kv);
  return true;
}

export interface UnlimitedState {
  /** Unlimited safaris started on this device. */
  played: number;
  unlocked: boolean;
  best: number;
}

export function getUnlimited(kv?: KeyValueStore | null): UnlimitedState {
  return { played: 0, unlocked: false, best: 0, ...load<Partial<UnlimitedState>>('unlimited', {}, kv) };
}

export function saveUnlimited(state: UnlimitedState, kv?: KeyValueStore | null): void {
  save('unlimited', state, kv);
}
