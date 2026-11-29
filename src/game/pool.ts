import type { Animal, Prompt } from '../data/types';
import { normalize } from '../validation/normalize';

const WORLDWIDE_REGIONS = new Set(['africa', 'asia', 'europe', 'north-america', 'south-america', 'australia']);

/** A habitat prompt also accepts these more specific habitats (a rainforest is a forest). */
const HABITAT_INCLUDES: Record<string, string[]> = {
  forest: ['rainforest'],
};

const COLOR_WORDS =['black', 'white', 'red', 'blue', 'green', 'golden', 'yellow', 'gray', 'grey', 'brown', 'pink', 'purple', 'orange', 'silver'];

/** Words in an animal's name that are also the name of another animal. */
function containsOtherAnimal(animal: Animal, nameSet: Set<string>): boolean {
  const words = normalize(animal.name).split(' ');
  if (words.length < 2) return false;
  return words.some((w) => nameSet.has(w) && w !== normalize(animal.name));
}

let cachedNameSet: { source: readonly Animal[]; set: Set<string> } | null = null;
function nameSetFor(all: readonly Animal[]): Set<string> {
  if (cachedNameSet?.source !== all) {
    const set = new Set<string>();
    for (const a of all) {
      set.add(normalize(a.name));
      for (const al of a.aliases) if (!al.includes(' ')) set.add(normalize(al));
    }
    cachedNameSet = { source: all, set };
  }
  return cachedNameSet.set;
}

/**
 * Does `animal` satisfy one prompt tag? Supported forms:
 *   class:bird, habitat:ocean, letter:q, name:multiword, name:contains-fish,
 *   name:has-color, name:contains-animal, name:kind-shark (the name is
 *   "shark" or ends in it), name:ends-a, name:letters-5 (letters, ignoring
 *   spaces), name:double-letter, name:same-ends, any other tag in
 *   `animal.tags`, "!tag" for negation and "a|b" for either.
 */
export function matchesTag(animal: Animal, tag: string, all: readonly Animal[] = []): boolean {
  if (tag.startsWith('!')) return !matchesTag(animal, tag.slice(1), all);
  if (tag.includes('|')) return tag.split('|').some((t) => matchesTag(animal, t, all));
  const [kind, value] = splitTag(tag);
  const name = normalize(animal.name);
  switch (kind) {
    case 'class':
      return animal.class === value;
    case 'habitat':
      return animal.habitats.includes(value) || (HABITAT_INCLUDES[value] ?? []).some((x) => animal.habitats.includes(x));
    case 'letter':
      return name.startsWith(value);
    case 'name':
      if (value === 'multiword') return name.includes(' ');
      if (value === 'contains-fish') return name.replace(/ /g, '').includes('fish');
      if (value === 'has-color') return name.split(' ').some((w) => COLOR_WORDS.includes(w));
      if (value === 'contains-animal') return containsOtherAnimal(animal, nameSetFor(all));
      return matchesNameRule(name, value);
    case 'region':
      // "worldwide" land and freshwater animals count for every inhabited
      // continent (not the poles or Madagascar, which have their own very
      // specific faunas). Worldwide SEA animals and domestic animals don't: a
      // deep-sea crab or a house cat isn't "native to Europe".
      return (
        animal.tags.includes(tag) ||
        (WORLDWIDE_REGIONS.has(value) &&
          animal.tags.includes('region:worldwide') &&
          !animal.tags.includes('trait:domestic') &&
          !animal.tags.includes('trait:pet') &&
          !animal.tags.some((t) => t.startsWith('ocean:')))
      );
    default:
      return animal.tags.includes(tag);
  }
}

export function splitTag(tag: string): [string, string] {
  const i = tag.indexOf(':');
  return i < 0 ? [tag, ''] : [tag.slice(0, i), tag.slice(i + 1)];
}

/** Every animal that is a valid answer to the prompt (all tags must match). */
export function promptPool(prompt: Pick<Prompt, 'tags'>, animals: readonly Animal[]): Animal[] {
  return animals.filter((a) => prompt.tags.every((t) => matchesTag(a, t, animals)));
}

/** Name rules that only look at the (normalized) name. */
function matchesNameRule(name: string, rule: string): boolean {
  const letters = name.replace(/[^a-z]/g, '');
  if (rule.startsWith('kind-')) {
    const word = rule.slice(5);
    return name === word || name.endsWith(` ${word}`);
  }
  if (rule.startsWith('ends-')) return letters.endsWith(rule.slice(5));
  if (rule.startsWith('letters-')) return letters.length === Number(rule.slice(8));
  if (rule === 'double-letter') return /([a-z])\1/.test(letters);
  if (rule === 'same-ends') return letters.length > 2 && letters[0] === letters[letters.length - 1];
  if (rule.startsWith('contains-') && rule.length === 10) return letters.includes(rule.slice(9));
  if (rule === 'three-words') return name.split(' ').length >= 3;
  if (rule === 'one-word') return !name.includes(' ');
  return false;
}
