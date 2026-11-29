import { describe, expect, it } from 'vitest';
import corpus from '../fixtures/misspellings.json';
import { evaluateCorpus, type CorpusEntry } from '../corpus';
import { realData } from '../helpers';

const entries = corpus as CorpusEntry[];
const result = evaluateCorpus(realData().resolver, entries);

describe('misspelling corpus', () => {
  it('has at least 300 entries across every animal class', () => {
    expect(entries.length).toBeGreaterThanOrEqual(300);
    const ids = entries.flatMap((e) => (typeof e.expected === 'string' ? [e.expected] : e.expected ?? []));
    for (const id of ids) expect(realData().byId.has(id), `unknown id ${id}`).toBe(true);
    const classes = new Set(ids.map((id) => realData().byId.get(id)!.class));
    expect(classes.size).toBeGreaterThanOrEqual(10);
  });

  it('reaches at least 90% accuracy on expected matches', () => {
    if (result.accuracy < 0.9) console.log(result.misses.map((m) => `${m.entry.typed} -> ${m.got}`).join('\n'));
    expect(result.accuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('produces zero false matches for short words and close-candidate cases', () => {
    expect(result.falseMatches.map((m) => `${m.entry.typed} -> ${m.got}`)).toEqual([]);
  });
});
