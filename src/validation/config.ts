/**
 * Spelling-correction tuning. Every threshold the resolver uses lives here so
 * it can be adjusted (and tested) in one place.
 */

/** Inputs of this many letters or fewer are matched exactly, never corrected. */
export const EXACT_ONLY_MAX_LENGTH = 3;

/** Max edit distance allowed for an input of the given (compact) length. */
export function maxEditDistance(length: number): number {
  if (length <= EXACT_ONLY_MAX_LENGTH) return 0; // 1–3 letters: exact only
  if (length <= 5) return 1; // 4–5 letters
  if (length <= 8) return 2; // 6–8 letters
  if (length >= 12) return 3; // 12+ letters
  return 2; // 9–11 letters
}

/** Largest distance the symmetric-delete index is built for. */
export const MAX_INDEX_DISTANCE = 3;

/** Weighted edit costs used to rank candidates (lower = more likely). */
export const COSTS = {
  insert: 1,
  delete: 1,
  substitute: 1,
  /** Substituting a key physically next to the intended one on QWERTY. */
  adjacentKeySubstitute: 0.55,
  /** Swapping one vowel for another (pengwin/penguin style). */
  vowelSubstitute: 0.7,
  /** Swapping two neighbouring letters (elphant -> elephnat). */
  transpose: 0.6,
  /** Inserting or dropping a letter that duplicates its neighbour (girafe). */
  doubledLetter: 0.45,
  /** Inserting or dropping a space inside a multi-word name. */
  space: 0.2,
} as const;

/** Subtracted from a candidate's cost when its phonetic key matches the input's. */
export const PHONETIC_BONUS = 0.6;

/**
 * Candidates found only through phonetic matching may exceed the length
 * threshold by this much (raw edit distance) — "fezant" -> pheasant.
 */
export const PHONETIC_EXTRA_DISTANCE = 2;

/** A phonetic-only candidate must still score at or under this weighted cost. */
export const PHONETIC_MAX_COST = 3;

/**
 * If the runner-up candidate (a different animal) scores within this margin
 * of the best one, the result is ambiguous and the player must choose.
 */
export const AMBIGUITY_MARGIN = 0.3;

/** Maximum number of choices shown in a "Did you mean…?" prompt. */
export const MAX_AMBIGUOUS_CHOICES = 3;

/**
 * A correction is rejected when its weighted cost per letter typed exceeds
 * this, even if the raw edit distance is inside the length threshold. Stops
 * ordinary words from being "corrected" into rare animals
 * (banana -> jacana, window -> minnow) while real typos stay well under it.
 */
export const MAX_COST_PER_LETTER = 0.25;

/**
 * Category words that are not a specific animal. They are rejected with a
 * hint instead of being counted or "corrected" into a lookalike
 * (bird -> jird/gerbil). Plural forms are handled by the resolver.
 */
export const GENERIC_WORDS: Record<string, string> = {
  animal: 'animal',
  creature: 'animal',
  beast: 'animal',
  critter: 'animal',
  wildlife: 'animal',
  pet: 'animal',
  mammal: 'mammal',
  bird: 'bird',
  birdie: 'bird',
  fowl: 'bird',
  fish: 'fish',
  reptile: 'reptile',
  amphibian: 'amphibian',
  insect: 'insect',
  bug: 'insect',
  invertebrate: 'invertebrate',
  arachnid: 'arachnid',
  mollusc: 'mollusc',
  mollusk: 'mollusc',
  crustacean: 'crustacean',
  rodent: 'rodent',
  primate: 'primate',
  predator: 'animal',
  prey: 'animal',
  herbivore: 'animal',
  carnivore: 'animal',
  omnivore: 'animal',
  marsupial: 'marsupial',
  vertebrate: 'animal',
  songbird: 'bird',
  waterbird: 'bird',
  seabird: 'bird',
  raptor: 'bird',
  'bird of prey': 'bird',
  'big cat': 'cat',
  ape: 'primate',
};

/**
 * A correction may only change the FIRST letter when the replacement is a
 * neighbouring key or the words sound alike. People almost never mistype the
 * first letter, so "bird" -> "jird" is a different word, not a typo.
 */
export const PROTECT_FIRST_LETTER = true;

/**
 * Short inputs (4–6 letters) get only "cheap" corrections: a neighbouring key,
 * a vowel swap, a transposition, a doubled letter (cost <= this), or a single
 * missing/extra letter. A full consonant swap is too likely to be a different
 * real word (word -> worm, hind -> hound).
 */
export const SHORT_WORD_MAX_LETTERS = 6;
export const SHORT_WORD_MAX_COST = 0.7;

/**
 * Index depth for bulk-imported species (`animal.source` set): their names
 * are corrected by at most this many edits and never phonetically. Keeps the
 * index small for thousands of obscure names and avoids "correcting" ordinary
 * words into them.
 */
export const BULK_INDEX_DEPTH = 1;

/** Index depth for aliases (and bulk names): one edit away from a known spelling. */
export const ALIAS_INDEX_DEPTH = BULK_INDEX_DEPTH;
