import { describe, expect, it } from 'vitest';
import type { Animal } from '../../src/data/types';
import { maxEditDistance } from '../../src/validation/config';
import { damerau, weightedDistance } from '../../src/validation/distance';
import { areAdjacentKeys } from '../../src/validation/keyboard';
import { phoneticKey } from '../../src/validation/phonetic';
import { AnswerResolver, type Resolution } from '../../src/validation/resolver';
import { deletes, SymSpellIndex } from '../../src/validation/symspell';
import { realData } from '../helpers';

const resolver = realData().resolver;
const idOf = (r: Resolution) => (r.kind === 'exact' || r.kind === 'corrected' ? r.animalId : r.kind);

describe('exact matches win over corrections', () => {
  it.each(['bat', 'cat', 'rat', 'bear', 'boar', 'hare', 'mole', 'vole', 'moth', 'kite'])('%s resolves to itself', (w) => {
    const r = resolver.resolve(w);
    expect(r.kind).toBe('exact');
  });
  it('bat is bat, never cat or boar', () => {
    expect(idOf(resolver.resolve('bat'))).toBe('bat');
  });
  it('a valid alias is an exact match', () => {
    const r = resolver.resolve('puma');
    expect(r).toMatchObject({ kind: 'exact', animalId: 'cougar', via: 'alias' });
  });
  it('plural of an exact name is exact', () => {
    expect(resolver.resolve('wolves')).toMatchObject({ kind: 'exact', animalId: 'wolf' });
  });
});

describe('length thresholds', () => {
  it('maps lengths to edit distances', () => {
    expect([1, 2, 3].map(maxEditDistance)).toEqual([0, 0, 0]);
    expect([4, 5].map(maxEditDistance)).toEqual([1, 1]);
    expect([6, 7, 8].map(maxEditDistance)).toEqual([2, 2, 2]);
    expect([9, 10, 11].map(maxEditDistance)).toEqual([2, 2, 2]);
    expect([12, 15].map(maxEditDistance)).toEqual([3, 3]);
  });
  it('1–3 letters are never corrected', () => {
    for (const w of ['and', 'cst', 'bet', 'cap', 'rta']) expect(resolver.resolve(w).kind).toBe('unknown');
  });
  it('4–5 letters allow one edit', () => {
    expect(idOf(resolver.resolve('zebar'))).toBe('zebra');
    expect(resolver.resolve('zbrq').kind).toBe('unknown');
  });
  it('6–8 letters allow two edits', () => {
    expect(idOf(resolver.resolve('girraf'))).toBe('giraffe');
  });
  it('12+ letters allow three edits', () => {
    expect(idOf(resolver.resolve('hipopotamuss'))).toBe('hippopotamus');
  });
  it('ordinary words are not "corrected" into rare animals', () => {
    for (const w of ['banana', 'window', 'orange', 'kitchen']) expect(resolver.resolve(w).kind).toBe('unknown');
  });
});

describe('correction signals', () => {
  it('handles Damerau transpositions', () => {
    expect(idOf(resolver.resolve('elpehant'))).toBe('elephant');
    expect(damerau('elephant', 'elpehant')).toBe(1);
  });
  it('makes keyboard-neighbour substitutions cheap', () => {
    expect(areAdjacentKeys('b', 'n')).toBe(true);
    expect(areAdjacentKeys('q', 'm')).toBe(false);
    expect(weightedDistance('mobkey', 'monkey')).toBeLessThan(weightedDistance('mozkey', 'monkey'));
    expect(idOf(resolver.resolve('mobkey'))).toBe('monkey');
  });
  it('matches by sound', () => {
    expect(phoneticKey('pengwin')).toBe(phoneticKey('penguin'));
    expect(phoneticKey('kangeroo')).toBe(phoneticKey('kangaroo'));
    expect(idOf(resolver.resolve('pengwen'))).toBe('penguin');
    expect(idOf(resolver.resolve('hippopotamuss'))).toBe('hippopotamus');
  });
  it('compares multi-word names with and without spaces', () => {
    for (const w of ['sea lion', 'sealion', 'sea-lion', 'Sea  Lion']) expect(idOf(resolver.resolve(w))).toBe('sea-lion');
    expect(idOf(resolver.resolve('jelly fish'))).toBe('jellyfish');
    expect(idOf(resolver.resolve('sea loin'))).toBe('sea-lion');
  });
  it('common-misspelling aliases take priority over generic correction', () => {
    const r = resolver.resolve('snow leperd');
    expect(r).toMatchObject({ kind: 'exact', animalId: 'snow-leopard' });
  });
});

describe('two close candidates', () => {
  it.each([
    ['buar', ['bear', 'wild-boar']],
    ['leon', ['lion', 'loon']],
    ['moise', ['moose', 'mouse']],
    ['skonk', ['skink', 'skunk']],
  ])('%s asks the player to choose', (typed, options) => {
    const r = resolver.resolve(typed);
    expect(r.kind).toBe('ambiguous');
    if (r.kind === 'ambiguous') expect(r.options).toEqual(expect.arrayContaining(options));
  });
});

describe('symmetric delete index', () => {
  it('generates deletes up to depth', () => {
    expect(deletes('cat', 1)).toEqual(new Set(['cat', 'at', 'ct', 'ca']));
  });
  it('finds terms within distance', () => {
    const idx = new SymSpellIndex(['elephant', 'giraffe', 'zebra']);
    const found = [...idx.candidates('elephnat', 2)].map((i) => idx.term(i));
    expect(found).toContain('elephant');
    expect(found).not.toContain('zebra');
  });
  it('works on a tiny custom dataset', () => {
    const tiny: Animal[] = [
      { id: 'cat', name: 'Cat', aliases: [], class: 'mammal', habitats: [], tags: [], tier: 1, popularity: 99 },
      { id: 'cheetah', name: 'Cheetah', aliases: [], class: 'mammal', habitats: [], tags: [], tier: 2, popularity: 80 },
    ];
    const r = new AnswerResolver(tiny);
    expect(idOf(r.resolve('cheeta'))).toBe('cheetah');
    expect(r.resolve('cta').kind).toBe('unknown');
  });
});
