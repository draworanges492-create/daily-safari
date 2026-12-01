/**
 * Continents for every animal from its Wikipedia article (scripts/region-text.ts),
 * read from the text cached by fetch-habitats. Writes
 * data-sources/wikipedia-regions.json ({ animal id: regions }); derive-tags
 * uses it for animals that have no hand-tagged continent.
 *
 *   npm run data:regions     (after npm run data:habitats)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { DATA_DIR, ROOT } from './lib';
import { regionsFromText } from './region-text';

const animals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
const pageviews = JSON.parse(readFileSync(join(ROOT, 'data-sources', 'wikipedia-pageviews.json'), 'utf8')) as Record<string, { title: string }>;
const text = JSON.parse(readFileSync(join(ROOT, '.cache', 'article-text.json'), 'utf8')) as Record<string, string>;
const out: Record<string, string[]> = {};
for (const a of animals) {
  const t = pageviews[a.id]?.title;
  const found = t ? regionsFromText(text[t] ?? '') : [];
  if (found.length) out[a.id] = found.sort();
}
writeFileSync(join(ROOT, 'data-sources', 'wikipedia-regions.json'), JSON.stringify(out).replace(/\],"/g, '],\n"') + '\n');
console.log(`wikipedia-regions.json: ${Object.keys(out).length} animals`);
