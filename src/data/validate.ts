/**
 * Dataset + prompt-bank checks shared by scripts/validate-data.ts and the
 * data tests. Returns human-readable problems; empty arrays mean "valid".
 */
import { MAX_STORED_TIER } from '../game/config';
import { promptPool } from '../game/pool';
import { compact, normalize } from '../validation/normalize';
import { ANIMAL_CLASSES, type Animal, type Prompt } from './types';

export const MIN_ANIMALS = 400;
export const MIN_PROMPTS = 150;
export const MIN_PER_TIER = 20;

export interface ValidationReport {
  errors: string[];
  warnings: string[];
}

export function validateAnimals(animals: readonly Animal[]): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  const forms = new Map<string, string>(); // normalized/compact form -> animal id

  if (animals.length < MIN_ANIMALS) errors.push(`only ${animals.length} animals (need ${MIN_ANIMALS}+)`);

  for (const a of animals) {
    const where = `animal "${a.id}"`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id)) errors.push(`${where}: id must be kebab-case`);
    if (ids.has(a.id)) errors.push(`${where}: duplicate id`);
    ids.add(a.id);
    if (!a.name?.trim()) errors.push(`${where}: missing name`);
    if (!Number.isInteger(a.tier) || a.tier < 1 || a.tier > MAX_STORED_TIER) errors.push(`${where}: stored tier must be an integer 1-${MAX_STORED_TIER} (Legendary is per prompt)`);
    if (typeof a.popularity !== 'number' || a.popularity < 0 || a.popularity > 100) {
      errors.push(`${where}: popularity must be 0-100`);
    }
    if (!ANIMAL_CLASSES.includes(a.class)) errors.push(`${where}: unknown class "${a.class}"`);
    if (!Array.isArray(a.aliases)) errors.push(`${where}: aliases must be an array`);
    // Bulk-imported species have no habitat data by design; only editorial ones are flagged.
    if (!a.habitats?.length && !a.source) warnings.push(`${where}: no habitats`);
    for (const tag of a.tags) {
      if (!/^[a-z]+:[a-z0-9-]+$/.test(tag)) errors.push(`${where}: malformed tag "${tag}"`);
    }
    for (const text of [a.name, ...(a.aliases ?? [])]) {
      const n = normalize(text);
      for (const key of new Set([n, compact(n)])) {
        const owner = forms.get(key);
        if (owner && owner !== a.id) errors.push(`${where}: "${text}" collides with animal "${owner}"`);
        else forms.set(key, a.id);
      }
    }
  }

  for (let t = 1; t <= MAX_STORED_TIER; t++) {
    const n = animals.filter((a) => a.tier === t).length;
    if (n === 0) errors.push(`tier ${t} is empty`);
    else if (n < MIN_PER_TIER) warnings.push(`tier ${t} has only ${n} animals`);
  }
  for (const cls of ANIMAL_CLASSES) {
    if (!animals.some((a) => a.class === cls)) warnings.push(`no animals of class ${cls}`);
  }
  return { errors, warnings };
}

export function validatePrompts(prompts: readonly Prompt[], animals: readonly Animal[]): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  if (prompts.length < MIN_PROMPTS) errors.push(`only ${prompts.length} prompts (need ${MIN_PROMPTS}+)`);
  for (const p of prompts) {
    const where = `prompt "${p.id}"`;
    if (ids.has(p.id)) errors.push(`${where}: duplicate id`);
    ids.add(p.id);
    if (!p.text?.trim()) errors.push(`${where}: missing text`);
    if (!p.tags?.length) errors.push(`${where}: no tags`);
    if (![1, 2, 3].includes(p.difficulty)) errors.push(`${where}: difficulty must be 1, 2 or 3`);
    if (typeof p.family !== 'string' || !p.family) errors.push(`${where}: family is required`);
    if (!Number.isInteger(p.minPool) || p.minPool < 1) errors.push(`${where}: minPool must be a positive integer`);
    const pool = promptPool(p, animals).length;
    if (pool < p.minPool) errors.push(`${where}: pool of ${pool} is below minPool ${p.minPool}`);
  }
  return { errors, warnings };
}
