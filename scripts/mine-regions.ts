/**
 * Continents, diets and behaviours for every animal from its Wikipedia article
 * (scripts/region-text.ts, scripts/diet-text.ts),
 * read from the text cached by fetch-habitats. Writes
 * data-sources/wikipedia-regions.json ({ animal id: { continent: sentences } }) and
 * data-sources/wikipedia-diets.json ({ animal id: diets }); derive-tags uses them
 * to fill gaps in the hand tags.
 *
 *   npm run data:regions     (after npm run data:habitats)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { DATA_DIR, ROOT } from './lib';
import { dietsFromText } from './diet-text';
import { regionCounts } from './region-text';
import { traitsFromText } from './trait-text';

const animals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
const pageviews = JSON.parse(readFileSync(join(ROOT, 'data-sources', 'wikipedia-pageviews.json'), 'utf8')) as Record<string, { title: string }>;
const text = JSON.parse(readFileSync(join(ROOT, '.cache', 'article-text.json'), 'utf8')) as Record<string, string>;
/** Continent → number of "where it lives" sentences naming it. */
const out: Record<string, Record<string, number>> = {};
for (const a of animals) {
  const t = pageviews[a.id]?.title;
  const counts = t ? regionCounts(text[t] ?? '') : {};
  if (Object.keys(counts).length) out[a.id] = counts;
}
writeFileSync(join(ROOT, 'data-sources', 'wikipedia-regions.json'), JSON.stringify(out).replace(/\},"/g, '},\n"') + '\n');
console.log(`wikipedia-regions.json: ${Object.keys(out).length} animals`);

const diets: Record<string, string[]> = {};
for (const a of animals) {
  const t = pageviews[a.id]?.title;
  const found = t ? dietsFromText(text[t] ?? '') : [];
  if (found.length) diets[a.id] = found.sort();
}
writeFileSync(join(ROOT, 'data-sources', 'wikipedia-diets.json'), JSON.stringify(diets).replace(/\],"/g, '],\n"') + '\n');
console.log(`wikipedia-diets.json: ${Object.keys(diets).length} animals`);

const traits: Record<string, string[]> = {};
for (const a of animals) {
  const t = pageviews[a.id]?.title;
  const found = t ? traitsFromText(text[t] ?? '', a.class) : [];
  if (found.length) traits[a.id] = found.sort();
}
writeFileSync(join(ROOT, 'data-sources', 'wikipedia-traits.json'), JSON.stringify(traits).replace(/\],"/g, '],\n"') + '\n');
console.log(`wikipedia-traits.json: ${Object.keys(traits).length} animals`);
