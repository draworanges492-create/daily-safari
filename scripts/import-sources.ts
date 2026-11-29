/**
 * Phase 2 import pipeline. Merges extra animal records from openly licensed
 * sources listed in data-sources/manifest.json into src/data/animals.json.
 *
 * For every source:
 *   1. load the file through its adapter ("native" or "wikidata-sparql"),
 *   2. validate each record (name + class required; tags/habitats checked),
 *   3. dedupe against what is already there by normalized name, alias,
 *      compact form and scientific name — existing records win, but new
 *      aliases are merged in,
 *   4. fill a missing tier from popularity (flagged `needsReview` in the
 *      report so an editor confirms it).
 *
 *   npm run data:import              # merge and write animals.json
 *   npm run data:import -- --dry-run # report only
 *
 * Run after generate-animals.ts (npm run data does this for you).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANIMAL_CLASSES, type Animal, type AnimalClass, type TierNumber } from '../src/data/types';
import { suggestTier } from '../src/data/tier-suggest';
import { compact, normalize } from '../src/validation/normalize';
import { habitatsFromName, narrowRegions, titleCaseName } from './places';
import { DATA_DIR, ROOT, readJson, slugify, writeJsonLines } from './lib';

interface SourceEntry {
  file: string;
  name: string;
  license: string;
  url?: string;
  adapter?: 'native' | 'wikidata-sparql';
  enabled?: boolean;
  /** Stored on each imported animal as `source` (bulk sources are indexed more cheaply). */
  sourceTag?: string;
  /** Add the scientific name as an accepted answer (default true). */
  scientificNameAlias?: boolean;
  /** Title-case names ("red fox" -> "Red Fox") (default false). */
  titleCase?: boolean;
  /** Fill missing regions/habitats from words in the name (default false). */
  inferFromName?: boolean;
}

/** Shape accepted from a source after its adapter runs. */
interface ImportRecord {
  name: string;
  class: string;
  scientificName?: string;
  aliases?: string[];
  habitats?: string[];
  tags?: string[];
  tier?: number;
  popularity?: number;
  /** Wikidata id, used to link subspecies to their species. */
  wikidata?: string;
  /** For a subspecies: its species' Wikidata id (becomes `parentId`). */
  parentWikidata?: string;
}

const SOURCES_DIR = join(ROOT, 'data-sources');
const dryRun = process.argv.includes('--dry-run');

const CLASS_SYNONYMS: Record<string, AnimalClass> = {
  mammalia: 'mammal', aves: 'bird', reptilia: 'reptile', amphibia: 'amphibian',
  actinopterygii: 'fish', chondrichthyes: 'fish', insecta: 'insect', arachnida: 'arachnid',
  mollusca: 'mollusc', gastropoda: 'mollusc', cephalopoda: 'mollusc', bivalvia: 'mollusc',
  malacostraca: 'crustacean', crustacea: 'crustacean', cnidaria: 'marine-invertebrate',
  echinodermata: 'marine-invertebrate', porifera: 'marine-invertebrate',
};

function adapt(entry: SourceEntry, raw: unknown): ImportRecord[] {
  if (entry.adapter === 'wikidata-sparql') {
    // Expected query vars: ?itemLabel ?taxonName ?classLabel (optional ?altLabels)
    const rows = (raw as { results: { bindings: Record<string, { value: string }>[] } }).results.bindings;
    return rows.map((b) => ({
      name: b.itemLabel?.value ?? '',
      scientificName: b.taxonName?.value,
      class: (b.classLabel?.value ?? '').toLowerCase(),
      aliases: b.altLabels?.value ? b.altLabels.value.split(/,\s*/) : [],
    }));
  }
  return raw as ImportRecord[];
}

/**
 * Tags a subspecies inherits from its species. Regions only when the species
 * lives in a single region: the Tibetan wolf is not North American just
 * because wolves are (its name may still pin a region, see narrowRegions).
 */
function inheritableTags(parent: Animal): string[] {
  const regions = parent.tags.filter((t) => t.startsWith('region:'));
  return regions.length > 1 ? parent.tags.filter((t) => !t.startsWith('region:')) : [...parent.tags];
}

/** Aliases must be in Latin script and normalise to something (no Hebrew/Bengali labels). */
function usableAlias(text: string): boolean {
  const n = normalize(text);
  return n.length >= 2 && /^[a-z0-9 ]+$/.test(n) && /^[\p{Script=Latin}\d\s'’.,\-()]+$/u.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

function toClass(value: string): AnimalClass | undefined {
  const v = value.toLowerCase().trim();
  if ((ANIMAL_CLASSES as readonly string[]).includes(v)) return v as AnimalClass;
  return CLASS_SYNONYMS[v];
}

const animals = readJson<Animal[]>(join(DATA_DIR, 'animals.json'));
const byForm = new Map<string, Animal>();
const index = (a: Animal) => {
  for (const text of [a.name, ...a.aliases]) {
    const n = normalize(text);
    if (!n) continue;
    byForm.set(n, a);
    byForm.set(compact(n), a);
  }
};
animals.forEach(index);

const manifestPath = join(SOURCES_DIR, 'manifest.json');
if (!existsSync(manifestPath)) {
  console.log('No data-sources/manifest.json — nothing to import.');
  process.exit(0);
}
const manifest = readJson<{ sources: SourceEntry[] }>(manifestPath);

let added = 0;
let merged = 0;
/** Wikidata id -> animal id, for every imported or merged species. */
const byWikidata = new Map<string, Animal>();
const problems: string[] = [];
const needsReview: string[] = [];

for (const source of manifest.sources.filter((s) => s.enabled !== false)) {
  if (!source.license) {
    problems.push(`${source.file}: no license declared — skipped`);
    continue;
  }
  if (!existsSync(join(SOURCES_DIR, source.file))) {
    problems.push(`${source.file}: file not found — skipped (see its fetch script)`);
    continue;
  }
  const records = adapt(source, JSON.parse(readFileSync(join(SOURCES_DIR, source.file), 'utf8')));
  for (const [i, rec] of records.entries()) {
    const where = `${source.file}#${i} (${rec.name || '?'})`;
    const cls = toClass(rec.class ?? '');
    if (!rec.name?.trim()) { problems.push(`${where}: missing name`); continue; }
    if (!cls) { problems.push(`${where}: unknown class "${rec.class}"`); continue; }
    if (rec.tier !== undefined && (!Number.isInteger(rec.tier) || rec.tier < 1 || rec.tier > 5)) {
      problems.push(`${where}: tier must be 1-5`);
      continue;
    }
    const parent = rec.parentWikidata ? byWikidata.get(rec.parentWikidata) : undefined;
    if (rec.parentWikidata && !parent) continue; // its species wasn't imported
    const forms = [rec.name, rec.scientificName, ...(rec.aliases ?? [])].filter(Boolean) as string[];
    const existing = forms.map((f) => byForm.get(normalize(f)) ?? byForm.get(compact(normalize(f)))).find(Boolean);
    if (existing && rec.parentWikidata) continue; // already known (e.g. an alias that split-variants turns into its own animal)
    if (existing) {
      if (rec.wikidata) {
        byWikidata.set(rec.wikidata, existing);
        existing.wikidata ??= rec.wikidata;
      }
      // Dedupe: keep the editorial record, merge unseen aliases.
      const newAliases = forms.filter(
        (f) =>
          usableAlias(f) &&
          !byForm.has(normalize(f)) &&
          !byForm.has(compact(normalize(f))) &&
          !(source.scientificNameAlias === false && f === rec.scientificName),
      );
      if (newAliases.length) {
        existing.aliases.push(...newAliases);
        index(existing);
        merged++;
      }
      continue;
    }
    const popularity = rec.popularity ?? 10;
    const tier = Math.min(4, rec.tier ?? suggestTier(popularity)) as TierNumber;
    if (rec.tier === undefined && !source.sourceTag) needsReview.push(`${rec.name} -> tier ${tier} (from popularity ${popularity})`);
    const name = source.titleCase ? titleCaseName(rec.name) : rec.name.trim();
    // A subspecies lives where its species lives, narrowed by its name.
    let tags = parent ? narrowRegions(inheritableTags(parent), name) : [...new Set(rec.tags ?? [])];
    let habitats = parent ? [...parent.habitats] : rec.habitats ?? [];
    if (source.inferFromName) {
      if (!tags.some((t) => t.startsWith('region:'))) tags = narrowRegions(tags, name);
      if (!habitats.length) habitats = habitatsFromName(name);
    }
    const sciAlias = source.scientificNameAlias !== false && rec.scientificName ? [rec.scientificName] : [];
    const cls2 = parent ? parent.class : cls;
    const animal: Animal = {
      id: slugify(name),
      name,
      ...(parent ? { parentId: parent.id } : {}),
      aliases: [...new Set([...(rec.aliases ?? []), ...sciAlias])].filter(
        (a) => usableAlias(a) && normalize(a) !== normalize(name) && !byForm.has(compact(normalize(a))),
      ),
      class: cls2,
      habitats,
      tags: tags.sort(),
      tier,
      popularity,
      ...(source.sourceTag ? { source: source.sourceTag } : {}),
      ...(rec.wikidata ? { wikidata: rec.wikidata } : {}),
    };
    if (animals.some((a) => a.id === animal.id)) { problems.push(`${where}: id ${animal.id} already used`); continue; }
    animals.push(animal);
    index(animal);
    if (rec.wikidata) byWikidata.set(rec.wikidata, animal);
    added++;
  }
}

for (const p of problems) console.warn(`skip: ${p}`);
for (const r of needsReview) console.log(`review tier: ${r}`);
console.log(`import: +${added} animals, aliases merged into ${merged}, ${problems.length} skipped, ${needsReview.length} tiers to review${dryRun ? ' (dry run)' : ''}`);
if (!dryRun && (added || merged)) {
  animals.sort((a, b) => a.id.localeCompare(b.id));
  writeJsonLines(join(DATA_DIR, 'animals.json'), animals);
}
