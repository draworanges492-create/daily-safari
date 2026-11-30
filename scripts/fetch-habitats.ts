/**
 * Habitats for every animal with an English Wikipedia article, read from the
 * article text (scripts/habitat-text.ts). Hand-tagged habitats stay; these
 * are added to them, so answers like "badger" for a city prompt are accepted
 * when Wikipedia says they live there.
 *
 * Whole articles are fetched as wikitext, 50 per request (Wikipedia
 * rate-limits anonymous tools), and turned into plain text.
 *
 * Text is cached in .cache/, so `--mine` re-reads it without the network.
 * Writes data-sources/wikipedia-habitats.json ({ animal id: habitats }).
 *
 *   npm run data:habitats            (fetch + mine)
 *   npx tsx scripts/fetch-habitats.ts --mine
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal } from '../src/data/types';
import { habitatsFromText } from './habitat-text';
import { DATA_DIR, ROOT } from './lib';

const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';
const TEXT = join(ROOT, '.cache', 'article-text.json');
const OUT = join(ROOT, 'data-sources', 'wikipedia-habitats.json');
/** Wikipedia rate-limits anonymous tools: one batch of 50 articles every few seconds. */
const BATCH = 50;
const PAUSE_MS = 2500;

const animals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
const pageviews = JSON.parse(readFileSync(join(ROOT, 'data-sources', 'wikipedia-pageviews.json'), 'utf8')) as Record<string, { title: string }>;
const titleOf = (a: Animal) => pageviews[a.id]?.title;
const text: Record<string, string> = existsSync(TEXT) ? JSON.parse(readFileSync(TEXT, 'utf8')) : {};
const save = () => {
  mkdirSync(join(ROOT, '.cache'), { recursive: true });
  writeFileSync(TEXT, JSON.stringify(text));
};

/** Wikitext to plain sentences: templates, references, files and tables out; links to their words. */
export function plainText(wiki: string): string {
  let s = wiki.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>/]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  // Nested templates and tables, innermost first.
  for (let i = 0; i < 8; i++) s = s.replace(/\{\{[^{}]*\}\}/g, '').replace(/\{\|[^{}]*?\|\}/g, '');
  s = s
    .replace(/\[\[(File|Image|Category):[^\[\]]*(\[\[[^\]]*\]\][^\[\]]*)*\]\]/gi, '')
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
    .replace(/\[https?:[^\s\]]+ ?([^\]]*)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/^=+.*=+$/gm, '')
    .replace(/^[*#:;].*$/gm, (line) => line.replace(/^[*#:;]+/, ''));
  // See also / References / External links add nothing about habitat.
  return s.split(/\n(See also|References|Further reading|External links)\n/)[0].slice(0, 40000);
}

type Page = { title: string; missing?: boolean; revisions?: { slots?: { main?: { content?: string } } }[] };
async function articles(titles: string[]): Promise<Map<string, string>> {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main',
    redirects: '1', titles: titles.join('|'),
  });
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } });
      if (res.status === 429) throw new Error('rate limited');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { query?: { pages?: Page[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] } };
      const q = json.query ?? {};
      const back = new Map<string, string>([...(q.normalized ?? []), ...(q.redirects ?? [])].map((r) => [r.to, r.from]));
      const out = new Map<string, string>();
      for (const p of q.pages ?? []) {
        let t = p.title;
        for (let i = 0; i < 3 && back.has(t); i++) t = back.get(t)!;
        out.set(t, plainText(p.revisions?.[0]?.slots?.main?.content ?? ''));
      }
      return out;
    } catch (err) {
      console.warn(`\n  ${String(err)}; waiting ${30 * attempt}s`);
      await new Promise((r) => setTimeout(r, 30000 * attempt));
    }
  }
  return new Map();
}

if (!process.argv.includes('--mine')) {
  const titles = [...new Set(animals.map(titleOf).filter((t): t is string => !!t))];
  const todo = titles.filter((t) => !(t in text));
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const got = await articles(batch);
    for (const t of batch) text[t] = got.get(t) ?? '';
    process.stdout.write(`  articles ${Math.min(i + BATCH, todo.length)}/${todo.length}\r`);
    if ((i / BATCH) % 10 === 0) save();
    await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  process.stdout.write('\n');
  save();
}

const out: Record<string, string[]> = {};
for (const a of animals) {
  const t = titleOf(a);
  if (!t) continue;
  const found = habitatsFromText(text[t] ?? '');
  if (found.length) out[a.id] = found.sort();
}
writeFileSync(OUT, JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"') + '\n');
const count = (h: string) => Object.values(out).filter((x) => x.includes(h)).length;
console.log(
  `wikipedia-habitats.json: ${Object.keys(out).length} animals; ` +
    ['forest', 'rainforest', 'ocean', 'river', 'wetland', 'grassland', 'desert', 'mountain', 'urban', 'farm'].map((h) => `${h} ${count(h)}`).join(', '),
);
