/**
 * Diet from Wikipedia text: "It feeds mainly on insects and spiders" →
 * insectivore; "an omnivorous bird" → omnivore. Only sentences about eating
 * count. Used for animals with no hand- or group-tagged diet.
 */
const EATING = /\b(diet|feeds?|feeding|fed on|eats?|eating|prey|preys|preying|hunts?|hunting|forag\w*|consum\w*|grazes?|browses?|carnivor\w*|herbivor\w*|omnivor\w*|insectivor\w*|piscivor\w*|frugivor\w*|granivor\w*|nectarivor\w*|scaveng\w*)\b/;
const NOT_DIET = /\b(preyed (on|upon) by|predators? (of|include)|eaten by|hunted by|is hunted|are hunted|hunting of|food for|threat\w*)\b/;

const WORDS: [RegExp, string][] = [
  [/\bomnivor\w*/, 'omnivore'],
  [/\b(small mammals|mammals|rodents|mice|rats|voles|rabbits|hares|lizards|frogs|snakes|birds|nestlings|eggs|deer|antelopes?|ungulates|carrion|meat|prey|crustaceans|crabs|molluscs|snails|squid)\b/, 'meat'],
  [/\b(insectivor\w*|insects?|beetles|ants|termites|caterpillars|larvae|grubs|spiders|invertebrates|worms)\b/, 'insects'],
  [/\b(piscivor\w*|fish(es)?|squid|krill)\b/, 'fish'],
  [/\b(herbivor\w*|frugivor\w*|granivor\w*|grass(es)?|leaves|foliage|fruits?|seeds?|plants?|shoots|roots|bark|algae|berries|nuts|buds|grains?|vegetation)\b/, 'plants'],
  [/\b(nectarivor\w*|nectar|pollen)\b/, 'nectar'],
  [/\b(scaveng\w*|carrion)\b/, 'scavenger'],
  [/\b(plankton|filter[- ]feed\w*|zooplankton)\b/, 'filter'],
];

/** The food named right after an eating verb: "feeds mainly on [insects and seeds]". */
const FOOD_CLAUSE = /\b(?:feeds?|feeding|fed|preys?|preying|subsists?|lives?)\s+(?:\w+\s+){0,2}?(?:on|upon)\s+([^.;:()]{3,90})|\bdiet\s+(?:\w+\s+){0,3}?(?:of|includes?|including|consists? (?:mainly |mostly |largely )?of|is (?:mainly |mostly |largely )?)\s*([^.;:()]{3,90})|\b(?:eats?|eating|consumes?|hunts?|takes?|catches?)\s+((?:mainly |mostly |largely |primarily |chiefly )?[^.;:()]{3,80})/g;
/** Words naming a diet outright ("an omnivorous bird"). */
const EXPLICIT: [RegExp, string][] = [
  [/\bomnivor\w*/, 'omnivore'], [/\bcarnivor\w*/, 'meat'], [/\binsectivor\w*/, 'insects'], [/\bpiscivor\w*/, 'fish'],
  [/\b(herbivor\w*|frugivor\w*|granivor\w*|folivor\w*)/, 'plants'], [/\bnectarivor\w*/, 'nectar'], [/\bscaveng\w*/, 'scavenger'],
  [/\bfilter[- ]feed\w*/, 'filter'],
];

/** Diet tags (without "diet:") from the eating sentences of a text. */
export function dietsFromText(text: string): string[] {
  const n: Record<string, number> = {};
  const bump = (k: string) => (n[k] = (n[k] ?? 0) + 1);
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z])/);
  for (const raw of sentences.slice(0, 400)) {
    const s = raw.toLowerCase();
    if (!EATING.test(s) || NOT_DIET.test(s)) continue;
    const here = new Set<string>();
    for (const [re, key] of EXPLICIT) if (re.test(s)) here.add(key === 'omnivore' ? 'omnivore!' : key);
    for (const m of s.matchAll(FOOD_CLAUSE)) {
      const food = m[1] ?? m[2] ?? m[3] ?? '';
      for (const [re, key] of WORDS) if (key !== 'omnivore' && re.test(food)) here.add(key);
    }
    here.forEach(bump);
  }
  const animal = (n.meat ?? 0) + (n.insects ?? 0) + (n.fish ?? 0);
  const plants = n.plants ?? 0;
  const out = new Set<string>();
  // Omnivore only when said outright or both kinds of food come up repeatedly:
  // one passing "also eats insects" doesn't make a grazer an omnivore.
  if (n['omnivore!'] || (animal >= 2 && plants >= 2)) out.add('omnivore');
  else if (plants > animal) out.add('herbivore');
  else if (animal > 0) out.add('carnivore');
  if ((n.insects ?? 0) >= 1 && !out.has('herbivore')) out.add('insectivore');
  if ((n.fish ?? 0) >= 1 && !out.has('herbivore')) out.add('piscivore');
  if (n.nectar) out.add('nectar');
  if (n.scavenger) out.add('scavenger');
  if (n.filter) out.add('filter-feeder');
  return [...out];
}
