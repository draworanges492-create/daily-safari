/**
 * Turns specific names that are stored as aliases of a generic animal into
 * animals of their own ("bengal tiger" on Tiger -> Bengal Tiger), so the
 * generic name can be the common answer and the specific one scores more.
 *
 * A variant is split off only when it has its own English Wikipedia article
 * (data-sources/wikipedia-variants.json, from `npm run data:variants`) that
 * differs from the generic animal's article. Synonyms that redirect to the
 * same article stay aliases.
 *
 * Children inherit class, habitats and tags. Region tags are narrowed when
 * the name says where the animal lives ("Asian Elephant" is not from Africa).
 * assign-tiers.ts keeps every child less common than its parent.
 *
 * Runs as part of `npm run data`, after import-sources.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { normalize } from '../src/validation/normalize';
import { DATA_DIR, ROOT, slugify, writeJsonLines } from './lib';
import { narrowRegions, titleCaseName } from './places';
import { variantCandidates, variantKey } from './variants';

const file = join(DATA_DIR, 'animals.json');
const animals = JSON.parse(readFileSync(file, 'utf8')) as Animal[];
const read = <T>(name: string): T => {
  const p = join(ROOT, 'data-sources', name);
  return (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}) as T;
};
const variantPages = read<Record<string, { title: string; views: number | null; disambiguation: boolean }>>('wikipedia-variants.json');
const parentPages = read<Record<string, { title: string }>>('wikipedia-pageviews.json');

const titleCase = (s: string) => titleCaseName(normalize(s));

const byId = new Map(animals.map((a) => [a.id, a]));
const ids = new Set(animals.map((a) => a.id));
const children: Animal[] = [];
for (const c of variantCandidates(animals)) {
  const page = variantPages[c.key];
  const parent = byId.get(c.parentId)!;
  if (!page || page.disambiguation) continue;
  if (parentPages[parent.id]?.title === page.title) continue; // a synonym, not a different animal
  const name = titleCase(c.alias);
  const id = slugify(name);
  if (ids.has(id)) continue;
  ids.add(id);
  // Remove every spelling of the variant from the parent, including
  // run-together forms ("honeybee" for Honey Bee).
  parent.aliases = parent.aliases.filter((al) => variantKey(al) !== c.key);
  children.push({
    id,
    name,
    aliases: c.spellings.filter((s) => normalize(s) !== normalize(name)),
    class: parent.class,
    habitats: [...parent.habitats],
    tags: narrowRegions(parent.tags, name),
    tier: parent.tier,
    popularity: Math.max(0, parent.popularity - 15),
    parentId: parent.id,
  });
}

animals.push(...children);
animals.sort((a, b) => a.name.localeCompare(b.name));
writeJsonLines(file, animals);
console.log(`split-variants: +${children.length} specific animals split off generic names (now ${animals.length})`);
