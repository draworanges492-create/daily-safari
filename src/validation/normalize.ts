/**
 * One shared normalizer for player input AND dataset names/aliases.
 *
 *   "  Sea-Lion's! " -> "sea lions"
 *   "Ñandú"          -> "nandu"
 */
export function normalize(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/[‐-―_\-/]+/g, ' ') // hyphens, dashes, underscores, slashes -> space
    .replace(/['’`]/g, '') // apostrophes vanish (pere david's -> pere davids)
    .replace(/[^a-z0-9 ]+/g, ' ') // other punctuation -> space
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalized form with all spaces removed: "sea lion" -> "sealion". */
export function compact(normalized: string): string {
  return normalized.replace(/ /g, '');
}

const IRREGULAR_PLURALS: Record<string, string> = {
  mice: 'mouse',
  geese: 'goose',
  oxen: 'ox',
  lice: 'louse',
  octopi: 'octopus',
  octopodes: 'octopus',
  cacti: 'cactus',
  hippopotami: 'hippopotamus',
  platypi: 'platypus',
  larvae: 'larva',
  teeth: 'tooth',
  feet: 'foot',
  people: 'person',
  children: 'child',
  calves: 'calf',
  wolves: 'wolf',
  halves: 'half',
  elves: 'elf',
  dice: 'die',
  fungi: 'fungus',
  nautili: 'nautilus',
};

/**
 * Possible singular forms of the LAST word, most likely first. The resolver
 * tries each against the index, so it is fine to over-generate ("horses" gives
 * both "horse" and "hors"; only "horse" exists).
 */
function singularsOfWord(word: string): string[] {
  const out: string[] = [];
  const irregular = IRREGULAR_PLURALS[word];
  if (irregular) out.push(irregular);
  if (word.length <= 3) return out; // "bus", "ass" etc. stay as typed
  if (word.endsWith('ies')) out.push(word.slice(0, -3) + 'y'); // butterflies
  if (word.endsWith('ves')) {
    out.push(word.slice(0, -3) + 'f'); // wolves
    out.push(word.slice(0, -3) + 'fe');
  }
  if (word.endsWith('es')) {
    out.push(word.slice(0, -1)); // horses -> horse, snakes -> snake
    out.push(word.slice(0, -2)); // foxes -> fox, walruses -> walrus, buffaloes -> buffalo
  } else if (word.endsWith('s') && !word.endsWith('ss')) {
    out.push(word.slice(0, -1)); // cats -> cat
  }
  return out;
}

/**
 * Every lookup form for a normalized input: the input itself first (so an
 * exact "octopus" or "ibis" is never "singularized" away), then singulars.
 */
export function lookupVariants(normalized: string): string[] {
  if (!normalized) return [];
  const words = normalized.split(' ');
  const last = words[words.length - 1];
  const head = words.slice(0, -1);
  const variants = [normalized];
  for (const singular of singularsOfWord(last)) {
    const v = [...head, singular].join(' ');
    if (!variants.includes(v)) variants.push(v);
  }
  return variants;
}

/** Only letters a-z (digits and spaces dropped) — used for length thresholds. */
export function letterCount(normalized: string): number {
  return normalized.replace(/[^a-z]/g, '').length;
}
