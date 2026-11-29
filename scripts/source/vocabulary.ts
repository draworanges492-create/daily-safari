/**
 * Short tokens used in scripts/source/*.txt, expanded to full tags.
 * Add a token here before using it in the source files.
 */
export const CLASS_TOKENS: Record<string, string> = {
  mam: 'mammal',
  bird: 'bird',
  rep: 'reptile',
  amph: 'amphibian',
  fish: 'fish',
  ins: 'insect',
  arach: 'arachnid',
  moll: 'mollusc',
  crus: 'crustacean',
  minv: 'marine-invertebrate',
  inv: 'other-invertebrate',
};

export const HABITAT_TOKENS: Record<string, string> = Object.fromEntries(
  [
    'ocean', 'reef', 'deep-sea', 'freshwater', 'river', 'lake', 'wetland', 'forest',
    'rainforest', 'savanna', 'grassland', 'desert', 'mountain', 'alpine', 'tundra',
    'polar', 'farm', 'urban', 'cave', 'coast', 'island', 'home', 'underground',
  ].map((h) => [h.replace('-', ''), h]),
);

const group = (prefix: string, words: string[]) =>
  Object.fromEntries(words.map((w) => [w, `${prefix}:${w}`]));

export const TAG_TOKENS: Record<string, string> = {
  ...group('diet', ['carnivore', 'herbivore', 'omnivore', 'insectivore', 'piscivore', 'scavenger']),
  filter: 'diet:filter-feeder',
  nectar: 'diet:nectar',
  ...group('feature', [
    'stripes', 'spots', 'horns', 'antlers', 'tusks', 'shell', 'wings', 'venom', 'trunk',
    'mane', 'pouch', 'quills', 'scales', 'fur', 'beak', 'tentacles', 'claws', 'hump', 'fins',
    'whiskers', 'armor', 'spines', 'hooves', 'crest', 'ink', 'electric',
  ]),
  longneck: 'feature:long-neck',
  eightlegs: 'feature:eight-legs',
  nolegs: 'feature:no-legs',
  glow: 'feature:bioluminescent',
  longtail: 'feature:long-tail',
  camo: 'feature:camouflage',
  colorful: 'feature:colorful',
  blackwhite: 'feature:black-and-white',
  webbed: 'feature:webbed-feet',
  poison: 'feature:poisonous',
  regrow: 'feature:regenerates',
  ...group('behavior', [
    'nocturnal', 'hibernates', 'migrates', 'swims', 'climbs', 'burrows', 'flies', 'pack',
    'solitary', 'sings', 'glides', 'jumps', 'herd', 'colony', 'mimic', 'builds',
  ]),
  changecolor: 'behavior:changes-color',
  hangs: 'behavior:hangs-upside-down',
  cannotfly: 'trait:cannot-fly',
  ...group('trait', ['domestic', 'pet', 'farm', 'endangered', 'extinct', 'constellation', 'zodiac', 'fast']),
  ...group('size', ['tiny', 'small', 'medium', 'large', 'huge']),
  ...group('color', ['black', 'white', 'red', 'orange', 'yellow', 'green', 'blue', 'pink', 'brown', 'gray']),
  ...group('region', ['africa', 'asia', 'europe', 'australia', 'antarctica', 'arctic', 'madagascar', 'worldwide']),
  nam: 'region:north-america',
  sam: 'region:south-america',
  casia: 'region:central-asia',
};
