/**
 * Facts that make prompts specific, for every Wikidata-linked animal:
 *
 *  - groups:  which GROUPS (scripts/source/groups.ts) the animal belongs to,
 *             from its taxonomic ancestors ("owl", "frog", "shark"…)
 *  - status:  IUCN Red List category ("critically endangered"…)
 *  - endemic: places the animal is found only in ("Madagascar", "Borneo",
 *             "New Zealand"…): the place itself when it is a country or
 *             island, otherwise its country.
 *
 * Ancestors are fetched one level at a time (parent of the species, then of
 * the genus, …) with cheap direct lookups, and the tree is walked locally.
 * Everything is cached in .cache/taxonomy.json and the output file is
 * written after every step, so an interrupted run can resume.
 *
 * Writes data-sources/wikidata-enrich.json. Run after fetch-subspecies.ts.
 *
 *   npm run data:enrich
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, slugify } from './lib';
import { GROUPS } from './source/groups';

const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';
const OUT = join(ROOT, 'data-sources', 'wikidata-enrich.json');
const TAX_CACHE = join(ROOT, '.cache', 'taxonomy.json');
const read = (f: string) => JSON.parse(readFileSync(join(ROOT, 'data-sources', f), 'utf8')) as { wikidata: string }[];
const ids = [...new Set([...read('wikidata-species.json'), ...read('wikidata-subspecies.json')].map((r) => r.wikidata))];

type B = Record<string, { value: string } | undefined>;
async function sparql(query: string): Promise<B[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://query.wikidata.org/sparql', {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ query }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) as { results: { bindings: B[] } }).results.bindings;
    } catch (err) {
      console.warn(`\n  retry ${attempt + 1}: ${String(err)}`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }
  console.warn('\n  a batch failed and was skipped');
  return [];
}
const qid = (uri = '') => uri.slice(uri.lastIndexOf('/') + 1);
const values = (list: string[]) => list.map((q) => `wd:${q}`).join(' ');
async function inBatches(list: string[], size: number, label: string, fn: (batch: string[]) => Promise<void>) {
  for (let i = 0; i < list.length; i += size) {
    await fn(list.slice(i, i + size));
    process.stdout.write(`  ${label} ${Math.min(i + size, list.length)}/${list.length}\r`);
    await new Promise((r) => setTimeout(r, 300));
  }
  process.stdout.write('\n');
}

type Facts = { status?: string; groups?: string[]; endemic?: string[] };
const out: { items: Record<string, Facts>; places: Record<string, string> } = existsSync(OUT)
  ? JSON.parse(readFileSync(OUT, 'utf8'))
  : { items: {}, places: {} };
const save = () => writeFileSync(OUT, JSON.stringify({ items: out.items, places: out.places }) + '\n');
const entry = (id: string) => (out.items[id] ??= {});

// ---------------------------------------------------------------- 1. taxonomy, a level at a time
const tax: Record<string, { parents: string[]; name?: string }> = existsSync(TAX_CACHE) ? JSON.parse(readFileSync(TAX_CACHE, 'utf8')) : {};
let frontier = ids.filter((id) => !tax[id]);
for (let level = 0; frontier.length && level < 30; level++) {
  const next = new Set<string>();
  await inBatches(frontier, 400, `taxonomy level ${level + 1}`, async (batch) => {
    const rows = await sparql(`SELECT ?t ?p ?name WHERE { VALUES ?t { ${values(batch)} } OPTIONAL { ?t wdt:P171 ?p } OPTIONAL { ?t wdt:P225 ?name } }`);
    for (const id of batch) tax[id] ??= { parents: [] };
    for (const r of rows) {
      const t = tax[qid(r.t?.value)];
      if (r.name) t.name = r.name.value;
      if (r.p) {
        const p = qid(r.p.value);
        if (!t.parents.includes(p)) t.parents.push(p);
        if (!tax[p]) next.add(p);
      }
    }
  });
  mkdirSync(join(ROOT, '.cache'), { recursive: true });
  writeFileSync(TAX_CACHE, JSON.stringify(tax));
  frontier = [...next];
}

const taxonToGroups = new Map<string, string[]>();
for (const g of GROUPS) for (const t of g.taxa) taxonToGroups.set(t, [...(taxonToGroups.get(t) ?? []), g.key]);
for (const id of ids) {
  const groups = new Set<string>();
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const t = stack.pop()!;
    if (seen.has(t)) continue;
    seen.add(t);
    const node = tax[t];
    if (!node) continue;
    for (const g of taxonToGroups.get(node.name ?? '') ?? []) groups.add(g);
    stack.push(...node.parents);
  }
  if (groups.size) entry(id).groups = [...groups];
}
save();

// ---------------------------------------------------------------- 2. IUCN status
await inBatches(ids, 400, 'IUCN status', async (batch) => {
  for (const b of await sparql(`SELECT ?item ?sl WHERE { VALUES ?item { ${values(batch)} } ?item wdt:P141 ?s . ?s rdfs:label ?sl . FILTER(LANG(?sl) = "en") }`)) {
    entry(qid(b.item?.value)).status = b.sl!.value.toLowerCase();
  }
});
save();

// ---------------------------------------------------------------- 3. endemic places
await inBatches(ids, 300, 'endemic places', async (batch) => {
  const rows = await sparql(`SELECT ?item ?pl ?isArea ?cl WHERE {
      VALUES ?item { ${values(batch)} }
      ?item wdt:P183 ?p . ?p rdfs:label ?pl . FILTER(LANG(?pl) = "en")
      OPTIONAL { ?p wdt:P31 ?t . VALUES ?t { wd:Q6256 wd:Q3624078 wd:Q23442 wd:Q33837 wd:Q1402592 } BIND(true AS ?isArea) }
      OPTIONAL { ?p wdt:P17 ?c . ?c rdfs:label ?cl . FILTER(LANG(?cl) = "en") } }`);
  for (const b of rows) {
    // A country or island names itself; anything else (a province, a lake…) its country.
    const label = b.isArea ? b.pl!.value : b.cl?.value;
    if (!label) continue;
    const slug = slugify(label);
    out.places[slug] = label;
    const e = entry(qid(b.item?.value));
    e.endemic = [...new Set([...(e.endemic ?? []), slug])];
  }
});
save();

const n = (k: keyof Facts) => Object.values(out.items).filter((e) => e[k]?.length).length;
console.log(`wikidata-enrich.json: ${ids.length} animals; groups ${n('groups')}, status ${n('status')}, endemic ${n('endemic')} (${Object.keys(out.places).length} places)`);
