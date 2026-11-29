/**
 * Expands the compact editorial sources in scripts/source/*.txt into
 * src/data/animals.json.
 *
 * Source line format (pipe-separated):
 *   Name | class | habitats | tag tokens | tier | popularity | aliases
 * See scripts/source/vocabulary.ts for every allowed token.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal, AnimalClass, TierNumber } from '../src/data/types';
import { CLASS_TOKENS, HABITAT_TOKENS, TAG_TOKENS } from './source/vocabulary';
import { DATA_DIR, ROOT, slugify, writeJsonLines } from './lib';

const SOURCE_DIR = join(ROOT, 'scripts', 'source');
const errors: string[] = [];
const animals: Animal[] = [];

for (const file of readdirSync(SOURCE_DIR).filter((f) => f.endsWith('.txt')).sort()) {
  const lines = readFileSync(join(SOURCE_DIR, file), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const where = `${file}:${i + 1}`;
    if (!line.trim() || line.startsWith('#')) return;
    const cols = line.split('|').map((c) => c.trim());
    if (cols.length !== 7) {
      errors.push(`${where}: expected 7 columns, got ${cols.length}`);
      return;
    }
    const [name, clsTok, habTok, tagTok, tierTok, popTok, aliasTok] = cols;
    const cls = CLASS_TOKENS[clsTok] as AnimalClass | undefined;
    if (!cls) errors.push(`${where}: unknown class token "${clsTok}"`);

    const habitats = habTok.split(',').filter(Boolean).map((h) => {
      const full = HABITAT_TOKENS[h.replace('-', '')];
      if (!full) errors.push(`${where}: unknown habitat "${h}"`);
      return full ?? h;
    });

    const tags = new Set<string>();
    for (const tok of tagTok.split(/\s+/).filter(Boolean)) {
      const full = TAG_TOKENS[tok];
      if (!full) errors.push(`${where}: unknown tag token "${tok}"`);
      else tags.add(full);
    }
    // Derived tags that are true for (nearly) the whole class.
    if (cls === 'bird') {
      tags.add('feature:feathers').add('feature:beak').add('feature:wings');
      if (!tags.has('trait:cannot-fly')) tags.add('behavior:flies');
    }
    if (cls === 'fish') tags.add('feature:fins').add('behavior:swims');
    if (cls === 'arachnid') tags.add('feature:eight-legs');
    if (tags.has('region:central-asia')) tags.add('region:asia');
    // Fish-eaters and insect-eaters eat other animals too.
    if (tags.has('diet:piscivore') || tags.has('diet:insectivore')) tags.add('diet:carnivore');
    if (tags.has('region:madagascar')) tags.add('region:africa');

    const tier = Number(tierTok);
    if (!Number.isInteger(tier) || tier < 1 || tier > 5) errors.push(`${where}: bad tier "${tierTok}"`);
    const popularity = Number(popTok);
    if (!Number.isFinite(popularity) || popularity < 0 || popularity > 100) {
      errors.push(`${where}: bad popularity "${popTok}"`);
    }

    animals.push({
      id: slugify(name),
      name,
      aliases: aliasTok.split(',').map((a) => a.trim()).filter(Boolean),
      class: cls ?? ('mammal' as AnimalClass),
      habitats,
      tags: [...tags].sort(),
      tier: tier as TierNumber,
      popularity,
    });
  });
}

const ids = new Set<string>();
for (const a of animals) {
  if (ids.has(a.id)) errors.push(`duplicate id ${a.id}`);
  ids.add(a.id);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

animals.sort((a, b) => a.id.localeCompare(b.id));
writeJsonLines(join(DATA_DIR, 'animals.json'), animals);
const perTier = [1, 2, 3, 4, 5].map((t) => animals.filter((a) => a.tier === t).length);
console.log(`animals.json: ${animals.length} animals; per tier ${perTier.join(' / ')}`);
