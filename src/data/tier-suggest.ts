import type { TierNumber } from './types';

/**
 * Editorial helper: popularity (0-100, how readily people name an animal)
 * -> suggested tier. Used ONLY by scripts (suggest-tiers, import-sources).
 * The game always reads the stored `tier`; it never calls this.
 */
export const POPULARITY_TIER_FLOORS: readonly [number, TierNumber][] = [
  [70, 1],
  [52, 2],
  [20, 3],
  [10, 4],
  [0, 5],
];

export function suggestTier(popularity: number): TierNumber {
  for (const [floor, tier] of POPULARITY_TIER_FLOORS) if (popularity >= floor) return tier;
  return 5;
}
