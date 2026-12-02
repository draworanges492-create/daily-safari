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
import { regionOfPlace } from './region-text';
import { EXTRA_ALIASES } from './source/aliases';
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
    // "Farm" from text means fields nearby, so it's kept off big wild animals
    // and wild cats: nobody "might see a tiger on a farm".
    if (!a) continue;
    const wildBig = (listed(a, over70) || listed(a, over1t) || a.tags.includes('group:cat')) && !a.tags.some((t) => t === 'trait:domestic' || t === 'trait:farm' || t === 'trait:pet');
    habitats.filter((h) => h !== 'home' && (!SEA_HABITATS.has(h) || livesInSea(a)) && !(h === 'farm' && wildBig)).forEach((h) => addHabitat(a, h));
  }
}
const byName = new Map<string, Animal[]>();
for (const a of animals) for (const n of [a.name, ...a.aliases]) byName.set(normalize(n), [...(byName.get(normalize(n)) ?? []), a]);
// ---------------------------------------------------------------- continents for untagged animals
// 9,900 imported animals had no continent, so "a mammal native to North
// America" rejected them all. Their Wikipedia articles (and the place they're
// endemic to) say where they live. Hand-tagged continents are never changed,
// and pure sea animals stay off land continents.
const regionFile = join(ROOT, 'data-sources', 'wikipedia-regions.json');
const minedRegions: Record<string, Record<string, number>> = existsSync(regionFile) ? JSON.parse(readFileSync(regionFile, 'utf8')) : {};
const placeNames: Record<string, string> = existsSync(enrichFile) ? (JSON.parse(readFileSync(enrichFile, 'utf8')).places ?? {}) : {};
const pureSea = (a: Animal) => a.habitats.some((h) => SEA_HABITATS.has(h)) && !a.habitats.some((h) => ['river', 'lake', 'freshwater', 'wetland'].includes(h));
/** Sentences naming a continent before it's added to an animal that already has hand-tagged ones. */
const CONFIRM_SENTENCES = 2;
let regioned = 0;
let widened = 0;
for (const a of animals) {
  if (pureSea(a)) continue;
  const had = a.tags.filter((t) => t.startsWith('region:')).map((t) => t.slice(7));
  const mined = minedRegions[a.id] ?? {};
  if (had.length) {
    // Widen hand-tagged animals only on firm evidence (cheetahs live in Iran,
    // capybaras in Panama), never "worldwide" ones.
    if (had.includes('worldwide')) continue;
    const extra = Object.keys(mined).filter((r) => mined[r] >= CONFIRM_SENTENCES && !had.includes(r));
    extra.forEach((r) => a.tags.push(`region:${r}`));
    if (extra.length) widened++;
    continue;
  }
  const fromEndemic = a.tags.filter((t) => t.startsWith('endemic:')).map((t) => regionOfPlace(placeNames[t.slice(8)] ?? '')).filter((r): r is string => !!r);
  // Continents the article dwells on: named in a full sentence, and at least a
  // quarter as often as the main one (a passing "also in Europe" is dropped).
  const top = Math.max(0, ...Object.values(mined));
  const firm = Object.keys(mined).filter((r) => mined[r] >= Math.max(top >= 1 ? 1 : top, top / 4));
  const regions = new Set([...fromEndemic, ...firm]);
  // A subspecies without its own article lives where its parent does.
  if (!regions.size && a.parentId) {
    const parent = byId.get(a.parentId);
    (parent?.tags ?? []).filter((t) => t.startsWith('region:')).forEach((t) => regions.add(t.slice(7)));
  }
  for (const r of regions) a.tags.push(`region:${r}`);
  if (regions.size) regioned++;
}
console.log(`derive-tags: continents widened for ${widened} hand-tagged animals`);
console.log(`derive-tags: continents added to ${regioned} animals from Wikipedia text and endemic places`);

const missingExtra: string[] = [];
for (const [habitat, names] of Object.entries(HABITAT_EXTRA)) {
  for (const name of names) {
    const hits = byName.get(normalize(name));
    if (!hits) missingExtra.push(name);
    hits?.forEach((a) => addHabitat(a, habitat));
  }
}
if (missingExtra.length) console.warn(`derive-tags: ${missingExtra.length} habitat-extra names not in the dataset (fine): ${missingExtra.slice(0, 12).join(', ')}…`);

// ---------------------------------------------------------------- extra aliases (breeds, nicknames)
const missingAlias: string[] = [];
for (const [name, extra] of Object.entries(EXTRA_ALIASES)) {
  const a = animals.find((x) => normalize(x.name) === normalize(name));
  if (!a) {
    missingAlias.push(name);
    continue;
  }
  const have = new Set(a.aliases.map(normalize));
  for (const al of extra) if (!have.has(normalize(al))) a.aliases.push(al);
}
if (missingAlias.length) console.warn(`derive-tags: alias targets not in the dataset: ${missingAlias.join(', ')}`);

// ---------------------------------------------------------------- body, behaviour and diet by class and group
// Hand tags cover the famous animals; bulk-imported species had none, so "a
// mammal with fur" missed thousands of real answers. These follow from what
// kind of animal it is (every bird has feathers, every bovid hooves).
const NO_FUR = /\b(hippopotamus|rhinoceros|elephant|naked mole|armadillo|pangolin|walrus|manatee|dugong)\b/;
const FLIGHTLESS = /\b(kiwi|kakapo|ostrich|emu|rhea|cassowary|steamer duck|takahe|weka|flightless|dodo)\b/;
const SCALELESS_FISH = /\b(eel|lamprey|hagfish|catfish|shark|ray|skate|chimaera|ratfish)\b/;
const BY_GROUP: Record<string, string[]> = {
  owl: ['diet:carnivore', 'behavior:nocturnal'], raptor: ['diet:carnivore'], heron: ['diet:piscivore'], kingfisher: ['diet:piscivore'],
  hummingbird: ['diet:nectar'], sunbird: ['diet:nectar'], penguin: ['trait:cannot-fly', 'behavior:swims', 'diet:piscivore'], ratite: ['trait:cannot-fly'],
  seabird: ['behavior:swims'], waterfowl: ['behavior:swims', 'feature:webbed-feet'],
  bat: ['behavior:flies', 'feature:wings', 'behavior:nocturnal'], cat: ['diet:carnivore', 'feature:claws', 'feature:whiskers'],
  canid: ['diet:carnivore'], cetacean: ['behavior:swims', 'feature:fins'], pinniped: ['behavior:swims', 'feature:whiskers', 'diet:piscivore'],
  deer: ['diet:herbivore', 'feature:hooves', 'feature:antlers'], bovid: ['diet:herbivore', 'feature:hooves', 'feature:horns'], pig: ['feature:hooves'],
  lagomorph: ['diet:herbivore', 'behavior:jumps'], squirrel: ['behavior:climbs'], marsupial: ['feature:pouch'], 'great-ape': ['behavior:climbs'],
  snake: ['feature:no-legs', 'diet:carnivore'], viper: ['feature:venom', 'feature:no-legs', 'diet:carnivore'], elapid: ['feature:venom', 'feature:no-legs', 'diet:carnivore'],
  crocodilian: ['diet:carnivore', 'behavior:swims'], turtle: ['feature:shell'], frog: ['behavior:jumps'], shark: ['diet:carnivore'],
  spider: ['diet:carnivore'], scorpion: ['feature:venom', 'diet:carnivore'], cephalopod: ['feature:tentacles', 'feature:ink', 'behavior:swims'],
  bivalve: ['feature:shell', 'diet:filter-feeder'], crab: ['feature:shell', 'feature:claws'], 'decapod-lobster': ['feature:shell', 'feature:claws'],
  jellyfish: ['feature:tentacles'], lepidoptera: ['feature:wings', 'behavior:flies'], odonata: ['feature:wings', 'behavior:flies', 'diet:carnivore'],
};
const dietFile = join(ROOT, 'data-sources', 'wikipedia-diets.json');
const minedDiets: Record<string, string[]> = existsSync(dietFile) ? JSON.parse(readFileSync(dietFile, 'utf8')) : {};
const traitFile = join(ROOT, 'data-sources', 'wikipedia-traits.json');
const minedTraits: Record<string, string[]> = existsSync(traitFile) ? JSON.parse(readFileSync(traitFile, 'utf8')) : {};
let bodyTagged = 0;
for (const a of animals) {
  const before = a.tags.length;
  const tags = new Set(a.tags);
  const name = normalize(a.name);
  const has = (g: string) => tags.has(`group:${g}`);
  if (a.class === 'mammal' && !has('cetacean') && !NO_FUR.test(name)) tags.add('feature:fur');
  if (a.class === 'bird') {
    ['feature:feathers', 'feature:wings', 'feature:beak'].forEach((t) => tags.add(t));
    const grounded = tags.has('trait:cannot-fly') || has('penguin') || has('ratite') || FLIGHTLESS.test(name);
    if (!grounded) tags.add('behavior:flies');
  }
  if (a.class === 'fish') {
    tags.add('feature:fins');
    tags.add('behavior:swims');
    if (!SCALELESS_FISH.test(name) && !has('shark') && !has('ray') && !has('eel') && !has('catfish')) tags.add('feature:scales');
  }
  if (a.class === 'reptile' && !has('turtle')) tags.add('feature:scales');
  if (a.class === 'arachnid') tags.add('feature:eight-legs');
  if (a.class === 'amphibian') tags.add('behavior:swims');
  for (const [g, add] of Object.entries(BY_GROUP)) if (has(g)) add.forEach((t) => tags.add(t));
  // A group's diet only fills a gap; it never overrides a hand-tagged one.
  const diets = [...tags].filter((t) => t.startsWith('diet:'));
  const handDiets = a.tags.filter((t) => t.startsWith('diet:'));
  if (handDiets.length) for (const d of diets) if (!handDiets.includes(d)) tags.delete(d);
  if (tags.has('trait:cannot-fly')) tags.delete('behavior:flies');
  // Still no diet: what its Wikipedia article says it eats.
  if (![...tags].some((t) => t.startsWith('diet:'))) (minedDiets[a.id] ?? []).forEach((d) => tags.add(`diet:${d}`));
  // Behaviours its article states outright ("mainly nocturnal", "a good swimmer").
  for (const t of minedTraits[a.id] ?? []) {
    if (t === 'behavior:solitary' && (tags.has('behavior:colony') || tags.has('behavior:herd') || tags.has('behavior:pack'))) continue;
    tags.add(t);
  }
  a.tags = [...tags];
  if (a.tags.length > before) bodyTagged++;
}
console.log(`derive-tags: body/behaviour/diet tags added to ${bodyTagged} animals`);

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
