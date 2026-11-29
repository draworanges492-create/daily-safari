import type { Animal } from '../data/types';
import {
  AMBIGUITY_MARGIN,
  ALIAS_INDEX_DEPTH,
  EXACT_ONLY_MAX_LENGTH,
  GENERIC_WORDS,
  PROTECT_FIRST_LETTER,
  SHORT_WORD_MAX_COST,
  SHORT_WORD_MAX_LETTERS,
  MAX_AMBIGUOUS_CHOICES,
  MAX_COST_PER_LETTER,
  PHONETIC_BONUS,
  PHONETIC_EXTRA_DISTANCE,
  PHONETIC_MAX_COST,
  maxEditDistance,
} from './config';
import { damerau, weightedDistance } from './distance';
import { areAdjacentKeys } from './keyboard';
import { compact, letterCount, lookupVariants, normalize } from './normalize';
import { phoneticKey } from './phonetic';
import { SymSpellIndex } from './symspell';

export type Resolution =
  | { kind: 'empty' }
  | { kind: 'exact'; animalId: string; via: 'name' | 'alias'; typed: string }
  | { kind: 'corrected'; animalId: string; typed: string; cost: number }
  | { kind: 'ambiguous'; options: string[]; typed: string }
  | { kind: 'generic'; typed: string; category: string }
  | { kind: 'unknown'; typed: string; normalized: string };

interface Term {
  compact: string;
  animalId: string;
  isName: boolean;
}

interface Scored {
  animalId: string;
  cost: number;
}

/**
 * Turns whatever the player typed into an animal id (or a reason it can't).
 * Order: normalize -> exact name/alias -> SymSpell + phonetic correction.
 */
export class AnswerResolver {
  private readonly exact = new Map<string, { id: string; isName: boolean }>();
  private readonly terms: Term[] = [];
  private readonly phonetic = new Map<string, number[]>();
  private readonly index: SymSpellIndex;

  constructor(animals: readonly Animal[]) {
    const seenCompact = new Set<string>();
    const depths: number[] = [];
    for (const animal of animals) {
      const forms = [
        { text: animal.name, isName: true },
        ...animal.aliases.map((a) => ({ text: a, isName: false })),
      ];
      for (const form of forms) {
        const key = normalize(form.text);
        if (!key) continue;
        const ckey = compact(key);
        // First writer wins; validate-data.ts reports collisions.
        if (!this.exact.has(key)) this.exact.set(key, { id: animal.id, isName: form.isName });
        if (!this.exact.has(ckey)) this.exact.set(ckey, { id: animal.id, isName: form.isName });
        // Bulk-imported species (thousands of obscure names) are corrected
        // more conservatively: only their main name is indexed, 1 edit deep,
        // and never by sound. Their aliases still match exactly.
        const bulk = !!animal.source;
        if (bulk && !form.isName) continue;
        const termKey = `${animal.id}|${ckey}`;
        if (seenCompact.has(termKey)) continue;
        seenCompact.add(termKey);
        const idx = this.terms.length;
        this.terms.push({ compact: ckey, animalId: animal.id, isName: form.isName });
        // Main names get the full index depth; aliases (often already common
        // misspellings or plurals) are corrected by one edit, which keeps the
        // index fast to build on phones.
        depths.push(bulk || !form.isName ? ALIAS_INDEX_DEPTH : Infinity);
        const code = bulk ? '' : phoneticKey(ckey);
        if (code.length >= 2) {
          const list = this.phonetic.get(code);
          if (list) list.push(idx);
          else this.phonetic.set(code, [idx]);
        }
      }
    }
    this.index = new SymSpellIndex(this.terms.map((t) => t.compact), depths);
  }

  /** Exact name/alias lookup only (no correction). */
  exactMatch(raw: string): { id: string; isName: boolean } | undefined {
    for (const v of lookupVariants(normalize(raw))) {
      const hit = this.exact.get(v) ?? this.exact.get(compact(v));
      if (hit) return hit;
    }
    return undefined;
  }

  resolve(raw: string): Resolution {
    const normalized = normalize(raw);
    if (!normalized) return { kind: 'empty' };
    const typed = raw.trim();

    // Step 2 — exact matches always win over corrections.
    const hit = this.exactMatch(raw);
    if (hit) return { kind: 'exact', animalId: hit.id, via: hit.isName ? 'name' : 'alias', typed };

    // Category words ("bird", "fish", "bugs") are never a specific animal.
    const category = this.genericCategory(normalized);
    if (category) return { kind: 'generic', typed, category };

    // Step 3 — correction. Short words are exact-only.
    if (letterCount(normalized) <= EXACT_ONLY_MAX_LENGTH) {
      return { kind: 'unknown', typed, normalized };
    }
    const ranked = this.rankCandidates(normalized);
    if (ranked.length === 0) return { kind: 'unknown', typed, normalized };

    const best = ranked[0];
    const close = ranked.filter((c) => c.cost - best.cost <= AMBIGUITY_MARGIN);
    if (close.length > 1) {
      return {
        kind: 'ambiguous',
        options: close.slice(0, MAX_AMBIGUOUS_CHOICES).map((c) => c.animalId),
        typed,
      };
    }
    return { kind: 'corrected', animalId: best.animalId, typed, cost: best.cost };
  }

  /** The category a generic word names ("birds" -> "bird"), if any. */
  genericCategory(normalized: string): string | undefined {
    for (const v of lookupVariants(normalized)) {
      const hit = GENERIC_WORDS[v];
      if (hit) return hit;
    }
    return undefined;
  }

  /** Best cost per animal, ascending. Exposed for tests and tooling. */
  rankCandidates(normalized: string): Scored[] {
    const bestByAnimal = new Map<string, number>();
    const variants = lookupVariants(normalized).slice(0, 3);
    for (const variant of variants) {
      const query = compact(variant);
      const letters = letterCount(query);
      if (letters <= EXACT_ONLY_MAX_LENGTH) continue;
      const maxD = maxEditDistance(letters);
      const queryCode = phoneticKey(query);

      const pool = this.index.candidates(query, maxD);
      const phoneticPool = queryCode.length >= 2 ? this.phonetic.get(queryCode) ?? [] : [];
      for (const idx of phoneticPool) pool.add(idx);

      for (const idx of pool) {
        const term = this.terms[idx];
        const raw = damerau(query, term.compact, maxD + PHONETIC_EXTRA_DISTANCE);
        const soundsAlike = queryCode.length >= 2 && phoneticKey(term.compact) === queryCode;
        let cost = weightedDistance(query, term.compact);
        if (soundsAlike) cost = Math.max(0, cost - PHONETIC_BONUS);
        const withinEdits = raw <= maxD;
        const phoneticOk =
          soundsAlike && raw <= maxD + PHONETIC_EXTRA_DISTANCE && cost <= PHONETIC_MAX_COST;
        if (!withinEdits && !phoneticOk) continue;
        if (
          PROTECT_FIRST_LETTER &&
          query[0] !== term.compact[0] &&
          // Sound-alikes may swap a first consonant (koyote, jiraffe,
          // seelacanth) but never a first vowel (eorilla -> oriole).
          !(soundsAlike && !'aeiou'.includes(query[0])) &&
          !areAdjacentKeys(query[0], term.compact[0])
        ) {
          continue;
        }
        if (cost > letters * MAX_COST_PER_LETTER) continue;
        if (letters <= SHORT_WORD_MAX_LETTERS && cost > SHORT_WORD_MAX_COST) {
          const singleIndel = raw === 1 && Math.abs(query.length - term.compact.length) === 1;
          if (!singleIndel) continue;
        }
        const prev = bestByAnimal.get(term.animalId);
        if (prev === undefined || cost < prev) bestByAnimal.set(term.animalId, cost);
      }
    }
    return [...bestByAnimal.entries()]
      .map(([animalId, cost]) => ({ animalId, cost }))
      .sort((a, b) => a.cost - b.cost || a.animalId.localeCompare(b.animalId));
  }
}
