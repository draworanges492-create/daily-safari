/**
 * Fetches recent English Wikipedia page views for every animal and stores
 * them in data-sources/wikipedia-pageviews.json. Page views are the game's
 * measure of how well known an animal is: scripts/assign-tiers.ts turns them
 * into rarity tiers. Run occasionally (needs network); the saved file keeps
 * builds offline and reproducible.
 *
 *   npm run data:pageviews              # every animal
 *   npm run data:pageviews -- --missing # only animals not in the file yet
 *
 * Titles: the animal's name is tried first. If that is a disambiguation page
 * or missing, "<name> (<class word>)" and "<name> (animal)" are tried. Manual
 * fixes go in TITLE_OVERRIDES.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { normalize } from '../src/validation/normalize';
import { DATA_DIR, ROOT } from './lib';
import { lookupAll } from './wiki';

const OUT = join(ROOT, 'data-sources', 'wikipedia-pageviews.json');

/** Names whose plain Wikipedia title is a different topic. */
const TITLE_OVERRIDES: Record<string, string> = {
  Turkey: 'Wild turkey',
  Seal: 'Pinniped',
  Crane: 'Crane (bird)',
  Kite: 'Kite (bird)',
  Swift: 'Swift (bird)',
  Python: 'Pythonidae',
  Jaguar: 'Jaguar',
  Robin: 'European robin',
  Bass: 'Largemouth bass',
  Ray: 'Batoidea',
  Mole: 'Mole (animal)',
  Bat: 'Bat',
  Duck: 'Duck',
  Seagull: 'Gull',
  Buffalo: 'African buffalo',
  Angelfish: 'Pterophyllum',
  'Bark Scorpion': 'Centruroides sculpturatus',
  Batfish: 'Ogcocephalidae',
  Beluga: 'Beluga whale',
  'Black Bear': 'American black bear',
  Blackbird: 'Common blackbird',
  Blobfish: 'Psychrolutes marcidus',
  'Blue Butterfly': 'Polyommatinae',
  'Blue Dragon': 'Glaucus atlanticus',
  'Blue Morpho': 'Morpho menelaus',
  Bunting: 'Bunting (bird)',
  Bushbuck: 'Cape bushbuck',
  Bushmaster: 'Lachesis (snake)',
  Canary: 'Domestic canary',
  Caracara: 'Crested caracara',
  Cockle: 'Cockle (bivalve)',
  'Collared Lizard': 'Common collared lizard',
  Copperhead: 'Agkistrodon contortrix',
  'Death Adder': 'Acanthophis',
  Dogfish: 'Squalidae',
  Eland: 'Common eland',
  Elephantfish: 'Mormyridae',
  'Fence Lizard': 'Eastern fence lizard',
  'Fer-de-lance': 'Bothrops asper',
  'Fruit Fly': 'Drosophila melanogaster',
  'Giant African Millipede': 'Archispirostreptus gigas',
  'Giant African Snail': 'Achatina fulica',
  'Giant Centipede': 'Scolopendra gigantea',
  'Golden Frog': 'Panamanian golden frog',
  Goldfinch: 'European goldfinch',
  Grayling: 'Grayling (species)',
  'Green Mamba': 'Eastern green mamba',
  'Harvest Mouse': 'Eurasian harvest mouse',
  Hatchetfish: 'Marine hatchetfish',
  'Hedgehog Tenrec': 'Lesser hedgehog tenrec',
  'House Centipede': 'Scutigera coleoptrata',
  'Ice Fish': 'Channichthyidae',
  Jacana: 'Jacana',
  Knifefish: 'Black ghost knifefish',
  'Leaf-tailed Gecko': 'Uroplatus',
  Mandarinfish: 'Mandarinfish',
  Molly: 'Poecilia sphenops',
  Mudminnow: 'Umbridae',
  'Musk Turtle': 'Common musk turtle',
  Oriole: 'Baltimore oriole',
  'Peacock Butterfly': 'Aglais io',
  Pintail: 'Northern pintail',
  Pleco: 'Hypostomus plecostomus',
  Possum: 'Phalangeriformes',
  'Red Admiral': 'Vanessa atalanta',
  'Red Crab': 'Christmas Island red crab',
  'Rock Python': 'Central African rock python',
  Roller: 'Lilac-breasted roller',
  Sambar: 'Sambar deer',
  'Sea Pig': 'Scotoplanes',
  Sidewinder: 'Crotalus cerastes',
  'Silk Moth': 'Bombyx mori',
  Skipper: 'Skipper (butterfly)',
  'Spadefoot Toad': 'Spadefoot toad',
  Sparrow: 'House sparrow',
  Swallowtail: 'Papilionidae',
  'Tiger Moth': 'Arctiinae',
  'Tripod Fish': 'Bathypterois grallator',
  'Vine Snake': 'Oxybelis',
  'Wall Lizard': 'Common wall lizard',
  'Water Boatman': 'Corixidae',
  Whitefish: 'Lake whitefish',
};

const CLASS_WORD: Record<string, string> = {
  mammal: 'mammal',
  bird: 'bird',
  reptile: 'reptile',
  amphibian: 'amphibian',
  fish: 'fish',
  insect: 'insect',
  arachnid: 'spider',
  mollusc: 'mollusc',
  crustacean: 'crustacean',
  'marine-invertebrate': 'animal',
  'other-invertebrate': 'animal',
};

const allAnimals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
// --missing: only look up animals not yet in the saved file (e.g. new ones).
const onlyMissing = process.argv.includes('--missing');
const saved: Record<string, { title: string; views: number }> =
  onlyMissing && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const animals = allAnimals.filter((a) => !(a.id in saved));
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
// Imported species carry their exact English Wikipedia title.
const enwiki = new Map<string, string>();
const wdFile = join(ROOT, 'data-sources', 'wikidata-species.json');
if (existsSync(wdFile)) {
  for (const r of JSON.parse(readFileSync(wdFile, 'utf8')) as { name: string; enwiki?: string }[]) {
    if (r.enwiki) enwiki.set(normalize(r.name), r.enwiki);
  }
}
const first = (a: Animal) => TITLE_OVERRIDES[a.name] ?? enwiki.get(normalize(a.name)) ?? sentence(a.name);

console.log('pass 1: plain titles');
const pass1 = await lookupAll(animals.map(first));
const retry = animals.filter((a) => {
  const p = pass1.get(first(a));
  return !p || p.missing || p.disambiguation || p.views === null;
});
console.log(`pass 2: ${retry.length} qualified titles`);
const qualified = (a: Animal) => [`${sentence(a.name)} (${CLASS_WORD[a.class]})`, `${sentence(a.name)} (animal)`];
const pass2 = await lookupAll(retry.flatMap(qualified));

const result: Record<string, { title: string; views: number }> = { ...saved };
let unresolved = 0;
for (const a of animals) {
  const candidates = [first(a), ...qualified(a)];
  const hit = candidates
    .map((t) => pass1.get(t) ?? pass2.get(t))
    .find((p) => p && !p.missing && !p.disambiguation && p.views !== null);
  if (hit) result[a.id] = { title: hit.title, views: Math.round(hit.views! * 10) / 10 };
  else unresolved++;
}
const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, JSON.stringify(sorted, null, 1) + '\n');
console.log(`wikipedia-pageviews.json: ${Object.keys(result).length} animals, ${unresolved} unresolved`);
