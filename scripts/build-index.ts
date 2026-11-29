/**
 * Builds src/data/misspelling-index.json: every searchable term with its
 * phonetic key, plus a "near collision" report — pairs of different animals
 * whose names are within one edit. Those pairs are where "Did you mean X or
 * Y?" prompts come from, so editors can review them (or add aliases).
 *
 * The game builds its SymSpell delete index from animals.json at load time
 * (~0.2 s for ~800 animals); this script also benchmarks that build.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { damerau } from '../src/validation/distance';
import { compact, normalize } from '../src/validation/normalize';
import { phoneticKey } from '../src/validation/phonetic';
import { AnswerResolver } from '../src/validation/resolver';
import { DATA_DIR, readJson } from './lib';

const animals = readJson<Animal[]>(join(DATA_DIR, 'animals.json'));

const terms: { term: string; id: string; phonetic: string }[] = [];
for (const a of animals) {
  for (const text of new Set([a.name, ...a.aliases])) {
    const term = compact(normalize(text));
    if (term) terms.push({ term, id: a.id, phonetic: phoneticKey(term) });
  }
}

const phonetic: Record<string, string[]> = {};
for (const t of terms) {
  if (t.phonetic.length < 2) continue;
  (phonetic[t.phonetic] ??= []).includes(t.id) || phonetic[t.phonetic].push(t.id);
}

const names = animals.map((a) => ({ id: a.id, term: compact(normalize(a.name)) })).filter((n) => n.term.length >= 4);
const nearCollisions: [string, string, number][] = [];
for (let i = 0; i < names.length; i++) {
  for (let j = i + 1; j < names.length; j++) {
    const d = damerau(names[i].term, names[j].term, 1);
    if (d <= 1) nearCollisions.push([names[i].id, names[j].id, d]);
  }
}

const t0 = performance.now();
new AnswerResolver(animals);
const buildMs = Math.round(performance.now() - t0);

writeFileSync(
  join(DATA_DIR, 'misspelling-index.json'),
  JSON.stringify(
    {
      animals: animals.length,
      terms: terms.length,
      phoneticGroups: Object.fromEntries(Object.entries(phonetic).filter(([, ids]) => ids.length > 1)),
      nearCollisions,
    },
    null,
    1,
  ) + '\n',
);
console.log(
  `misspelling-index.json: ${terms.length} terms, ${nearCollisions.length} near-collision pairs; runtime index build ${buildMs} ms`,
);
