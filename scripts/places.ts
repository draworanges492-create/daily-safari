/**
 * Words in animal names that say where (or in what habitat) an animal lives,
 * shared by split-variants.ts and the importer.
 */
import { normalize } from '../src/validation/normalize';

/** Words in a name that pin an animal to particular regions. */
const PLACE_WORDS: Record<string, string[]> = {
  african: ['region:africa'], cape: ['region:africa'], nile: ['region:africa'], congo: ['region:africa'],
  asian: ['region:asia'], asiatic: ['region:asia'], indian: ['region:asia'], bengal: ['region:asia'], sumatran: ['region:asia'],
  malayan: ['region:asia'], javan: ['region:asia'], chinese: ['region:asia'], japanese: ['region:asia'], siberian: ['region:asia'],
  himalayan: ['region:asia'], arabian: ['region:asia', 'region:africa'], bactrian: ['region:asia', 'region:central-asia'],
  philippine: ['region:asia'], sunda: ['region:asia'], persian: ['region:asia'], bornean: ['region:asia'],
  american: ['region:north-america'], canada: ['region:north-america'], california: ['region:north-america'],
  alaskan: ['region:north-america'], alaska: ['region:north-america'], virginia: ['region:north-america'], maine: ['region:north-america'],
  carolina: ['region:north-america'], arizona: ['region:north-america'], hawaiian: ['region:north-america'],
  amazon: ['region:south-america'], amazonian: ['region:south-america'], andean: ['region:south-america'],
  patagonian: ['region:south-america'], argentine: ['region:south-america'], panamanian: ['region:north-america', 'region:south-america'],
  galapagos: ['region:south-america'],
  european: ['region:europe'], eurasian: ['region:europe', 'region:asia'], scottish: ['region:europe'], pyrenean: ['region:europe'],
  russian: ['region:europe', 'region:asia'], dover: ['region:europe'], alpine: ['region:europe'],
  australian: ['region:australia'], tasmanian: ['region:australia'], 'new zealand': ['region:australia'],
  arctic: ['region:arctic'], antarctic: ['region:antarctica'],
};

export function narrowRegions(tags: string[], name: string): string[] {
  const n = normalize(name);
  const pinned = new Set<string>();
  for (const [word, regions] of Object.entries(PLACE_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(n)) regions.forEach((r) => pinned.add(r));
  }
  if (!pinned.size) return tags;
  return [...tags.filter((t) => !t.startsWith('region:')), ...pinned].sort();
}


/** Name words that hint at a habitat ("Desert Iguana", "Reef Stonefish"). */
const HABITAT_WORDS: [RegExp, string][] = [
  [/\breef\b/, 'reef'],
  [/\bdesert\b/, 'desert'],
  [/\bcave\b/, 'cave'],
  [/\b(mountain|alpine|highland)\b/, 'mountain'],
  [/\b(forest|woodland|jungle)\b/, 'forest'],
  [/\brainforest\b/, 'rainforest'],
  [/\b(river|stream|brook)\b/, 'river'],
  [/\blake\b/, 'lake'],
  [/\b(marsh|swamp|bog|wetland)\b/, 'wetland'],
  [/\b(sea|ocean|oceanic|marine)\b/, 'ocean'],
  [/\bsavanna\b/, 'savanna'],
  [/\b(steppe|prairie|grassland|meadow)\b/, 'grassland'],
  [/\b(island|isle)\b/, 'island'],
];

export function habitatsFromName(name: string): string[] {
  const n = normalize(name);
  return HABITAT_WORDS.filter(([re]) => re.test(n)).map(([, h]) => h);
}

const SMALL_WORDS = new Set(['of', 'the', 'and', 'de', 'in', 'on', 'du', 'da', 'des', 'la', 'le', 'van', 'von']);

/** "aaron bauer's bent-toed gecko" -> "Aaron Bauer's Bent-toed Gecko". */
export function titleCaseName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
