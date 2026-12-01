/**
 * Short Wikipedia blurbs for every prompt's Legendary answer, shown after a
 * stop so the rarest animal comes with a line about what it is.
 *
 * Reads the article text cached by fetch-habitats (.cache/article-text.json),
 * so run `npm run data:habitats` first. Writes src/data/facts.json
 * ({ animal id: { text, title } }), which the game loads lazily. Wikipedia
 * text is CC BY-SA, so the game links back to each article.
 *
 *   npm run data:facts     (re-run when animals or prompts change)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Animal, Prompt } from '../src/data/types';
import { createGameData } from '../src/game/data';
import { DATA_DIR, ROOT } from './lib';

const MAX = 240;
const animals = JSON.parse(readFileSync(join(DATA_DIR, 'animals.json'), 'utf8')) as Animal[];
const prompts = JSON.parse(readFileSync(join(DATA_DIR, 'prompts.json'), 'utf8')) as Prompt[];
const pageviews = JSON.parse(readFileSync(join(ROOT, 'data-sources', 'wikipedia-pageviews.json'), 'utf8')) as Record<string, { title: string }>;
const text = JSON.parse(readFileSync(join(ROOT, '.cache', 'article-text.json'), 'utf8')) as Record<string, string>;

/** First sentence or two of an article, tidied: no empty brackets left by stripped templates. */
export function blurb(article: string): string | null {
  const clean = article
    .replace(/\s+/g, ' ')
    .replace(/\(\s*[,;]\s*/g, '(')
    .replace(/\s*[,;]\s*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([,.;])/g, '$1')
    .trim();
  const sentences = clean.split(/(?<=[a-z0-9)\]][.!?])\s+(?=[A-Z])/);
  let out = '';
  for (const s of sentences) {
    if (!out) out = s;
    else if (out.length + s.length + 1 <= MAX) out += ` ${s}`;
    else break;
  }
  if (out.length < 30) return null;
  return out.length > MAX + 80 ? `${out.slice(0, MAX).replace(/\s+\S*$/, '')}…` : out;
}

const data = createGameData(animals, prompts);
const ids = new Set(prompts.flatMap((p) => [...data.legendary(p.id)]));
const out: Record<string, { text: string; title: string }> = {};
for (const id of [...ids].sort()) {
  const title = pageviews[id]?.title;
  const b = title && text[title] ? blurb(text[title]) : null;
  if (title && b) out[id] = { text: b, title };
}
writeFileSync(join(DATA_DIR, 'facts.json'), JSON.stringify(out, null, 0).replace(/\},"/g, '},\n"') + '\n');
console.log(`facts.json: ${Object.keys(out).length} of ${ids.size} Legendary answers have a blurb`);
