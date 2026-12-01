/**
 * Generates src/data/prompts.json.
 *
 * Prompts are built from COMPONENTS: a group of tags plus how it reads
 * ("from the Amazon rainforest", "heavier than an adult human (over 70 kg)",
 * "a kind of shark"). Prompts are single components or allowed pairs
 * (see PAIRS), e.g. "Name a bird from the Amazon rainforest".
 *
 * Rarity is ranked per prompt at runtime (src/game/tiers.ts), so the only
 * requirement here is a big enough pool for that pyramid to work: at least
 * MIN_PROMPT_POOL answers (MIN_KIND_POOL for "a kind of shark"). Prompts with
 * identical pools are deduped.
 */
import { join } from 'node:path';
import type { Animal, Prompt } from '../src/data/types';
import { promptPool } from '../src/game/pool';
import { rankTiers } from '../src/game/tiers';
import { normalize } from '../src/validation/normalize';
import { existsSync, readFileSync } from 'node:fs';
import { DATA_DIR, ROOT, readJson, slugify, writeJsonLines } from './lib';
import { GROUPS, IUCN } from './source/groups';
import { PHRASES, type Phrase } from './source/prompt-phrases';

const animals = readJson<Animal[]>(join(DATA_DIR, 'animals.json'));

/** Answers a prompt needs: enough for 3+ Trailside, Undergrowth, a Canopy, a long Deep Jungle tail and a Legendary. */
export const MIN_PROMPT_POOL = 100;
/** "Name a kind of shark" pools are naturally smaller. */
export const MIN_KIND_POOL = 100;
/**
 * Knowable prompts: every prompt needs a few answers most players know
 * (popularity is a percentile; 90+ is roughly the 750 best-known animals) and
 * a wider set that curious players know (80+, about 1,750 animals). Without
 * this, "a pigeon whose name has three or more words" passes on pool size
 * alone, though almost nobody can name one.
 */
export const FAMOUS_POPULARITY = 90;
export const MIN_FAMOUS = 3;
export const KNOWN_POPULARITY = 80;
export const MIN_KNOWN = 15;

/** A pair's pool must be at most this share of its smaller part. */
const NARROWING = 0.85;

/** Share of a continent prompt's pool that must be explicitly tagged with it. */
const MIN_EXPLICIT_REGION_SHARE = 0.5;

interface Component {
  key: string;
  group: string;
  tags: string[];
  phrase: Phrase;
}

const comps: Component[] = [];
const add = (group: string, key: string, tags: string[], phrase: Phrase) => comps.push({ group, key, tags, phrase });

// ---------------------------------------------------------------- classes
for (const [tag, p] of Object.entries(PHRASES)) if (tag.startsWith('class:')) add('class', tag, [tag], p);

// ---------------------------------------------------------------- places (concrete)
const MOUNTAIN = 'habitat:mountain|habitat:alpine';
const PLACES: [string, string[], string][] = [
  ['amazon-rainforest', ['habitat:rainforest', 'region:south-america'], 'from the Amazon rainforest'],
  ['congo-rainforest', ['habitat:rainforest', 'region:africa'], 'from the Congo rainforest'],
  ['asian-rainforest', ['habitat:rainforest', 'region:asia'], 'from the rainforests of Southeast Asia'],
  ['african-savanna', ['habitat:savanna', 'region:africa'], 'from the African savanna'],
  ['african-desert', ['habitat:desert', 'region:africa'], 'from the Sahara or another African desert'],
  ['outback', ['habitat:desert|habitat:grassland|habitat:savanna', 'region:australia'], 'from the Australian outback'],
  ['himalayas', [MOUNTAIN, 'region:asia'], 'from the Himalayas or other Asian mountains'],
  ['andes', [MOUNTAIN, 'region:south-america'], 'from the Andes'],
  ['rockies', [MOUNTAIN, 'region:north-america'], 'from the Rocky Mountains'],
  ['alps', [MOUNTAIN, 'region:europe'], 'from the Alps or other European mountains'],
  ['european-woodland', ['habitat:forest', 'region:europe'], 'from European woodlands'],
  ['north-american-forest', ['habitat:forest', 'region:north-america'], 'from North American forests'],
  ['north-american-swamp', ['habitat:wetland', 'region:north-america'], 'from the Everglades or other North American swamps'],
  ['african-rivers', ['habitat:river|habitat:lake|habitat:wetland', 'region:africa'], 'from African rivers, lakes or swamps'],
  ['amazon-river', ['habitat:river|habitat:lake|habitat:wetland', 'region:south-america'], 'from the Amazon River and its floodplains'],
  ['prairie', ['habitat:grassland', 'region:north-america'], 'from the North American prairies'],
  ['steppe', ['region:central-asia'], 'from the steppes and deserts of Central Asia'],
  ['great-barrier-reef', ['habitat:reef', 'region:australia|region:worldwide'], 'from the Great Barrier Reef'],
  ['coral-reef', ['habitat:reef'], 'that lives on coral reefs'],
  ['deep-sea', ['habitat:deep-sea'], 'from the deep sea, far below the sunlight'],
  ['arctic', ['region:arctic'], 'from the Arctic'],
  ['antarctica', ['region:antarctica'], 'from Antarctica or the Southern Ocean'],
  ['madagascar', ['region:madagascar'], 'found only on Madagascar'],
  ['cave', ['habitat:cave'], 'that lives in caves'],
  ['city', ['habitat:urban'], 'you could spot in a city or town'],
  ['farm', ['habitat:farm'], 'you might see on a farm'],
  ['island', ['habitat:island'], 'from a remote island'],
];
for (const [key, tags, text] of PLACES) add('place', `place:${key}`, tags, text.startsWith('that ') ? { that: text.slice(5) } : { prep: text });

// ---------------------------------------------------------------- oceans
for (const [o, label] of [
  ['atlantic', 'the Atlantic Ocean'],
  ['pacific', 'the Pacific Ocean'],
  ['indian', 'the Indian Ocean'],
  ['arctic', 'the Arctic Ocean'],
  ['southern', 'the Southern Ocean around Antarctica'],
] as const) {
  add('ocean', `ocean:${o}`, [`ocean:${o}`], { prep: `found in ${label}` });
}

// ---------------------------------------------------------------- continents
for (const [r, label] of [
  ['africa', 'Africa'],
  ['asia', 'Asia'],
  ['europe', 'Europe'],
  ['north-america', 'North America'],
  ['south-america', 'South America'],
  ['australia', 'Australia or New Zealand'],
] as const) {
  add('continent', `region:${r}`, [`region:${r}`], { prep: `native to ${label}` });
}

// ---------------------------------------------------------------- weight (concrete scale)
add('weight', 'mass:over-70kg', ['mass:over-70kg'], { that: 'is heavier than an adult human (over 70 kg)' });
add('weight', 'mass:over-1t', ['mass:over-1t'], { that: 'weighs more than a car (over 1 tonne)' });
add('weight', 'size:tiny', ['size:tiny'], { that: 'is small enough to sit in the palm of your hand' });

// ---------------------------------------------------------------- names
// "Name a kind of shark": every head word that ends several animal names.
const headCounts = new Map<string, number>();
for (const a of animals) {
  const words = normalize(a.name).split(' ');
  const head = words[words.length - 1];
  if (head.length >= 3) headCounts.set(head, (headCounts.get(head) ?? 0) + 1);
}
// Only for group names everyone knows: the head word must itself be a
// well-known animal ("gecko", "owl", "shark"), not "pitta" or "amazon".
const KIND_MIN_POPULARITY = 75;
const famous = new Set(animals.filter((a) => a.popularity >= KIND_MIN_POPULARITY).map((a) => normalize(a.name)));
for (const [word, n] of headCounts) {
  if (n >= 6 && famous.has(word)) add('kind', `name:kind-${word}`, [`name:kind-${word}`], { subject: `a kind of ${word}` });
}
for (const l of 'abcdefghijklmnoprstuvwyz') {
  add('letters', `letter:${l}`, [`letter:${l}`], { prep: `whose name starts with ${l.toUpperCase()}` });
}
for (const l of 'adehklnrsty') add('letters', `name:ends-${l}`, [`name:ends-${l}`], { prep: `whose name ends in ${l.toUpperCase()}` });
for (const n of [3, 4, 5, 6, 7]) add('letters', `name:letters-${n}`, [`name:letters-${n}`], { prep: `whose name has exactly ${n} letters` });
add('letters', 'name:double-letter', ['name:double-letter'], { prep: 'whose name has a double letter' });
add('letters', 'name:same-ends', ['name:same-ends'], { prep: 'whose name starts and ends with the same letter' });
for (const l of 'zxqjkvw') add('letters', `name:contains-${l}`, [`name:contains-${l}`], { prep: `whose name contains the letter ${l.toUpperCase()}` });
// No "three or more words": such names are almost all obscure species.
add('letters', 'name:one-word', ['name:one-word'], { prep: 'whose name is a single word' });
add('wordplay', 'name:has-color', ['name:has-color'], { prep: 'whose name contains a colour' });
add('wordplay', 'name:contains-animal', ['name:contains-animal'], { prep: 'whose name hides another animal' });
add('wordplay', 'name:contains-fish', ['name:contains-fish', '!class:fish'], { prep: 'with "fish" in its name that isn’t actually a fish' });
// No "at least two words": nearly every animal fits, so it isn't a question.

// ---------------------------------------------------------------- traits, features, behaviour, diet, colour
const VAGUE = new Set([
  'behavior:sings', 'trait:fast', 'feature:claws', 'feature:colorful', 'feature:long-tail', 'feature:camouflage',
  'behavior:solitary', 'size:small', 'size:large', 'size:huge', 'size:tiny',
]);
for (const [tag, p] of Object.entries(PHRASES)) {
  const g = tag.split(':')[0];
  if (!['feature', 'behavior', 'trait', 'diet', 'color'].includes(g) || VAGUE.has(tag)) continue;
  add(g, tag, [tag], p);
}

// ---------------------------------------------------------------- groups, IUCN status, endemic places
for (const g of GROUPS) add('group', `group:${g.key}`, [`group:${g.key}`], { subject: g.subject });
const seenStatus = new Set<string>();
for (const { tag, phrase } of Object.values(IUCN)) {
  if (seenStatus.has(tag) || tag === 'status:least-concern') continue; // "least concern" makes a dull question
  seenStatus.add(tag);
  add('status', tag, [tag], { that: phrase });
}
const enrichFile = join(ROOT, 'data-sources', 'wikidata-enrich.json');
const placeLabels: Record<string, string> = existsSync(enrichFile) ? JSON.parse(readFileSync(enrichFile, 'utf8')).places : {};
const PLACE_NAMES: Record<string, string> = {
  "People's Republic of China": 'China',
  'United States of America': 'United States',
  'Republic of the Congo': 'Republic of the Congo',
  'Kingdom of the Netherlands': 'Netherlands',
  'Federated States of Micronesia': 'Micronesia',
  'Republic of Ireland': 'Ireland',
  'Taiwan, Province of China': 'Taiwan',
};
const endemicCounts = new Map<string, number>();
for (const a of animals) for (const t of a.tags) if (t.startsWith('endemic:')) endemicCounts.set(t, (endemicCounts.get(t) ?? 0) + 1);
for (const [tag, n] of endemicCounts) {
  const raw = placeLabels[tag.slice('endemic:'.length)];
  // Wikidata uses official names; prompts use the everyday ones.
  const label = PLACE_NAMES[raw] ?? raw;
  if (!label || n < 10) continue;
  const the = /^(United|Philippines|Bahamas|Netherlands|Democratic|Republic|Comoros|Seychelles|Maldives|Solomon|Marshall|Gambia|Galápagos|Galapagos|Canary|Azores)/.test(label) ? 'the ' : '';
  add('endemic', tag, [tag], { prep: `found only in ${the}${label}` });
}

// ---------------------------------------------------------------- combos
/** Groups that may be paired (first is the "main" group for family purposes). */
const PAIRS: [string, string][] = [
  // Two broad ideas at most ("a bird native to Africa", "a mammal heavier than
  // an adult human"). Narrow filters (only found in one country, a letter, an
  // IUCN status) stay on their own or with a class, never stacked: "endemic to
  // India and ends in R" leaves almost nothing anyone can think of.
  ['place', 'class'], ['ocean', 'class'], ['continent', 'class'], ['weight', 'class'], ['letters', 'class'],
  ['feature', 'class'], ['behavior', 'class'], ['trait', 'class'], ['diet', 'class'], ['color', 'class'],
  ['place', 'weight'], ['ocean', 'weight'], ['continent', 'weight'],
  ['place', 'diet'], ['ocean', 'diet'], ['continent', 'diet'],
  ['place', 'feature'], ['ocean', 'feature'], ['continent', 'feature'],
  ['place', 'behavior'], ['ocean', 'behavior'], ['continent', 'behavior'],
  ['continent', 'trait'], ['ocean', 'trait'],
  ['kind', 'continent'],
  ['group', 'continent'], ['group', 'place'], ['group', 'ocean'],
  ['status', 'class'], ['endemic', 'class'], ['wordplay', 'class'],
];

/**
 * Three-part prompts: "Name an endangered bird native to Africa", "Name a
 * critically endangered frog whose name starts with A". [subject group,
 * second, third]; each part must narrow the pool.
 */
const TRIPLES: [string, string, string][] = [];
/** Broad on their own ("Name an animal that swims"): only used in pairs. */
const PAIR_ONLY_GROUPS = new Set(['diet', 'feature', 'behavior', 'color', 'trait']);
/** Groups that only stand alone or with a class. */
const SOLO_ONLY = new Set(['trait:pet', 'trait:domestic', 'trait:constellation', 'trait:zodiac', 'trait:extinct']);

export function promptText(parts: Component[]): string {
  let subject = 'an animal';
  const preps: string[] = [];
  const thats: string[] = [];
  for (const c of parts) {
    const p = c.phrase;
    if ('subject' in p) subject = p.subject;
    else if ('prep' in p) preps.push(p.prep);
    else thats.push(p.that);
  }
  // Name rules ("whose name starts with A") always read last:
  // "Name a frog native to Asia that is endangered and whose name starts with A".
  const isName = (p: string) => /\bname\b/.test(p);
  const namePreps = preps.filter(isName);
  const otherPreps = preps.filter((p) => !isName(p));
  let text = `Name ${subject}`;
  if (otherPreps.length) text += ' ' + otherPreps.join(' ');
  if (thats.length) text += ' that ' + thats.join(' and ');
  if (namePreps.length) text += (thats.length ? ' and ' : ' ') + namePreps.join(' and ');
  return text;
}

const famousIn = (pool: Animal[]) => pool.filter((a) => a.popularity >= FAMOUS_POPULARITY).length;

/** Difficulty follows how many answers most players know, not the pool size. */
function grade(pool: Animal[]): { difficulty: 1 | 2 | 3; minPool: number } {
  const famous = famousIn(pool);
  const minPool = pool.length >= 200 ? 150 : pool.length >= 80 ? 60 : MIN_KIND_POOL;
  return { difficulty: famous >= 25 ? 1 : famous >= 12 ? 2 : 3, minPool };
}

/** Big enough, knowable, and the real per-prompt ranking gives a proper pyramid (3+ Trailside and Undergrowth). */
function deepEnough(pool: Animal[], family: string): boolean {
  if (pool.length < (family === 'kind' ? MIN_KIND_POOL : MIN_PROMPT_POOL)) return false;
  if (famousIn(pool) < MIN_FAMOUS) return false;
  if (pool.filter((a) => a.popularity >= KNOWN_POPULARITY).length < MIN_KNOWN) return false;
  const tiers = [...rankTiers(pool).values()];
  return tiers.filter((t) => t === 1).length >= 3 && tiers.filter((t) => t === 2).length >= 3;
}

/** Pairs that add nothing ("found in the Pacific Ocean that swims"). */
function redundant(a: Component, b: Component): boolean {
  const marine = a.group === 'ocean' || a.key === 'place:coral-reef' || a.key === 'place:deep-sea' || a.key === 'place:great-barrier-reef';
  return marine && ['behavior:swims', 'feature:fins'].includes(b.key);
}

// Each component's matching animals are computed once; a pair's pool is the
// intersection. (Re-scanning 10k+ animals for every combination is too slow.)
const masks = new Map<Component, Uint8Array>();
function mask(c: Component): Uint8Array {
  let m = masks.get(c);
  if (!m) {
    m = new Uint8Array(animals.length);
    const hits = new Set(promptPool({ tags: c.tags }, animals));
    animals.forEach((a, i) => (m![i] = hits.has(a) ? 1 : 0));
    masks.set(c, m);
  }
  return m;
}
function poolOf(parts: Component[]): Animal[] {
  const ms = parts.map(mask);
  const out: Animal[] = [];
  for (let i = 0; i < animals.length; i++) if (ms.every((m) => m[i])) out.push(animals[i]);
  return out;
}
const sizeOf = (parts: Component[]) => {
  const ms = parts.map(mask);
  let n = 0;
  for (let i = 0; i < animals.length; i++) if (ms.every((m) => m[i])) n++;
  return n;
};

const prompts: Prompt[] = [];
const seen = new Set<string>();
const rejected = { shallow: 0, region: 0, duplicate: 0 };

function consider(parts: Component[], family: string): void {
  const tags = parts.flatMap((c) => c.tags);
  const pool = poolOf(parts);
  if (!deepEnough(pool, family)) {
    rejected.shallow++;
    return;
  }
  for (const tag of tags.filter((t) => /^region:[a-z-]+$/.test(t) && t !== 'region:worldwide')) {
    const explicit = pool.filter((a) => a.tags.includes(tag)).length;
    if (explicit < pool.length * MIN_EXPLICIT_REGION_SHARE) {
      rejected.region++;
      return;
    }
  }
  const signature = pool.map((a) => a.id).join(',');
  if (seen.has(signature)) {
    rejected.duplicate++;
    return;
  }
  seen.add(signature);
  const { difficulty, minPool } = grade(pool);
  prompts.push({
    id: slugify(parts.map((c) => c.key).join('-').replace(/[!|]/g, '-')),
    text: promptText(parts),
    tags,
    minPool,
    difficulty,
    family,
  });
}

// Singles first so they win dedupe ties over pairs with the same pool.
for (const c of comps) if (!PAIR_ONLY_GROUPS.has(c.group) || SOLO_ONLY.has(c.key)) consider([c], c.group);
for (const [ga, gb] of PAIRS) {
  for (const a of comps.filter((c) => c.group === ga)) {
    for (const b of comps.filter((c) => c.group === gb)) {
      if (a === b || SOLO_ONLY.has(a.key) || SOLO_ONLY.has(b.key) || redundant(a, b)) continue;
      // Class first so it becomes the subject ("a bird from …").
      const parts = gb === 'class' ? [b, a] : [a, b];
      // A group is the subject, so it never pairs with a class or another subject.
      if (ga === 'group' && gb === 'class') continue;
      // A pair must narrow both components...
      const pool = sizeOf(parts);
      const pa = sizeOf([a]);
      const pb = sizeOf([b]);
      // ...by a real amount: "a mammal with fur" is just "a mammal".
      if (pool > NARROWING * Math.min(pa, pb)) continue;
      consider(parts, ga);
    }
  }
}

// Triples, only built on pairs that already make good prompts (keeps it fast).
const goodPairs = new Set(prompts.map((p) => p.id));
const keyOf = (parts: Component[]) => slugify(parts.map((c) => c.key).join('-').replace(/[!|]/g, '-'));
for (const [g1, g2, g3] of TRIPLES) {
  for (const a of comps.filter((c) => c.group === g1)) {
    for (const b of comps.filter((c) => c.group === g2)) {
      if (!goodPairs.has(keyOf([a, b])) && !goodPairs.has(keyOf([b, a]))) continue;
      for (const c of comps.filter((x) => x.group === g3)) {
        if (SOLO_ONLY.has(b.key) || SOLO_ONLY.has(c.key)) continue;
        const parts = [a, b, c];
        const n = sizeOf(parts);
        if (n < MIN_PROMPT_POOL || n === sizeOf([a, b]) || n === sizeOf([a, c]) || n === sizeOf([b, c])) continue;
        consider(parts, g2 === 'status' ? 'status' : g3);
      }
    }
  }
}

// "Name a kind of deer" next to "Name a deer": keep the group (it also takes
// moose and elk) and drop a kind prompt whose answers it mostly covers.
const poolIds = (p: Prompt) => new Set(promptPool(p, animals).map((a) => a.id));
const groupPools = prompts.filter((p) => p.family === 'group' && p.tags.length === 1).map(poolIds);
for (let i = prompts.length - 1; i >= 0; i--) {
  const p = prompts[i];
  if (p.family !== 'kind' || p.tags.length !== 1) continue;
  const ids = [...poolIds(p)];
  if (groupPools.some((g) => ids.filter((id) => g.has(id)).length >= ids.length * 0.6)) {
    prompts.splice(i, 1);
    rejected.duplicate++;
  }
}

prompts.sort((x, y) => x.difficulty - y.difficulty || x.id.localeCompare(y.id));
writeJsonLines(join(DATA_DIR, 'prompts.json'), prompts);
const byDiff = [1, 2, 3].map((d) => prompts.filter((p) => p.difficulty === d).length);
const byFamily = Object.entries(
  prompts.reduce<Record<string, number>>((acc, p) => ((acc[p.family] = (acc[p.family] ?? 0) + 1), acc), {}),
)
  .map(([f, n]) => `${f} ${n}`)
  .join(', ');
console.log(`prompts.json: ${prompts.length} prompts (easy/medium/hard ${byDiff.join(' / ')}); ${byFamily}`);
console.log(`  rejected: ${rejected.shallow} too shallow, ${rejected.region} off-region, ${rejected.duplicate} duplicate pools`);
