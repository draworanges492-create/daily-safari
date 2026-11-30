/**
 * Adds tags derived from other data, after specific animals have been split
 * off (so they get them too):
 *
 *  - mass:over-70kg / mass:over-1t from scripts/source/mass.ts
 *  - ocean:atlantic / pacific / indian / arctic / southern for sea animals,
 *    from their habitats and regions
 *  - extra habitats from Wikipedia text (data-sources/wikipedia-habitats.json)
 *    and the hand list in scripts/source/habitat-extra.ts
 *  - group:owl, status:critically-endangered, endemic:madagascar from
 *    data-sources/wikidata-enrich.json (groups also from name words, for
 *    animals without a Wikidata link)
 *
 * Runs as part of `npm run data`, after split-variants.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { normalize } from '../src/validation/normalize';
import { DATA_DIR, writeJsonLines } from './lib';
import { GROUPS, IUCN } from './source/groups';
import { HABITAT_EXTRA } from './source/habitat-extra';
import { NOT_HEAVY, OVER_1T, OVER_70KG } from './source/mass';
import { existsSync } from 'node:fs';
import { ROOT } from './lib';

const file = join(DATA_DIR, 'animals.json');
const animals = JSON.parse(readFileSync(file, 'utf8')) as Animal[];
const byId = new Map(animals.map((a) => [a.id, a]));

// ---------------------------------------------------------------- mass
const unknown = [...OVER_70KG, ...NOT_HEAVY].filter((id) => !byId.has(id));
if (unknown.length) console.warn(`derive-tags: unknown ids in mass.ts: ${unknown.join(', ')}`);
const over1t = new Set(OVER_1T);
const over70 = new Set(OVER_70KG);
const notHeavy = new Set(NOT_HEAVY);
const listed = (a: Animal, set: Set<string>) =>
  set.has(a.id) || (!notHeavy.has(a.id) && !!a.parentId && set.has(a.parentId));

// ---------------------------------------------------------------- oceans
/** Habitats that put an animal in or on the sea. */
const MARINE = new Set(['ocean', 'reef', 'deep-sea']);
/** Coast counts for sea creatures, not for land animals that visit beaches. */
const COAST_CLASSES = new Set(['fish', 'marine-invertebrate', 'mollusc', 'crustacean', 'mammal', 'reptile', 'bird']);
const OCEANS_BY_REGION: Record<string, string[]> = {
  'region:worldwide': ['atlantic', 'pacific', 'indian'],
  'region:north-america': ['atlantic', 'pacific'],
  'region:south-america': ['atlantic', 'pacific'],
  'region:europe': ['atlantic'],
  'region:africa': ['atlantic', 'indian'],
  'region:madagascar': ['indian'],
  'region:asia': ['pacific', 'indian'],
  'region:australia': ['pacific', 'indian'],
  'region:arctic': ['arctic'],
  'region:antarctica': ['southern'],
};

const OCEAN_WORDS: [RegExp, string][] = [
  [/\batlantic\b/, 'atlantic'],
  [/\bpacific\b/, 'pacific'],
  [/\bantarctic\b/, 'southern'],
  [/\barctic\b/, 'arctic'],
];

function isMarine(a: Animal): boolean {
  if (a.habitats.some((h) => MARINE.has(h))) return true;
  if (a.habitats.includes('coast') && COAST_CLASSES.has(a.class)) {
    // Coastal land mammals (e.g. island foxes) are not sea animals.
    return a.class !== 'mammal' || a.tags.includes('behavior:swims');
  }
  return a.habitats.includes('polar') && a.tags.includes('behavior:swims');
}

// ---------------------------------------------------------------- groups, IUCN status, endemic places
const enrichFile = join(ROOT, 'data-sources', 'wikidata-enrich.json');
const enrich: { items: Record<string, { status?: string; groups?: string[]; endemic?: string[] }> } = existsSync(enrichFile)
  ? JSON.parse(readFileSync(enrichFile, 'utf8'))
  : { items: {} };
/** Name endings that place an animal in a group, longest first ("sea lion" before "lion"). */
const nameRules = GROUPS.flatMap((g) => (g.byName ?? []).map((w) => ({ words: normalize(w), key: g.key }))).sort(
  (a, b) => b.words.length - a.words.length,
);
const groupsByName = (name: string): string[] => {
  const n = ` ${normalize(name)}`;
  const hit = nameRules.find((r) => n.endsWith(` ${r.words}`));
  return hit ? nameRules.filter((r) => r.words === hit.words).map((r) => r.key) : [];
};
const factsOf = (a: Animal) => (a.wikidata ? enrich.items[a.wikidata] : undefined);
let grouped = 0;
for (const a of animals) {
  a.tags = a.tags.filter((t) => !t.startsWith('group:') && !t.startsWith('status:') && !t.startsWith('endemic:'));
}
for (const a of animals) {
  const facts = factsOf(a);
  const parent = a.parentId ? byId.get(a.parentId) : undefined;
  const parentFacts = parent ? factsOf(parent) : undefined;
  // Groups: own taxonomy, else the parent's, else name words.
  let groups = facts?.groups ?? parentFacts?.groups ?? [];
  if (!groups.length) groups = groupsByName(a.name);
  for (const g of groups) a.tags.push(`group:${g}`);
  if (groups.length) grouped++;
  // IUCN status and endemism are the animal's own facts (a subspecies can differ).
  const status = facts?.status ? IUCN[facts.status] : undefined;
  if (status) a.tags.push(status.tag);
  for (const e of facts?.endemic ?? []) a.tags.push(`endemic:${e}`);
  a.tags = [...new Set(a.tags)].sort();
}


// ---------------------------------------------------------------- extra habitats
// Added to the hand-tagged ones, never replacing them: a missing habitat
// rejects a right answer, which players notice far more than a generous one.
const addHabitat = (a: Animal, h: string) => {
  if (!a.habitats.includes(h)) a.habitats.push(h);
};
// Text mentions of the Red Sea or Caribbean Sea don't make a camel or a
// hummingbird a sea animal: sea habitats from text only count for water life.
const SEA_HABITATS = new Set(['ocean', 'reef', 'deep-sea']);
const SEA_CLASSES = new Set(['fish', 'mollusc', 'crustacean', 'marine-invertebrate']);
const SEA_GROUPS = ['group:cetacean', 'group:pinniped', 'group:seabird', 'group:penguin', 'group:shark', 'group:ray', 'group:turtle'];
const livesInSea = (a: Animal) => SEA_CLASSES.has(a.class) || a.habitats.some((h) => SEA_HABITATS.has(h)) || SEA_GROUPS.some((g) => a.tags.includes(g));
const minedFile = join(ROOT, 'data-sources', 'wikipedia-habitats.json');
if (existsSync(minedFile)) {
  const mined = JSON.parse(readFileSync(minedFile, 'utf8')) as Record<string, string[]>;
  for (const [id, habitats] of Object.entries(mined)) {
    const a = byId.get(id);
    // "home" stays hand-tagged (pets); the text can't tell a pet from a pest.
    if (a) habitats.filter((h) => h !== 'home' && (!SEA_HABITATS.has(h) || livesInSea(a))).forEach((h) => addHabitat(a, h));
  }
}
const byName = new Map<string, Animal[]>();
for (const a of animals) for (const n of [a.name, ...a.aliases]) byName.set(normalize(n), [...(byName.get(normalize(n)) ?? []), a]);
const missingExtra: string[] = [];
for (const [habitat, names] of Object.entries(HABITAT_EXTRA)) {
  for (const name of names) {
    const hits = byName.get(normalize(name));
    if (!hits) missingExtra.push(name);
    hits?.forEach((a) => addHabitat(a, habitat));
  }
}
if (missingExtra.length) console.warn(`derive-tags: ${missingExtra.length} habitat-extra names not in the dataset (fine): ${missingExtra.slice(0, 12).join(', ')}…`);

let heavy = 0;
let marine = 0;
for (const a of animals) {
  a.tags = a.tags.filter((t) => !t.startsWith('mass:') && !t.startsWith('ocean:'));
  if (listed(a, over70) || listed(a, over1t)) {
    a.tags.push('mass:over-70kg');
    heavy++;
  }
  if (listed(a, over1t)) a.tags.push('mass:over-1t');
  if (isMarine(a)) {
    let oceans = new Set(a.tags.flatMap((t) => OCEANS_BY_REGION[t] ?? []));
    // A name that states its ocean wins ("Atlantic Blue Crab", "Pacific Halibut").
    const named = OCEAN_WORDS.filter(([re]) => re.test(normalize(a.name))).map(([, o]) => o);
    if (named.length) oceans = new Set(named);
    for (const o of oceans) a.tags.push(`ocean:${o}`);
    if (oceans.size) marine++;
  }
  a.tags.sort();
}
writeJsonLines(file, animals);
const count = (p: string) => animals.filter((a) => a.tags.some((t) => t.startsWith(p))).length;
console.log(
  `derive-tags: ${heavy} heavier than 70 kg, ${marine} sea animals placed in oceans, ${grouped} in groups, ${count('status:')} with IUCN status, ${count('endemic:')} endemic`,
);
