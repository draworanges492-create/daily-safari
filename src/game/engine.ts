/**
 * Pure game rules for the Daily Safari. `GameState` is a plain
 * JSON-serializable object; every function here returns a NEW state.
 */
import type { Animal, TierNumber } from '../data/types';
import type { Resolution } from '../validation/resolver';
import { ARCHIVE_START, MIN_PLAYABLE_POOL, SAFARI_DIFFICULTY, SAFARI_SECONDS, tierDef } from './config';
import type { GameData } from './data';
import { mulberry32, seedFromString, shuffle } from './rng';

/**
 * daily: today's safari (counts for streaks)
 * archive: a past day's safari (same prompts everyone had that day)
 * unlimited: a random safari (3 free, then the paywall)
 */
export type Mode = 'daily' | 'archive' | 'unlimited';

export interface GameConfig {
  mode: Mode;
  /** Calendar date the safari belongs to (YYYY-MM-DD); for unlimited, the day it was started. */
  date: string;
  /** Seeds the prompt choice: `safari:<date>` for daily/archive, `unlimited:<random>` otherwise. */
  seed: string;
  secondsPerRound: number;
}

export interface Answer {
  animalId: string;
  typed: string;
  tier: TierNumber;
  points: number;
  /** True when spelling correction or a "did you mean" choice produced it. */
  corrected: boolean;
}

export interface Round {
  promptId: string;
  /** One answer per stop: empty, or the single accepted animal. */
  answers: Answer[];
  startedAt: number | null;
  endedAt: number | null;
}

/** ready -> playing -> round-results -> (ready ... ) -> final */
export type Phase = 'ready' | 'playing' | 'round-results' | 'final';

export interface GameState {
  version: 3;
  config: GameConfig;
  rounds: Round[];
  roundIndex: number;
  phase: Phase;
  /** Set once an unlimited game's result has been recorded. */
  recorded?: boolean;
}

export type Feedback =
  | { type: 'empty' }
  | { type: 'accepted'; answer: Answer; via: 'name' | 'alias' | 'corrected' | 'choice' }
  | { type: 'wrong-prompt'; animalId: string; typed: string }
  | { type: 'ambiguous'; options: string[]; typed: string }
  | { type: 'generic'; typed: string; category: string }
  | { type: 'unknown'; typed: string; normalized: string }
  | { type: 'not-playing' };

// ---------------------------------------------------------------- creation

/** Local date as YYYY-MM-DD — the safari changes at local midnight. */
/** Running number of a day's safari: #1 is ARCHIVE_START. */
export function safariNumber(date: string): number {
  const day = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 864e5;
  return Math.round(day(date) - day(ARCHIVE_START)) + 1;
}

export function safariDate(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/**
 * The day's prompts: one per entry in SAFARI_DIFFICULTY, seeded by the date
 * so everyone gets the same safari. Every stop is a different kind of
 * question (family: place, ocean, weight, letters…) when the bank allows.
 */
export function pickSafariPrompts(data: GameData, seed: string): string[] {
  const rand = mulberry32(seedFromString(seed));
  // Every prompt in the bank has at least `minPool` answers (checked when the
  // bank is generated and validated), so no pools need computing here: that
  // would mean scanning every animal for every prompt on the player's device.
  const playable = data.prompts.filter((p) => p.minPool >= MIN_PLAYABLE_POOL);
  const shuffled = shuffle(playable, rand);
  const chosen: string[] = [];
  const usedFamily = new Set<string>();
  const usedLead = new Set<string>();
  const fresh = (p: (typeof shuffled)[number]) => !chosen.includes(p.id) && !usedLead.has(p.tags[0]);
  for (const difficulty of SAFARI_DIFFICULTY) {
    const pick =
      shuffled.find((p) => p.difficulty === difficulty && fresh(p) && !usedFamily.has(p.family)) ??
      shuffled.find((p) => fresh(p) && !usedFamily.has(p.family)) ??
      shuffled.find(fresh) ??
      shuffled.find((p) => !chosen.includes(p.id));
    if (!pick) break;
    chosen.push(pick.id);
    usedFamily.add(pick.family);
    usedLead.add(pick.tags[0]);
  }
  return chosen;
}

/** The day's safari (mode daily, or archive for a past date). */
export function createSafari(data: GameData, date: string, mode: Mode = 'daily', secondsPerRound = SAFARI_SECONDS): GameState {
  return newGame(data, { mode, date, seed: `safari:${date}`, secondsPerRound });
}

/** A random safari for unlimited mode. `nonce` makes it unique (and testable). */
export function createUnlimited(data: GameData, today: string, nonce: string, secondsPerRound = SAFARI_SECONDS): GameState {
  return newGame(data, { mode: 'unlimited', date: today, seed: `unlimited:${nonce}`, secondsPerRound });
}

/** Storage id of a game: the date for daily/archive, the seed for unlimited. */
export function gameId(s: GameState): string {
  return s.config.mode === 'unlimited' ? s.config.seed : `safari:${s.config.date}`;
}

function newGame(data: GameData, config: GameConfig): GameState {
  return {
    version: 3,
    config,
    rounds: pickSafariPrompts(data, config.seed).map((promptId) => ({ promptId, answers: [], startedAt: null, endedAt: null })),
    roundIndex: 0,
    phase: 'ready',
  };
}

// ---------------------------------------------------------------- queries

export const currentRound = (s: GameState): Round => s.rounds[s.roundIndex];

/** An animal's tier as an answer to this prompt (ranked within the prompt's answers). */
export function tierFor(data: GameData, promptId: string, animalId: string): TierNumber {
  return data.tiers(promptId).get(animalId) ?? data.byId.get(animalId)!.tier;
}

export function remainingMs(s: GameState, now: number): number {
  const round = currentRound(s);
  if (round.startedAt === null) return s.config.secondsPerRound * 1000;
  const end = round.endedAt ?? now;
  return Math.max(0, s.config.secondsPerRound * 1000 - (end - round.startedAt));
}

export function roundScore(round: Round): number {
  return round.answers.reduce((sum, a) => sum + a.points, 0);
}

export function totalScore(s: GameState): number {
  return s.rounds.reduce((sum, r) => sum + roundScore(r), 0);
}

/** Rarest = highest tier, then least popular, then alphabetical. */
export function rarest(answers: readonly Answer[], data: GameData): Answer | undefined {
  return [...answers].sort((a, b) => {
    const pa = data.byId.get(a.animalId)!;
    const pb = data.byId.get(b.animalId)!;
    return b.tier - a.tier || pa.popularity - pb.popularity || pa.name.localeCompare(pb.name);
  })[0];
}

export function allAnswers(s: GameState): Answer[] {
  return s.rounds.flatMap((r) => r.answers);
}

/** Valid answers the player didn't find in a round, rarest first. */
export function missedAnswers(s: GameState, data: GameData, roundIndex = s.roundIndex): Animal[] {
  const round = s.rounds[roundIndex];
  const found = new Set(round.answers.map((a) => a.animalId));
  const tier = (a: Animal) => tierFor(data, round.promptId, a.id);
  return [...data.pool(round.promptId)]
    .filter((id) => !found.has(id))
    .map((id) => data.byId.get(id)!)
    .sort((a, b) => tier(b) - tier(a) || a.popularity - b.popularity || a.name.localeCompare(b.name));
}

export function tierCounts(answers: readonly Answer[]): Record<TierNumber, number> {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<TierNumber, number>;
  for (const a of answers) counts[a.tier]++;
  return counts;
}

// ---------------------------------------------------------------- transitions

export function startRound(s: GameState, now: number): GameState {
  if (s.phase !== 'ready') return s;
  return updateRound({ ...s, phase: 'playing' }, (r) => ({ ...r, startedAt: now, endedAt: null }));
}

export function endRound(s: GameState, now: number): GameState {
  if (s.phase !== 'playing') return s;
  const ended = updateRound(s, (r) => ({
    ...r,
    endedAt: Math.min(now, (r.startedAt ?? now) + s.config.secondsPerRound * 1000),
  }));
  return { ...ended, phase: 'round-results' };
}

export function nextRound(s: GameState): GameState {
  if (s.phase !== 'round-results') return s;
  if (s.roundIndex >= s.rounds.length - 1) return { ...s, phase: 'final' };
  return { ...s, roundIndex: s.roundIndex + 1, phase: 'ready' };
}

/**
 * Apply a resolved answer. Each stop takes ONE final answer: the first animal
 * that fits the prompt is locked in and ends the stop. Anything else is a
 * redo, not a miss: an animal that doesn't fit, an unknown word, a category
 * word, or an ambiguous spelling waiting for the player to pick.
 */
export function submitResolution(
  s: GameState,
  resolution: Resolution,
  data: GameData,
  now = Date.now(),
): { state: GameState; feedback: Feedback } {
  if (s.phase !== 'playing') return { state: s, feedback: { type: 'not-playing' } };
  switch (resolution.kind) {
    case 'empty':
      return { state: s, feedback: { type: 'empty' } };
    case 'unknown':
      return { state: s, feedback: { type: 'unknown', typed: resolution.typed, normalized: resolution.normalized } };
    case 'generic':
      return { state: s, feedback: { type: 'generic', typed: resolution.typed, category: resolution.category } };
    case 'ambiguous':
      return { state: s, feedback: { type: 'ambiguous', options: resolution.options, typed: resolution.typed } };
    case 'exact':
      return accept(s, resolution.animalId, resolution.typed, resolution.via, data, now);
    case 'corrected':
      return accept(s, resolution.animalId, resolution.typed, 'corrected', data, now);
  }
}

/** The player tapped one option of a "Did you mean X or Y?" prompt. */
export function chooseOption(
  s: GameState,
  animalId: string,
  typed: string,
  data: GameData,
  now = Date.now(),
): { state: GameState; feedback: Feedback } {
  if (s.phase !== 'playing') return { state: s, feedback: { type: 'not-playing' } };
  return accept(s, animalId, typed, 'choice', data, now);
}

/** Convenience: resolve raw text with the shared resolver, then submit. */
export function submitText(s: GameState, raw: string, data: GameData, now = Date.now()) {
  return submitResolution(s, data.resolver.resolve(raw), data, now);
}

function accept(
  s: GameState,
  animalId: string,
  typed: string,
  via: 'name' | 'alias' | 'corrected' | 'choice',
  data: GameData,
  now: number,
): { state: GameState; feedback: Feedback } {
  const round = currentRound(s);
  if (!data.pool(round.promptId).has(animalId)) {
    return { state: s, feedback: { type: 'wrong-prompt', animalId, typed } };
  }
  const tier = tierFor(data, round.promptId, animalId);
  const answer: Answer = {
    animalId,
    typed,
    tier,
    points: tierDef(tier).points,
    corrected: via === 'corrected' || via === 'choice',
  };
  const next = updateRound(s, (r) => ({ ...r, answers: [answer] }));
  return { state: endRound(next, now), feedback: { type: 'accepted', answer, via } };
}

function updateRound(s: GameState, fn: (r: Round) => Round): GameState {
  return { ...s, rounds: s.rounds.map((r, i) => (i === s.roundIndex ? fn(r) : r)) };
}
