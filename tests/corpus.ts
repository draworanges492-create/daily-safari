import corpus from './fixtures/misspellings.json';
import type { AnswerResolver } from '../src/validation/resolver';

export interface CorpusEntry {
  typed: string;
  /** animal id, null (must stay unknown) or a list (must be ambiguous). */
  expected: string | string[] | null;
  kind?: string;
}

export interface CorpusResult {
  total: number;
  matchTotal: number;
  matchCorrect: number;
  accuracy: number;
  falseMatches: { entry: CorpusEntry; got: string }[];
  misses: { entry: CorpusEntry; got: string }[];
}

export function evaluateCorpus(resolver: AnswerResolver, entries = corpus as CorpusEntry[]): CorpusResult {
  let matchTotal = 0;
  let matchCorrect = 0;
  const falseMatches: CorpusResult['falseMatches'] = [];
  const misses: CorpusResult['misses'] = [];
  for (const entry of entries) {
    const r = resolver.resolve(entry.typed);
    const got =
      r.kind === 'exact' || r.kind === 'corrected'
        ? r.animalId
        : r.kind === 'ambiguous'
          ? `ambiguous(${r.options.join('/')})`
          : r.kind;
    if (typeof entry.expected === 'string') {
      matchTotal++;
      if ((r.kind === 'exact' || r.kind === 'corrected') && r.animalId === entry.expected) matchCorrect++;
      else misses.push({ entry, got });
    } else if (entry.expected === null) {
      if (r.kind !== 'unknown' && r.kind !== 'generic') falseMatches.push({ entry, got });
    } else {
      const ok = r.kind === 'ambiguous' && entry.expected.every((id) => r.options.includes(id));
      if (!ok) falseMatches.push({ entry, got });
    }
  }
  return {
    total: entries.length,
    matchTotal,
    matchCorrect,
    accuracy: matchTotal ? matchCorrect / matchTotal : 1,
    falseMatches,
    misses,
  };
}
