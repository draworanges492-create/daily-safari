/** Validates animals.json and prompts.json. Exits non-zero on any error. */
import { join } from 'node:path';
import type { Animal, Prompt } from '../src/data/types';
import { validateAnimals, validatePrompts } from '../src/data/validate';
import { DATA_DIR, readJson } from './lib';

const animals = readJson<Animal[]>(join(DATA_DIR, 'animals.json'));
const prompts = readJson<Prompt[]>(join(DATA_DIR, 'prompts.json'));

const a = validateAnimals(animals);
const p = validatePrompts(prompts, animals);
const errors = [...a.errors, ...p.errors];
const warnings = [...a.warnings, ...p.warnings];

for (const w of warnings) console.warn(`warn: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`validated ${animals.length} animals, ${prompts.length} prompts: ${errors.length} errors, ${warnings.length} warnings`);
if (errors.length) process.exit(1);
