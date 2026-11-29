import { MAX_INDEX_DISTANCE } from './config';

/** All strings reachable from `word` by deleting up to `depth` characters. */
export function deletes(word: string, depth: number): Set<string> {
  const out = new Set<string>([word]);
  let frontier = [word];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const w of frontier) {
      if (w.length <= 1) continue;
      for (let i = 0; i < w.length; i++) {
        const del = w.slice(0, i) + w.slice(i + 1);
        if (!out.has(del)) {
          out.add(del);
          next.push(del);
        }
      }
    }
    frontier = next;
  }
  return out;
}

/**
 * Index depth for a dictionary term. Only inputs of 12+ letters are allowed 3
 * edits, so only long terms get the (expensive) 3-deep index; a 3-edit typo
 * of a shorter name is caught by the phonetic index or not at all.
 */
export function termDepth(length: number): number {
  return length >= 12 ? MAX_INDEX_DISTANCE : Math.min(2, MAX_INDEX_DISTANCE);
}

/**
 * SymSpell-style symmetric-delete index. Lookups generate deletes of the query
 * and intersect them with pre-computed deletes of every term, which finds all
 * terms within edit distance N without scanning the dictionary.
 */
export class SymSpellIndex {
  private readonly buckets = new Map<string, number[]>();

  /**
   * @param depths optional per-term index depth; a smaller depth (e.g. 1 for
   * thousands of bulk-imported species) keeps the index small and fast to
   * build, at the cost of only correcting 1 edit for those terms.
   */
  constructor(
    private readonly terms: readonly string[],
    depths?: readonly number[],
  ) {
    terms.forEach((term, idx) => {
      const depth = Math.min(termDepth(term.length), depths?.[idx] ?? Infinity);
      if (depth < 0) return;
      for (const del of deletes(term, depth)) {
        const bucket = this.buckets.get(del);
        if (bucket) bucket.push(idx);
        else this.buckets.set(del, [idx]);
      }
    });
  }

  get size(): number {
    return this.buckets.size;
  }

  /** Indexes of terms that MAY be within `maxDistance` (verify afterwards). */
  candidates(query: string, maxDistance: number): Set<number> {
    const found = new Set<number>();
    for (const del of deletes(query, maxDistance)) {
      const bucket = this.buckets.get(del);
      if (bucket) for (const idx of bucket) found.add(idx);
    }
    return found;
  }

  term(idx: number): string {
    return this.terms[idx];
  }
}
