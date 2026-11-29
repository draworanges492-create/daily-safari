/**
 * Looks up every specific-name candidate (scripts/variants.ts) on English
 * Wikipedia and stores where its title resolves to and its page views, in
 * data-sources/wikipedia-variants.json. split-variants.ts only splits a
 * variant off when its article differs from the generic animal's article.
 *
 *   npm run data:variants
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { DATA_DIR, ROOT } from './lib';
import { variantCandidates, variantTitle } from './variants';
import { lookupAll } from './wiki';

const OUT = join(ROOT, 'data-sources', 'wikipedia-variants.json');
const animals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
const candidates = variantCandidates(animals);
console.log(`variants: ${candidates.length} candidates`);
const pages = await lookupAll(candidates.map((c) => variantTitle(c.alias)));
const result: Record<string, { title: string; views: number | null; disambiguation: boolean }> = {};
for (const c of candidates) {
  const p = pages.get(variantTitle(c.alias));
  if (p && !p.missing) result[c.key] = { title: p.title, views: p.views === null ? null : Math.round(p.views * 10) / 10, disambiguation: p.disambiguation };
}
const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, JSON.stringify(sorted, null, 1) + '\n');
console.log(`wikipedia-variants.json: ${Object.keys(result).length} of ${candidates.length} have an article`);
