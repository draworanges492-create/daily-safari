/**
 * Subspecies with an English common name and an English Wikipedia article
 * (or articles in several other languages) (Sichuan Takin, Bengal Tiger, Grevy's… ) for every species in
 * data-sources/wikidata-species.json. They become separate animals linked to
 * their species (`parentId`), so the generic name ("takin") stays the
 * common answer and the specific one scores more.
 *
 * Writes data-sources/wikidata-subspecies.json (importer "native" format with
 * `parentWikidata`). Run after rank-wikidata.ts.
 *
 *   npm run data:wikidata
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { commonName } from './common-name';
import { ROOT } from './lib';

const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';
/**
 * A subspecies without its own English Wikipedia article still counts when it
 * has an English common name and articles in at least this many other
 * Wikipedias (Sichuan Takin is covered inside "Takin" on English Wikipedia).
 */
const MIN_SITELINKS_WITHOUT_ENWIKI = 3;
const SPECIES = join(ROOT, 'data-sources', 'wikidata-species.json');
const OUT = join(ROOT, 'data-sources', 'wikidata-subspecies.json');

type Species = { name: string; wikidata: string; class: string };
const species = JSON.parse(readFileSync(SPECIES, 'utf8')) as Species[];
const byQid = new Map(species.map((s) => [s.wikidata, s]));

interface Row {
  item: { value: string };
  label?: { value: string };
  taxon: { value: string };
  parent: { value: string };
  title?: { value: string };
  n: { value: string };
}

async function sparql(query: string): Promise<Row[]> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`https://query.wikidata.org/sparql?${new URLSearchParams({ query })}`, {
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) as { results: { bindings: Row[] } }).results.bindings;
    } catch {
      await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    }
  }
  console.warn('\n  a batch failed and was skipped');
  return [];
}

const qid = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);
const records: Record<string, unknown>[] = [];
const seen = new Set<string>();
const ids = [...byQid.keys()];
for (let i = 0; i < ids.length; i += 300) {
  const rows = await sparql(`
    SELECT ?item ?label ?taxon ?parent ?title ?n WHERE {
      VALUES ?parent { ${ids.slice(i, i + 300).map((q) => `wd:${q}`).join(' ')} }
      ?item wdt:P171 ?parent ; wdt:P105 wd:Q68947 ; wdt:P225 ?taxon ; wikibase:sitelinks ?n .
      OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }
      OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . }
      FILTER(BOUND(?title) || ?n >= ${MIN_SITELINKS_WITHOUT_ENWIKI})
    }`);
  for (const r of rows) {
    const id = qid(r.item.value);
    if (seen.has(id)) continue;
    seen.add(id);
    const parent = byQid.get(qid(r.parent.value))!;
    // Without an English article only a real English label will do.
    const name = commonName(r.label?.value, r.title?.value ?? r.taxon.value, r.taxon.value);
    if (!name) continue;
    records.push({
      name,
      class: parent.class,
      scientificName: r.taxon.value,
      aliases: [],
      tags: [],
      wikidata: id,
      parentWikidata: parent.wikidata,
      enwiki: r.title?.value,
      sitelinks: Number(r.n.value),
    });
  }
  process.stdout.write(`  subspecies: parents ${Math.min(i + 300, ids.length)}/${ids.length}, found ${records.length}\r`);
  await new Promise((r) => setTimeout(r, 700));
}
process.stdout.write('\n');
records.sort((a, b) => String(a.name).localeCompare(String(b.name)));
writeFileSync(OUT, JSON.stringify(records).replace(/\},\{/g, '},\n{') + '\n');
console.log(`wikidata-subspecies.json: ${records.length} named subspecies with an English Wikipedia article`);
