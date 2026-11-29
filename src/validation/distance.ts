import { COSTS } from './config';
import { areAdjacentKeys } from './keyboard';

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

/**
 * Plain Damerau–Levenshtein (optimal string alignment) distance with early
 * exit once every cell in a row exceeds `max`.
 */
export function damerau(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length;
  const m = b.length;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[m];
}

function substituteCost(x: string, y: string): number {
  if (x === y) return 0;
  if (x === ' ' || y === ' ') return COSTS.substitute;
  if (areAdjacentKeys(x, y)) return COSTS.adjacentKeySubstitute;
  if (VOWELS.has(x) && VOWELS.has(y)) return COSTS.vowelSubstitute;
  return COSTS.substitute;
}

/** Cost of having an extra char `ch` at position `i` of `s` (neighbour-aware). */
function indelCost(s: string, i: number): number {
  const ch = s[i];
  if (ch === ' ') return COSTS.space;
  if (s[i - 1] === ch || s[i + 1] === ch) return COSTS.doubledLetter;
  return ch === undefined ? COSTS.insert : COSTS.insert;
}

/**
 * Weighted Damerau distance from what the player TYPED to a dictionary term.
 * Cheap edits: keyboard-neighbour substitutions, vowel swaps, transpositions,
 * doubled/dropped double letters, and spaces.
 */
export function weightedDistance(typed: string, term: string): number {
  const n = typed.length;
  const m = term.length;
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) d[i][0] = d[i - 1][0] + indelCost(typed, i - 1);
  for (let j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + indelCost(term, j - 1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const a = typed[i - 1];
      const b = term[j - 1];
      let v = Math.min(
        d[i - 1][j] + indelCost(typed, i - 1), // typed an extra letter
        d[i][j - 1] + indelCost(term, j - 1), // dropped a letter
        d[i - 1][j - 1] + substituteCost(a, b),
      );
      if (i > 1 && j > 1 && a === term[j - 2] && typed[i - 2] === b && a !== b) {
        v = Math.min(v, d[i - 2][j - 2] + COSTS.transpose);
      }
      d[i][j] = v;
    }
  }
  return d[n][m];
}
