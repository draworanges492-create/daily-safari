/** QWERTY neighbour map, used to make fat-finger substitutions cheap. */
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
// Each row is offset roughly half a key from the previous one.
const OFFSETS = [0, 0.5, 1];

const positions = new Map<string, { r: number; c: number }>();
ROWS.forEach((row, r) => {
  [...row].forEach((ch, i) => positions.set(ch, { r, c: i + OFFSETS[r] }));
});

const adjacency = new Map<string, Set<string>>();
for (const [a, pa] of positions) {
  const set = new Set<string>();
  for (const [b, pb] of positions) {
    if (a === b) continue;
    const dr = Math.abs(pa.r - pb.r);
    const dc = Math.abs(pa.c - pb.c);
    if ((dr === 0 && dc === 1) || (dr === 1 && dc <= 1)) set.add(b);
  }
  adjacency.set(a, set);
}

export function areAdjacentKeys(a: string, b: string): boolean {
  return adjacency.get(a)?.has(b) ?? false;
}
