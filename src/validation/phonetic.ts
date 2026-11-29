/**
 * A compact Metaphone-style phonetic encoder (an "equivalent" of Double
 * Metaphone tuned for English animal names). Words that sound alike map to
 * the same key:
 *
 *   penguin / pengwin      -> PNKN
 *   pheasant / fezant      -> FSNT
 *   kangaroo / kangeroo    -> KNKR
 *   rhinoceros / rhinosaurus -> RNSRS
 *
 * Vowels are dropped (except a leading vowel, encoded as "A"), consonant
 * clusters with a single sound are folded, and directly doubled letters collapse.
 */
export function phoneticKey(input: string): string {
  let s = input.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';

  // Initial-cluster rules.
  s = s
    .replace(/^kn|^gn|^pn|^ps/, (m) => m[1])
    .replace(/^wr/, 'r')
    .replace(/^wh/, 'w')
    .replace(/^x/, 's')
    .replace(/^rh/, 'r');

  // Whole-word digraph/trigraph folding (order matters).
  s = s
    .replace(/ph/g, 'f')
    .replace(/gh(?=[^aeiouy]|$)/g, '') // silent gh (night, eight)
    .replace(/gh/g, 'g')
    .replace(/tch/g, 'ch')
    .replace(/dg(?=[eiy])/g, 'j')
    .replace(/sch/g, 'sk')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/q/g, 'k')
    .replace(/gu(?=[aeiouy])/g, 'gw')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/sh|ch|tio|tia/g, 'X')
    .replace(/th/g, '0')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/(?<!n)g(?=[eiy])/g, 'j') // soft g, but "ng" stays hard (kangeroo)
    .replace(/g/g, 'k')
    .replace(/v/g, 'f')
    .replace(/w(?![aeiouy])/g, '') // w only sounds before a vowel
    .replace(/y(?![aeiou])/g, ''); // y as a vowel

  const first = s[0];
  let out = /[aeiouy]/.test(first) ? 'A' : '';
  let prev = '';
  for (const ch of s) {
    const same = ch === prev;
    prev = ch;
    if (/[aeiouyh]/.test(ch)) continue; // vowels and h carry no consonant sound
    // Only directly doubled letters collapse ("hippo" -> P) — consonants
    // separated by a vowel stay distinct ("banana" -> BNN, not BN).
    if (!same) out += ch.toUpperCase();
  }
  // "kw" and "gw" both become KW; keep W.
  return out;
}
