/**
 * Behaviours and weight from Wikipedia text: "It is mainly nocturnal" →
 * nocturnal; "Adults weigh 90–150 kg" → heavier than a human. Used to fill
 * gaps in the hand tags so correct answers aren't turned away.
 *
 * Each behaviour needs a sentence that says it of the animal itself, and is
 * skipped when the sentence negates it ("does not hibernate", "non-venomous").
 */

const NEGATED = /\b(not|never|no|non-?|nor|rarely|unlike|neither|without|lacks?|instead of)\b/;

const BEHAVIOURS: [string, RegExp, RegExp?][] = [
  ['behavior:nocturnal', /\b(is|are|being|mainly|mostly|largely|primarily|chiefly|strictly|exclusively|usually|generally|highly|predominantly|fully) nocturnal\b|\bactive (at|during the) night\b|\bnocturnal (animal|species|mammal|bird|lizard|snake|frog|insect|moth|primate|rodent|marsupial)\b/],
  ['behavior:climbs', /\b(is|are|mainly|mostly|largely|primarily|highly|fully|exclusively|strictly|predominantly) arboreal\b|\barboreal (animal|species|mammal|lizard|snake|frog|primate|rodent|marsupial)\b|\b(good|excellent|skilled|agile|adept|expert) climbers?\b|\bclimbs? trees\b/],
  ['behavior:hibernates', /\bhibernat(es?|ion|ing)\b|\bwinter (sleep|dormancy|torpor)\b/, /\b(whether|myth|believed|thought|other)\b/],
  ['behavior:migrates', /\b(is|are|highly|strongly|mainly|largely|mostly|fully|long-distance) migratory\b|\bmigratory (bird|fish|population)s?\b|\blong-distance migrants?\b|\bmigrates? (south|north|southwards?|northwards?|in (autumn|winter|spring)|long distances)\b/, /\b(partially|partly) migratory\b|\bconvention\b|\bwild animals\b|\bcurlew\b|\bderive\w*\b/],
  ['behavior:burrows', /\b(digs?|dig|excavates?|excavating|digging) (its |their |a |an |own )*(burrows?|tunnels?|dens?)\b|\b(lives?|living|spends? \w+ time) (in|inside) (a |its |their |self-dug )?burrows?\b|\b(is|are) (a )?(fossorial|burrowing)\b/],
  ['behavior:swims', /\b(good|strong|excellent|powerful|capable|agile|adept|expert|proficient|skilled) swimmers?\b|\bswims? (well|strongly|readily|fast|underwater)\b|\b(is|are) (semi-?)?aquatic\b/, /\b(larvae?|nymphs?|naiads?)\b/],
  ['behavior:solitary', /\b(is|are|mainly|mostly|largely|generally|usually|typically|primarily) solitary\b|\bsolitary (animal|species|lifestyle|existence|creature|hunter|nature)\b|\blives? (alone|solitarily)\b/, /\b(males?|females?|bulls?|cows|adult males)\b/],
  ['behavior:herd', /\b(lives?|living|travels?|graze|grazes|found|move|moves) in (large |small |mixed |big )?herds\b|\bherds of (up to |about |around )?\d/],
  ['behavior:colony', /\b(nests?|breeds?|breeding|lives?|living|roosts?) in (large |dense |small |loose )?colonies\b|\b(is|are) (a )?colonial\b|\bcolonial (nester|breeder|nesting|breeding)\b/],
  ['feature:venom', /\b(is|are) (a |an )?([\w-]+,? ){0,3}venomous\b/, /\b(mistaken|resembl\w*|mimic\w*|bites? (from|of)|immune|resist\w*)\b/],
];
/** Song only counts for birds. */
const SINGS = /\b(its|their) songs? (is|are|consists?|includes?|varies|vary|sounds?)\b|\bsongbirds?\b|\bthe males? sings?\b|\bsings? (from|on|at|during)\b/;

/** Weight phrases: "weighs 90–150 kg", "weigh up to 3.5 tonnes", "weighing 20 g". */
const WEIGHT = /\b(?:weigh(?:s|ing|t of|ts of)?|mass(?:es)? of|body mass (?:is|of)|weighed)\s+(?:(?:about|around|approximately|roughly|between|from|up to|as much as|over|more than|less than|only|just|typically|usually|on average|an average of|average|c\.|ca\.|some)\s+)*([\d.,]+)(?:\s*(?:–|-|to|and)\s*([\d.,]+))?\s*(kg|kilograms?|kilogrammes?|g|grams?|grammes?|t|tonnes?|tons?|lb|lbs|pounds?|oz|ounces?)\b/g;

const UNIT_KG: [RegExp, number][] = [
  [/^(kg|kilogram|kilogramme)s?$/, 1], [/^(g|grams?|grammes?)$/, 0.001], [/^(t|tonnes?|tons?)$/, 1000],
  [/^(lb|lbs|pounds?)$/, 0.4536], [/^(oz|ounces?)$/, 0.02835],
];

/** Typical adult weight in kg (median of the weights the text gives), or null. */
export function weightFromText(text: string): number | null {
  const values: number[] = [];
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z])/);
  for (const raw of sentences.slice(0, 400)) {
    const s = raw.toLowerCase();
    // Eggs, young, prey and record giants are not the typical adult.
    if (/\b(eggs?|chicks?|newborns?|at birth|calves|calf|cubs?|pups?|young|juveniles?|hatchlings?|fry|litter|prey|record|largest (ever|known|recorded)|heaviest (ever|known|recorded)|fossil|extinct|brain|heart|testes|horns?|tusks?|antlers?|liver|meat|catch|carcass)\b/.test(s)) continue;
    for (const m of s.matchAll(WEIGHT)) {
      const lo = parseFloat(m[1].replace(/,/g, ''));
      const hi = m[2] ? parseFloat(m[2].replace(/,/g, '')) : lo;
      const unit = UNIT_KG.find(([re]) => re.test(m[3]))?.[1];
      if (!unit || !isFinite(lo) || !isFinite(hi) || lo <= 0) continue;
      // "1,000–1,500" and "90-150" fine; "3.5" fine; a lone "t" after a year is not a weight.
      if (m[3] === 't' && lo > 300) continue;
      values.push(((lo + Math.max(lo, hi)) / 2) * unit);
    }
  }
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}

/** Behaviour and feature tags from the text (full tags, e.g. "behavior:nocturnal"). */
export function traitsFromText(text: string, animalClass?: string): string[] {
  const out = new Set<string>();
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z])/);
  for (const raw of sentences.slice(0, 400)) {
    const s = raw.toLowerCase();
    // Sentences about other animals or people tell us nothing about this one.
    if (/\b(predators?|preys? on|prey (include|such)|eaten by|hunted by|unlike|compared (to|with)|other species|similar species|relatives?|confused with|some species|a few species|some members|album|film|novel|songwriter|composed|named after)\b/.test(s)) continue;
    for (const [tag, re, skip] of BEHAVIOURS) {
      if (out.has(tag)) continue;
      const m = s.match(re);
      if (!m || (skip && skip.test(s))) continue;
      // A negation in the few words before the match cancels it.
      const before = s.slice(Math.max(0, (m.index ?? 0) - 25), m.index);
      if (NEGATED.test(before) || NEGATED.test(m[0]) || /\bnon-?\s*$/.test(before) || /^non/.test(m[0])) continue;
      out.add(tag);
    }
    if (animalClass === 'bird' && SINGS.test(s)) out.add('behavior:sings');
  }
  return [...out];
}
