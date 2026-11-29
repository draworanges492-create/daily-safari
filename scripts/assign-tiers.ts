/**
 * Sets every animal's `popularity` and rarity `tier` from how well known it
 * really is, so Legendary means genuinely obscure.
 *
 * Signal: average daily English Wikipedia page views
 * (data-sources/wikipedia-pageviews.json, from `npm run data:pageviews`),
 * turned into a 0–100 percentile on a log scale, blended 75/25 with the
 * percentile of the editorial popularity from the source files. Animals with
 * no page-view data use the editorial percentile alone.
 *
 * Tiers are then dealt by rank, from most to least known. The shares live in
 * TIER_SHARES below. Legendary is decided per prompt at runtime
 * (`legendary()` in src/game/data.ts).
 *
 * Runs as part of `npm run data`, after import-sources.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal, TierNumber } from '../src/data/types';
import { DATA_DIR, ROOT, writeJsonLines } from './lib';
import { variantKey } from './variants';

/**
 * Share of animals in each STORED tier, tier 1 (most known) first. Must sum
 * to 1. Legendary (tier 5) is not stored: the game gives it to each prompt's
 * least-known answer.
 */
export const TIER_SHARES = [0.2, 0.25, 0.28, 0.27] as const;
const WIKI_WEIGHT = 0.75;
/** A specific animal scores at least this far below its generic parent. */
const CHILD_GAP = 8;

const file = join(DATA_DIR, 'animals.json');
const animals = JSON.parse(readFileSync(file, 'utf8')) as Animal[];
const viewsFile = join(ROOT, 'data-sources', 'wikipedia-pageviews.json');
const views: Record<string, { title: string; views: number }> = existsSync(viewsFile)
  ? JSON.parse(readFileSync(viewsFile, 'utf8'))
  : {};
// Specific animals split off a generic one take their page views from the
// variants file (keyed like variantKey()).
const variantsFile = join(ROOT, 'data-sources', 'wikipedia-variants.json');
if (existsSync(variantsFile)) {
  const variants: Record<string, { title: string; views: number | null }> = JSON.parse(readFileSync(variantsFile, 'utf8'));
  for (const a of animals) {
    const v = a.parentId ? variants[variantKey(a.name)] : undefined;
    if (v && v.views !== null && !views[a.id]) views[a.id] = { title: v.title, views: v.views };
  }
}

// Percentile of log(views) among animals that have data.
const withViews = animals.filter((a) => views[a.id]).map((a) => ({ id: a.id, v: Math.log10(1 + views[a.id].views) }));
withViews.sort((x, y) => x.v - y.v);
const pct = new Map<string, number>();
withViews.forEach((x, i) => pct.set(x.id, withViews.length > 1 ? (i / (withViews.length - 1)) * 100 : 50));

// Editorial popularity is also turned into a percentile so both signals are on
// the same scale (animals without page views would otherwise sink to the bottom).
const byEditorial = [...animals].sort((x, y) => x.popularity - y.popularity);
const edPct = new Map<string, number>();
byEditorial.forEach((a, i) => edPct.set(a.id, byEditorial.length > 1 ? (i / (byEditorial.length - 1)) * 100 : 50));

const scored = animals.map((a) => {
  const wiki = pct.get(a.id);
  const ed = edPct.get(a.id)!;
  const score = wiki === undefined ? ed : WIKI_WEIGHT * wiki + (1 - WIKI_WEIGHT) * ed;
  return { a, score };
});

// A specific animal is always less common than its generic name (Bengal
// Tiger scores more than tiger).
const scoreById = new Map(scored.map((s) => [s.a.id, s]));
for (const s of scored) {
  const parent = s.a.parentId ? scoreById.get(s.a.parentId) : undefined;
  // Capped children keep their own order (so siblings don't tie).
  if (parent && s.score > parent.score - CHILD_GAP) s.score = parent.score - CHILD_GAP - (100 - s.score) / 100;
}

// Deal tiers by rank: most known first.
scored.sort((x, y) => y.score - x.score || x.a.name.localeCompare(y.a.name));
const bounds: number[] = [];
let acc = 0;
for (const share of TIER_SHARES) bounds.push(Math.round((acc += share) * scored.length));
scored.forEach((s, i) => {
  const tier = (bounds.findIndex((b) => i < b) + 1 || TIER_SHARES.length) as TierNumber;
  s.a.tier = tier;
  // Two decimals keep ties rare, so each prompt has a clear least-known answer.
  s.a.popularity = Math.max(0, Math.round(s.score * 100) / 100);
});
// ...and at least one tier rarer than its parent (Deep Jungle is the cap).
for (const s of scored) {
  const parent = s.a.parentId ? scoreById.get(s.a.parentId) : undefined;
  if (parent) s.a.tier = Math.min(TIER_SHARES.length, Math.max(s.a.tier, parent.a.tier + 1)) as TierNumber;
}

writeJsonLines(file, animals);
const perTier = [1, 2, 3, 4].map((t) => animals.filter((a) => a.tier === t).length);
console.log(
  `assign-tiers: ${withViews.length}/${animals.length} animals with page views; per tier ${perTier.join(' / ')}`,
);
if (process.argv.includes('--show')) {
  for (const t of [1, 2, 3, 4]) {
    const names = scored.filter((s) => s.a.tier === t).map((s) => s.a.name);
    console.log(`\ntier ${t} (${names.length}): ${names.slice(0, 12).join(', ')} … ${names.slice(-12).join(', ')}`);
  }
}
