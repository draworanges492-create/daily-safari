/**
 * Specific names stored as aliases of a generic animal ("bengal tiger" on
 * Tiger, "red fox" on Fox). Ones with their own Wikipedia article become
 * separate animals (scripts/split-variants.ts) so they can score higher than
 * the generic name. Synonyms that redirect to the generic article stay
 * aliases.
 */
import type { Animal } from '../src/data/types';
import { normalize } from '../src/validation/normalize';

/** Leading words that never make a different animal ("common wolf", "baby goat"). */
const NON_QUALIFIERS = new Set([
  'common', 'the', 'a', 'wild', 'domestic', 'pet', 'baby', 'male', 'female', 'big', 'little', 'young', 'adult', 'old', 'tame',
]);

/** Aliases that look like variants but are nicknames, castes or jokes. */
const NOT_VARIANTS = new Set([
  'woody woodpecker', 'jenny wren', 'hoot owl', 'worker bee', 'queen bee', 'billy goat', 'nanny goat', 'bunny rabbit',
  'hare rabbit', 'buzzard vulture', 'murder hornet', 'sewer rat', 'timber wolf', 'porpoise dolphin', 'buffalo bison',
  'rock rabbit pika', 'fruit bat flying fox', 'tree snake boomslang', 'dogfish bowfin', 'anglerfish frogfish',
  'desert rat jerboa', 'sea devil monkfish', 'polecat skunk', 'red ant',
]);

/** Spelling variants that should land on the same specific animal. */
export function variantKey(alias: string): string {
  return normalize(alias)
    .replace(/\bgrey\b/g, 'gray')
    .replace(/\bharbour\b/g, 'harbor')
    .replace(/\bringtail\b/g, 'ring tailed')
    .replace(/ /g, '');
}

export interface VariantCandidate {
  parentId: string;
  /** Display spelling (first alias seen for this key). */
  alias: string;
  /** Every alias spelling of this variant. */
  spellings: string[];
  key: string;
}

export function variantCandidates(animals: readonly Animal[]): VariantCandidate[] {
  const out = new Map<string, VariantCandidate>();
  for (const a of animals) {
    const base = normalize(a.name).split(' ');
    for (const al of a.aliases) {
      const words = normalize(al).split(' ');
      if (words.length <= base.length) continue;
      if (words.slice(-base.length).join(' ') !== base.join(' ')) continue;
      if (NON_QUALIFIERS.has(words[0]) || NOT_VARIANTS.has(words.join(' '))) continue;
      const key = variantKey(al);
      const prev = out.get(key);
      if (prev) prev.spellings.push(al);
      else out.set(key, { parentId: a.id, alias: al, spellings: [al], key });
    }
  }
  return [...out.values()];
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
export const variantTitle = (alias: string) => sentence(normalize(alias));
