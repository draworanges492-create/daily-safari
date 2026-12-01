/**
 * Achievements: small goals checked when a safari finishes. Unlocks are kept
 * in localStorage with the date they were earned.
 */
import type { TierNumber } from '../data/types';
import { load, save, type KeyValueStore } from './storage';

/** What a finished safari tells us. */
export interface AchievementContext {
  /** Tier of the answer at each stop, null for no answer. */
  stopTiers: (TierNumber | null)[];
  score: number;
  /** Daily streak after this safari (0 for archive and unlimited). */
  streak: number;
  /** Animals in the Field Journal after this safari. */
  journal: number;
  /** Legendary answers found over all safaris, including this one. */
  legendaries: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  earned(c: AchievementContext): boolean;
}

const scored = (c: AchievementContext) => c.stopTiers.filter((t): t is TierNumber => t !== null);

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first-safari', name: 'First tracks', description: 'Finish a safari', earned: () => true },
  { id: 'full-trail', name: 'Full trail', description: 'Score at all 7 stops in one safari', earned: (c) => scored(c).length === c.stopTiers.length },
  { id: 'legendary', name: 'Legend hunter', description: 'Find a Legendary answer', earned: (c) => c.legendaries >= 1 },
  { id: 'legendary-5', name: 'Living legend', description: 'Find 5 Legendary answers', earned: (c) => c.legendaries >= 5 },
  { id: 'legendary-25', name: 'Myth maker', description: 'Find 25 Legendary answers', earned: (c) => c.legendaries >= 25 },
  {
    id: 'off-path',
    name: 'Off the beaten path',
    description: 'Score at every stop without a single Trailside answer',
    earned: (c) => scored(c).length === c.stopTiers.length && !scored(c).includes(1),
  },
  { id: 'spectrum', name: 'Full spectrum', description: 'Find every rarity in one safari', earned: (c) => new Set(scored(c)).size === 5 },
  { id: 'score-350', name: 'Big game', description: 'Score 350 or more in one safari', earned: (c) => c.score >= 350 },
  { id: 'score-500', name: 'Expedition leader', description: 'Score 500 or more in one safari', earned: (c) => c.score >= 500 },
  { id: 'streak-3', name: 'Regular', description: 'Play the daily safari 3 days in a row', earned: (c) => c.streak >= 3 },
  { id: 'streak-7', name: 'Week in the wild', description: 'Play the daily safari 7 days in a row', earned: (c) => c.streak >= 7 },
  { id: 'streak-30', name: 'Ranger', description: 'Play the daily safari 30 days in a row', earned: (c) => c.streak >= 30 },
  { id: 'journal-50', name: 'Naturalist', description: 'Log 50 animals in your Field Journal', earned: (c) => c.journal >= 50 },
  { id: 'journal-250', name: 'Field biologist', description: 'Log 250 animals in your Field Journal', earned: (c) => c.journal >= 250 },
  { id: 'journal-1000', name: 'Walking encyclopedia', description: 'Log 1,000 animals in your Field Journal', earned: (c) => c.journal >= 1000 },
];

/** Achievement id → date earned (YYYY-MM-DD). */
export function getAchievements(kv?: KeyValueStore | null): Record<string, string> {
  return load<Record<string, string>>('achievements', {}, kv);
}

export function getLegendaryCount(kv?: KeyValueStore | null): number {
  return load('legendaries', 0, kv);
}

/**
 * Call once per finished safari: adds its Legendary finds to the running
 * count, then unlocks anything newly earned. Returns the new unlocks.
 */
export function checkAchievements(
  c: Omit<AchievementContext, 'legendaries'>,
  date: string,
  kv?: KeyValueStore | null,
): Achievement[] {
  const legendaries = getLegendaryCount(kv) + c.stopTiers.filter((t) => t === 5).length;
  save('legendaries', legendaries, kv);
  const have = getAchievements(kv);
  const fresh = ACHIEVEMENTS.filter((a) => !have[a.id] && a.earned({ ...c, legendaries }));
  if (fresh.length) save('achievements', { ...have, ...Object.fromEntries(fresh.map((a) => [a.id, date])) }, kv);
  return fresh;
}
