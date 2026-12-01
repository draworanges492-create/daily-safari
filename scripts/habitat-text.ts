/**
 * Reads habitats out of Wikipedia text: "Its natural habitats are subtropical
 * or tropical moist lowland forests and rivers." → rainforest, forest, river.
 *
 * Only sentences that talk about where the animal lives are used, and never
 * ones about threats ("habitat loss to urban development" is not a city).
 */

/** Sentences that say where an animal lives. */
export const WHERE = /\b(habitats?|inhabits?|inhabiting|found (in|on|along|throughout|across|near)|lives? (in|on|along|near)|living in|occurs? (in|on|along)|occurring in|common (in|on)|frequents?|dwell|nests? (in|on)|breeds? (in|on)|roosts? (in|on)|resident (in|of)|adapted to|thrives? in|visits?|seen in)\b/;
/** Sentences about threats or other species. */
export const SKIP = /\b(threat\w*|habitat (loss|destruction|degradation)|loss of|destruction|deforestation|logging|conversion|development|encroach\w*|fragmentation|declin\w*|extinct\w*|fossils?|introduced (to|into)|invasive|zoos?|captiv\w*|aquari\w*|museum|named after|film|song|novel)\b/;

const HABITAT_WORDS: [RegExp, string[]][] = [
  [/\b(tropical|subtropical) (or tropical )?(moist|wet) (lowland |montane )?forests?|\brain ?forests?|\bjungles?\b|\bcloud forests?/, ['rainforest', 'forest']],
  [/\bforests?\b|\bwoodlands?\b|\bwoods\b|\btaiga\b|\bforested\b/, ['forest']],
  [/\bsavann?as?\b/, ['savanna']],
  [/\bgrasslands?\b|\bmeadows?\b|\bprairies?\b|\bsteppes?\b|\bpampas\b/, ['grassland']],
  [/\bdeserts?\b|\barid\b/, ['desert']],
  [/\bwetlands?\b|\bmarsh(es|y|land)?\b|\bswamps?\b|\bbogs?\b|\bmangroves?\b|\bpeatlands?\b/, ['wetland']],
  [/\brivers?\b|\bstreams?\b|\bcreeks?\b|\briverine\b/, ['river']],
  [/\blakes?\b|\bponds?\b/, ['lake']],
  [/\bfresh ?water\b/, ['freshwater']],
  [/\boceans?\b|\bmarine\b|\bseas\b|\bopen sea\b|\bpelagic\b|\boffshore\b|\bsea(?! level)\b/, ['ocean']],
  [/\breefs?\b/, ['reef']],
  [/\bdeep[- ]sea\b|\babyssal\b|\bbathyal\b/, ['deep-sea']],
  [/\bcoasts?\b|\bcoastal\b|\bshores?\b|\bshoreline\b|\bbeach(es)?\b|\bintertidal\b|\bestuar(y|ies|ine)\b|\blagoons?\b|\brocky shores?\b/, ['coast']],
  [/\bmountains?\b|\bmontane\b|\bhighlands?\b|\bmountainous\b/, ['mountain']],
  [/\balpine\b/, ['alpine', 'mountain']],
  [/\btundra\b/, ['tundra']],
  [/\bpack ice\b|\bsea ice\b|\bice floes?\b|\bpolar\b/, ['polar']],
  [/\bcaves?\b|\bcaverns?\b/, ['cave']],
  [/\burban\b|\bcities\b|\btowns and cities\b|\bcities and towns\b|\bsuburb(s|an)?\b|\bcity parks?\b|\b(parks|lawns) and gardens\b|\bgardens and parks\b|\bhuman (habitation|settlements?|dwellings?)\b|\b(in|on|around) (houses|buildings)\b|\b(?<!rural |botanical |botanic |subsistence )gardens\b|\bbuilt-up\b/, ['urban']],
  [/\bfarm(s|land|lands)?\b|\bagricultural\b|\bplantations?\b|\bpastures?\b|\bcultivated\b|\barable\b|\bcrop ?fields?\b|\brural gardens?\b|\borchards?\b/, ['farm']],
];

/** Habitats named in the "where it lives" sentences of a text. */
export function habitatsFromText(text: string): string[] {
  const found = new Set<string>();
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z])/);
  for (const raw of sentences) {
    const s = raw.toLowerCase();
    if (!WHERE.test(s) || SKIP.test(s)) continue;
    for (const [re, habitats] of HABITAT_WORDS) if (re.test(s)) habitats.forEach((h) => found.add(h));
  }
  return [...found];
}
