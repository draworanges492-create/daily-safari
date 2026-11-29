/**
 * Trims data-sources/wikidata-species.json to the best-known species so the
 * game stays small and fast in the browser.
 *
 * Fame signal: the number of Wikipedia language editions with an article
 * (Wikidata "sitelinks"). Keeps the top MAX_SPECIES and stores the count as
 * `sitelinks` on each record; the importer turns it into an editorial
 * popularity until page views (npm run data:pageviews -- --missing) replace it.
 *
 *   npm run data:wikidata   (runs fetch-wikidata.ts, then this)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib';

/** How many imported species to keep. */
export const MAX_SPECIES = 12_000;

const FILE = join(ROOT, 'data-sources', 'wikidata-species.json');
const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';
type Rec = { name: string; wikidata: string; sitelinks?: number; enwiki?: string; popularity?: number; [k: string]: unknown };
const records = JSON.parse(readFileSync(FILE, 'utf8')) as Rec[];

async function sitelinks(ids: string[]): Promise<Map<string, { n: number; title?: string }>> {
  const query = `SELECT ?item ?n ?title WHERE { VALUES ?item { ${ids.map((i) => `wd:${i}`).join(' ')} } ?item wikibase:sitelinks ?n .
    OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title } }`;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`https://query.wikidata.org/sparql?${new URLSearchParams({ query })}`, {
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { results: { bindings: { item: { value: string }; n: { value: string }; title?: { value: string } }[] } };
      return new Map(json.results.bindings.map((b) => [b.item.value.split('/').pop()!, { n: Number(b.n.value), title: b.title?.value }]));
    } catch {
      await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    }
  }
  return new Map();
}

const missing = records.filter((r) => r.sitelinks === undefined);
for (let i = 0; i < missing.length; i += 400) {
  const batch = missing.slice(i, i + 400);
  const counts = await sitelinks(batch.map((r) => r.wikidata));
  for (const r of batch) {
    const c = counts.get(r.wikidata);
    r.sitelinks = c?.n ?? 1;
    if (c?.title) r.enwiki = c.title;
  }
  process.stdout.write(`  sitelinks ${Math.min(i + 400, missing.length)}/${missing.length}\r`);
  await new Promise((r) => setTimeout(r, 500));
}
process.stdout.write('\n');

records.sort((a, b) => (b.sitelinks ?? 0) - (a.sitelinks ?? 0) || a.name.localeCompare(b.name));
const kept = records.slice(0, MAX_SPECIES);
// Editorial popularity from sitelinks (log scale, 0–40): only used until page views exist.
const max = Math.log(1 + (kept[0]?.sitelinks ?? 1));
for (const r of kept) r.popularity = Math.round((Math.log(1 + (r.sitelinks ?? 1)) / max) * 40);
kept.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(FILE, JSON.stringify(kept).replace(/\},\{/g, '},\n{') + '\n');
console.log(`rank-wikidata: kept ${kept.length} of ${records.length} species (min ${kept.at(-1) ? Math.min(...kept.map((r) => r.sitelinks ?? 0)) : 0} sitelinks)`);
