/**
 * Continents from Wikipedia text: "It is found in Brazil, Peru and Bolivia" →
 * south-america. Only "where it lives" sentences count (see habitat-text.ts),
 * never ones about introductions or threats.
 *
 * Madagascar is its own region in the game; New Guinea, Russia and Turkey are
 * left out because they don't sit cleanly in one prompt continent.
 */
import { SKIP, WHERE } from './habitat-text';

const AF = 'africa', AS = 'asia', EU = 'europe', NA = 'north-america', SA = 'south-america', AU = 'australia', MG = 'madagascar';

const PLACES: Record<string, string> = {
  // Africa
  Africa: AF, 'sub-Saharan': AF, Sahara: AF, Sahel: AF, 'Congo Basin': AF, Algeria: AF, Angola: AF, Benin: AF, Botswana: AF,
  'Burkina Faso': AF, Burundi: AF, Cameroon: AF, 'Central African Republic': AF, Chad: AF, Congo: AF, 'Ivory Coast': AF,
  "Côte d'Ivoire": AF, Djibouti: AF, Egypt: AF, 'Equatorial Guinea': AF, Eritrea: AF, Eswatini: AF, Swaziland: AF, Ethiopia: AF,
  Gabon: AF, Gambia: AF, Ghana: AF, 'Guinea-Bissau': AF, Kenya: AF, Lesotho: AF, Liberia: AF, Libya: AF, Malawi: AF, Mali: AF,
  Mauritania: AF, Morocco: AF, Mozambique: AF, Namibia: AF, Niger: AF, Nigeria: AF, Rwanda: AF, Senegal: AF, 'Sierra Leone': AF,
  Somalia: AF, 'South Africa': AF, 'South Sudan': AF, Sudan: AF, Tanzania: AF, Togo: AF, Tunisia: AF, Uganda: AF, Zambia: AF,
  Zimbabwe: AF, Serengeti: AF, Kalahari: AF, Namib: AF, 'Lake Victoria': AF, 'Lake Malawi': AF, 'Lake Tanganyika': AF,
  // Madagascar
  Madagascar: MG,
  // Asia
  Asia: AS, 'Southeast Asia': AS, 'South Asia': AS, 'East Asia': AS, 'Indian subcontinent': AS, Himalayas: AS, Himalaya: AS,
  Siberia: AS, Afghanistan: AS, Bangladesh: AS, Bhutan: AS, Borneo: AS, Brunei: AS, Cambodia: AS, China: AS, India: AS,
  Indonesia: AS, Iran: AS, Iraq: AS, Israel: AS, Japan: AS, Jordan: AS, Kazakhstan: AS, Korea: AS, Kyrgyzstan: AS, Laos: AS,
  Lebanon: AS, Malaysia: AS, 'Malay Peninsula': AS, Mongolia: AS, Myanmar: AS, Burma: AS, Nepal: AS, Oman: AS, Pakistan: AS,
  Philippines: AS, 'Saudi Arabia': AS, Arabia: AS, 'Arabian Peninsula': AS, Singapore: AS, 'Sri Lanka': AS, Sumatra: AS, Java: AS,
  Sulawesi: AS, Syria: AS, Taiwan: AS, Tajikistan: AS, Thailand: AS, Tibet: AS, Turkmenistan: AS, Uzbekistan: AS, Vietnam: AS,
  Yemen: AS, Hainan: AS, 'Andaman Islands': AS,
  // Europe
  Europe: EU, Albania: EU, Austria: EU, Belgium: EU, Bulgaria: EU, Croatia: EU, Czechia: EU, 'Czech Republic': EU, Denmark: EU,
  Estonia: EU, Finland: EU, France: EU, Germany: EU, Greece: EU, Hungary: EU, Iceland: EU, Ireland: EU, Italy: EU, Latvia: EU,
  Lithuania: EU, Netherlands: EU, Norway: EU, Poland: EU, Portugal: EU, Romania: EU, Scandinavia: EU, Serbia: EU, Slovakia: EU,
  Slovenia: EU, Spain: EU, Sweden: EU, Switzerland: EU, 'United Kingdom': EU, Britain: EU, 'Great Britain': EU, England: EU,
  Scotland: EU, Wales: EU, Ukraine: EU, Belarus: EU, Alps: EU, Pyrenees: EU, Balkans: EU, 'Iberian Peninsula': EU, Mediterranean: EU,
  // North America (with Central America and the Caribbean)
  'North America': NA, 'Central America': NA, Caribbean: NA, 'West Indies': NA, Canada: NA, 'United States': NA, Alaska: NA,
  Mexico: NA, Guatemala: NA, Belize: NA, Honduras: NA, 'El Salvador': NA, Nicaragua: NA, 'Costa Rica': NA, Panama: NA, Cuba: NA,
  Jamaica: NA, Hispaniola: NA, Haiti: NA, 'Dominican Republic': NA, 'Puerto Rico': NA, Bahamas: NA, Florida: NA, California: NA,
  Texas: NA, Arizona: NA, 'New Mexico': NA, Ontario: NA, Quebec: NA, 'British Columbia': NA, 'Rocky Mountains': NA, Appalachian: NA,
  'Great Lakes': NA, Everglades: NA, Mississippi: NA,
  // South America
  'South America': SA, Amazon: SA, Amazonia: SA, Andes: SA, Argentina: SA, Bolivia: SA, Brazil: SA, Chile: SA, Colombia: SA,
  Ecuador: SA, Guyana: SA, Suriname: SA, 'French Guiana': SA, Paraguay: SA, Peru: SA, Uruguay: SA, Venezuela: SA, Patagonia: SA,
  Pantanal: SA, 'Atlantic Forest': SA, Galápagos: SA, Galapagos: SA, Orinoco: SA,
  // Australia and New Zealand
  Australia: AU, 'New Zealand': AU, Tasmania: AU, Queensland: AU, 'New South Wales': AU, Victoria: AU, 'Western Australia': AU,
  'Northern Territory': AU, 'South Australia': AU,
  'Middle East': AS, Mesoamerica: NA, 'Indochina': AS, 'Horn of Africa': AF, 'West Africa': AF, 'East Africa': AF,
};

// Longest first, so "South Africa" is read before "Africa", "New Mexico" before "Mexico".
const NAMES = Object.keys(PLACES).sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RE = new RegExp(`(?<![\\w-])(${NAMES.map(escape).join('|')})(?![\\w-])`, 'g');
/** Words that make a place name mean something else ("Lake Victoria" is handled above; "Victoria" the state needs care). */
const NOT_PLACE = /\b(Victoria (Falls|crowned|amazonica)|Amazon (parrot|molly|kingfisher|river dolphin)|Java (sparrow)|Congo (eel|tetra))\b/g;

/** Places it was brought to, not where it comes from. */
const NOT_NATIVE = /\b(introduc\w*|established|invad\w*|invasive|spread (to|into)|non-native|pest|feral|naturali[sz]ed|escaped|released|farmed|farms?|vagrants?|accidental|rare visitor|occasionally)\b/;

/** Sentences about an animal's range that WHERE misses ("native to North America"). */
const RANGE = /\b(native (to|of)|endemic (to|of)|resident breeders? in|breeds? (across|throughout)|ranges? (from|across|throughout|over|in)|distributed|distribution|occurs? (across|throughout)|resident in)\b/;
/** "An African parrot", "a South American penguin": only in the opening sentence. */
const ADJ: Record<string, string> = {
  African: AF, Asian: AS, European: EU, 'North American': NA, 'Central American': NA, 'South American': SA, Australian: AU, Malagasy: MG,
};
const ADJ_RE = new RegExp(`\\b(?:is|was|are) (?:a|an|the)? ?(?:[\\w-]+ ){0,3}?(${Object.keys(ADJ).sort((a, b) => b.length - a.length).join('|')}) `);

/** Continents named in the "where it lives" sentences of a text. */
export function regionsFromText(text: string, minSentences = 1): string[] {
  const counts = regionCounts(text);
  return Object.keys(counts).filter((r) => counts[r] >= minSentences);
}

/** In how many "where it lives" sentences each continent is named. */
export function regionCounts(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z])/);
  sentences.forEach((raw, i) => {
    const lower = raw.toLowerCase();
    if (SKIP.test(lower) || NOT_NATIVE.test(lower)) return;
    const here = new Set<string>();
    if (i === 0) {
      const adj = raw.match(ADJ_RE);
      if (adj) here.add(ADJ[adj[1]]);
    }
    const where = WHERE.test(lower);
    const range = RANGE.test(lower) && !/\b(no|nor|not|namely|related|relatives?|other species|congeners?|sister species|models?|niche)\b/.test(lower);
    if (where || range) {
      for (const m of raw.replace(NOT_PLACE, '').matchAll(RE)) here.add(PLACES[m[1]]);
      if (/\bthe Americas\b/.test(raw)) [NA, SA].forEach((r) => here.add(r));
    }
    // Range and lead-adjective sentences count half: enough to place an
    // untagged animal, not enough on their own to widen a hand-tagged one.
    for (const r of here) counts[r] = (counts[r] ?? 0) + (where ? 1 : 0.5);
  });
  return counts;
}

/** Continent of a place name (for endemic tags), if it has one. */
export function regionOfPlace(label: string): string | undefined {
  RE.lastIndex = 0;
  const m = RE.exec(label);
  return m ? PLACES[m[1]] : undefined;
}
