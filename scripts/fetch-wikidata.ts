/**
 * Phase 2 import source: species from Wikidata (CC0).
 *
 * Keeps species that
 *  - have an IUCN conservation status (real living or recently extinct
 *    species, assessed by IUCN),
 *  - have an English Wikipedia article, and
 *  - have an English common name: the English label, or, when the label is
 *    just the scientific name, the English Wikipedia title ("Takin").
 *
 * Stage 1 (species ids per class) is cached in .cache/wikidata-stage1.json;
 * delete it to refetch.
 *
 * Writes data-sources/wikidata-species.json in the importer's "native" record
 * format: name, class, scientificName, aliases and region tags (from
 * "endemic to" -> continent). Habitats and other tags are not in Wikidata in a
 * usable form, so imported species mostly answer class, continent and
 * name-based prompts.
 *
 *   npm run data:wikidata      (needs network; several minutes)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnimalClass } from '../src/data/types';
import { commonName } from './common-name';
import { ROOT } from './lib';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';
const OUT = join(ROOT, 'data-sources', 'wikidata-species.json');

/** Wikidata taxon -> game class. */
const CLASSES: [string, AnimalClass][] = [
  ['Q7377', 'mammal'],
  ['Q5113', 'bird'],
  ['Q10811', 'reptile'],
  ['Q10908', 'amphibian'],
  ['Q127282', 'fish'], // ray-finned fishes
  ['Q25371', 'fish'], // sharks, rays and chimaeras
  ['Q1390', 'insect'],
  ['Q1358', 'arachnid'],
  ['Q25326', 'mollusc'],
  ['Q25364', 'crustacean'],
  ['Q25441', 'marine-invertebrate'], // cnidarians: corals, jellyfish, anemones
  ['Q44631', 'marine-invertebrate'], // echinoderms: starfish, urchins
];

const CONTINENTS: Record<string, string> = {
  Q15: 'region:africa',
  Q48: 'region:asia',
  Q46: 'region:europe',
  Q49: 'region:north-america',
  Q18: 'region:south-america',
  Q538: 'region:australia', // Oceania
  Q3960: 'region:australia', // Australia (continent)
  Q51: 'region:antarctica',
};
const MADAGASCAR = 'Q1019';

async function sparql<T>(query: string, attempts = 4): Promise<T[]> {
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(`${ENDPOINT}?${new URLSearchParams({ query })}`, {
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const json = (await res.json()) as { results: { bindings: T[] } };
      return json.results.bindings;
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 5_000 * (attempt + 1)));
    }
  }
  throw last;
}

/**
 * Assessed species under a taxon. Very large taxa can time out on the
 * public endpoint; those are split into their child taxa and queried one by
 * one (up to `depth` levels).
 */
async function assessedSpecies(taxon: string, depth = 3): Promise<string[]> {
  try {
    const rows = await sparql<{ item: { value: string } }>(
      `SELECT DISTINCT ?item WHERE {
        ?item wdt:P141 ?status ; wdt:P105 wd:Q7432 .
        ?item wdt:P171* wd:${taxon} . hint:Prior hint:gearing "forward" .
      }`,
      depth > 0 ? 2 : 4,
    );
    return rows.map((r) => qid(r.item.value));
  } catch (err) {
    if (depth <= 0) {
      console.warn(`  gave up on ${taxon}: ${String(err)}`);
      return [];
    }
    const children = await sparql<{ c: { value: string } }>(`SELECT DISTINCT ?c WHERE { ?c wdt:P171 wd:${taxon} }`);
    console.log(`  ${taxon} too big, splitting into ${children.length} sub-groups`);
    const out: string[] = [];
    for (const c of children) {
      out.push(...(await assessedSpecies(qid(c.c.value), depth - 1)));
      await new Promise((r) => setTimeout(r, 500));
    }
    return out;
  }
}

const qid = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);


// ---------------------------------------------------------------- stage 1: species per class
const CACHE = join(ROOT, '.cache', 'wikidata-stage1.json');
const classOf = new Map<string, AnimalClass>(existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : []);
if (!classOf.size) {
  for (const [taxon, cls] of CLASSES) {
    const found = await assessedSpecies(taxon);
    for (const id of found) if (!classOf.has(id)) classOf.set(id, cls);
    console.log(`  ${cls} (${taxon}): ${found.length} assessed species`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  mkdirSync(join(ROOT, '.cache'), { recursive: true });
  writeFileSync(CACHE, JSON.stringify([...classOf]));
} else {
  console.log(`  stage 1 from cache: ${classOf.size} species`);
}

// ---------------------------------------------------------------- stage 2: details in batches
interface Row {
  item: { value: string };
  label?: { value: string };
  title: { value: string };
  n: { value: string };
  taxon: { value: string };
  places?: { value: string };
  conts?: { value: string };
  alts?: { value: string };
}
const ids = [...classOf.keys()];
const records: Record<string, unknown>[] = [];
const BATCH = 300;
for (let i = 0; i < ids.length; i += BATCH) {
  const values = ids.slice(i, i + BATCH).map((id) => `wd:${id}`).join(' ');
  let rows: Row[];
  try {
    rows = await sparql<Row>(`
    SELECT ?item ?label ?title ?n ?taxon
      (GROUP_CONCAT(DISTINCT STR(?place); separator="|") AS ?places)
      (GROUP_CONCAT(DISTINCT STR(?cont); separator="|") AS ?conts)
      (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts)
    WHERE {
      VALUES ?item { ${values} }
      ?item wdt:P225 ?taxon ; wikibase:sitelinks ?n .
      ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title .
      OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }
      OPTIONAL { ?item wdt:P183 ?place . OPTIONAL { ?place wdt:P30 ?cont } }
      OPTIONAL { ?item skos:altLabel ?alt . FILTER(LANG(?alt) = "en") }
    } GROUP BY ?item ?label ?title ?n ?taxon`);
  } catch (err) {
    console.warn(`\n  batch at ${i} failed, skipped: ${String(err)}`);
    continue;
  }
  for (const r of rows) {
    const id = qid(r.item.value);
    const name = commonName(r.label?.value, r.title.value, r.taxon.value);
    if (!name) continue;
    const places = (r.places?.value ?? '').split('|').filter(Boolean).map(qid);
    const conts = (r.conts?.value ?? '').split('|').filter(Boolean).map(qid);
    const tags = new Set<string>();
    for (const c of conts) if (CONTINENTS[c]) tags.add(CONTINENTS[c]);
    if (places.includes(MADAGASCAR)) {
      tags.add('region:madagascar');
      tags.add('region:africa');
    }
    const sci = r.taxon.value.toLowerCase();
    const aliases = (r.alts?.value ?? '')
      .split('|')
      .map((a) => a.trim())
      .filter((a) => a && a.toLowerCase() !== sci && a.length <= 40 && !/[()]/.test(a))
      .slice(0, 4);
    records.push({
      name,
      class: classOf.get(id),
      scientificName: r.taxon.value,
      aliases,
      tags: [...tags].sort(),
      wikidata: id,
      enwiki: r.title.value,
      sitelinks: Number(r.n.value),
    });
  }
  process.stdout.write(`  details ${Math.min(i + BATCH, ids.length)}/${ids.length}, kept ${records.length}\r`);
  await new Promise((r) => setTimeout(r, 1000));
}
process.stdout.write('\n');
records.sort((a, b) => String(a.name).localeCompare(String(b.name)));
writeFileSync(OUT, JSON.stringify(records, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(`wikidata-species.json: ${records.length} species with an English name and Wikipedia article`);
