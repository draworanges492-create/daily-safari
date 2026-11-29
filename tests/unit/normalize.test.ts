import { describe, expect, it } from 'vitest';
import { compact, letterCount, lookupVariants, normalize } from '../../src/validation/normalize';

describe('normalize', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalize('  Snow   Leopard ')).toBe('snow leopard');
  });
  it('strips accents', () => {
    expect(normalize('Ñandú')).toBe('nandu');
    expect(normalize('Kākāpō')).toBe('kakapo');
  });
  it('turns hyphens, underscores and slashes into spaces', () => {
    expect(normalize('sea-lion')).toBe('sea lion');
    expect(normalize('aye_aye')).toBe('aye aye');
    expect(normalize('dik–dik')).toBe('dik dik');
  });
  it('removes punctuation and apostrophes', () => {
    expect(normalize("Przewalski's horse!")).toBe('przewalskis horse');
    expect(normalize('man o’ war?')).toBe('man o war');
  });
  it('compact removes spaces', () => {
    expect(compact(normalize('Sea Lion'))).toBe('sealion');
  });
  it('counts letters only', () => {
    expect(letterCount('sea lion')).toBe(7);
  });
});

describe('plural handling (lookupVariants)', () => {
  const singulars = (s: string) => lookupVariants(normalize(s));
  it.each([
    ['cats', 'cat'],
    ['mice', 'mouse'],
    ['wolves', 'wolf'],
    ['foxes', 'fox'],
    ['geese', 'goose'],
    ['butterflies', 'butterfly'],
    ['horses', 'horse'],
    ['walruses', 'walrus'],
    ['buffaloes', 'buffalo'],
    ['octopi', 'octopus'],
    ['sea lions', 'sea lion'],
  ])('%s includes singular %s', (plural, singular) => {
    expect(singulars(plural)).toContain(singular);
  });
  it('always tries the input as typed first', () => {
    expect(singulars('octopus')[0]).toBe('octopus');
    expect(singulars('ibis')[0]).toBe('ibis');
  });
  it('does not singularize very short words', () => {
    expect(singulars('ass')).toEqual(['ass']);
  });
});
