/**
 * Compares each animal's stored tier with the tier its popularity suggests
 * and lists the biggest disagreements for editorial review. Never edits data.
 *
 *   npm run data:suggest-tiers            # show disagreements of 2+ tiers
 *   npm run data:suggest-tiers -- --all   # show every disagreement
 */
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { suggestTier } from '../src/data/tier-suggest';
import { DATA_DIR, readJson } from './lib';

const animals = readJson<Animal[]>(join(DATA_DIR, 'animals.json'));
const minGap = process.argv.includes('--all') ? 1 : 2;
const rows = animals
  .map((a) => ({ a, s: suggestTier(a.popularity) }))
  .filter(({ a, s }) => Math.abs(a.tier - s) >= minGap)
  .sort((x, y) => Math.abs(y.a.tier - y.s) - Math.abs(x.a.tier - x.s));

for (const { a, s } of rows) {
  console.log(`${a.name.padEnd(28)} stored ${a.tier}  suggested ${s}  (popularity ${a.popularity})`);
}
const agree = animals.filter((a) => a.tier === suggestTier(a.popularity)).length;
console.log(`\n${agree}/${animals.length} stored tiers match the popularity suggestion; ${rows.length} differ by ${minGap}+.`);
