/**
 * Per-prompt rarity: every prompt's valid answers are ranked from most to
 * least known (popularity) and sliced into a pyramid, so each prompt has the
 * same balance — a handful of Trailside answers everyone thinks of, a modest
 * Undergrowth, a big Canopy, most answers in Deep Jungle, and one Legendary.
 *
 * The slice sizes live in PROMPT_TIER_SHARES (src/game/config.ts).
 */
import type { Animal, TierNumber } from '../data/types';
import { LEGENDARY_SECOND_MIN_POOL, LEGENDARY_TIE, PROMPT_TIER_SHARES } from './config';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** How many answers land in each tier for a pool of `n` answers. */
export function tierSizes(n: number, legendary: number): { trailside: number; undergrowth: number; canopy: number; deepJungle: number } {
  const s = PROMPT_TIER_SHARES;
  const rest = Math.max(0, n - legendary);
  const trailside = Math.min(rest, clamp(Math.round(n * s.trailside.share), s.trailside.min, s.trailside.max));
  const undergrowth = Math.min(rest - trailside, clamp(Math.round(n * s.undergrowth.share), s.undergrowth.min, s.undergrowth.max));
  const canopy = Math.min(rest - trailside - undergrowth, Math.round(n * s.canopy.share));
  return { trailside, undergrowth, canopy, deepJungle: rest - trailside - undergrowth - canopy };
}

/** Tier of every animal in a prompt's pool. */
export function rankTiers(pool: readonly Animal[]): Map<string, TierNumber> {
  const ranked = [...pool].sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name));
  const n = ranked.length;
  const out = new Map<string, TierNumber>();
  if (!n) return out;

  // Legendary: the least-known answer, plus a near-exact tie in big pools.
  const last = ranked[n - 1];
  const second = ranked[n - 2];
  const legends = [last];
  if (second && n >= LEGENDARY_SECOND_MIN_POOL && second.popularity - last.popularity <= LEGENDARY_TIE) legends.push(second);

  const size = tierSizes(n, legends.length);
  const quota: Record<number, number> = { 1: size.trailside, 2: size.undergrowth, 3: size.canopy, 4: Infinity };
  const legendIds = new Set(legends.map((a) => a.id));
  for (const a of legends) out.set(a.id, 5);
  // Fill tiers in order. A specific animal always lands in a rarer tier than
  // its generic name in the same prompt (Sumatran Tiger above tiger), taking
  // a slot in that rarer tier, so the pyramid's counts stay intact.
  let current = 1;
  for (const a of ranked) {
    if (legendIds.has(a.id)) continue;
    while (current < 4 && quota[current] <= 0) current++;
    const parentTier = a.parentId ? out.get(a.parentId) : undefined;
    let tier = current;
    if (parentTier !== undefined && parentTier < 5) tier = Math.max(tier, Math.min(4, parentTier + 1));
    while (tier < 4 && quota[tier] <= 0) tier++;
    quota[tier]--;
    out.set(a.id, tier as TierNumber);
  }
  return out;
}

/** Ids of a prompt pool's Legendary answers. */
export function legendsOf(tiers: ReadonlyMap<string, TierNumber>): Set<string> {
  return new Set([...tiers].filter(([, t]) => t === 5).map(([id]) => id));
}
