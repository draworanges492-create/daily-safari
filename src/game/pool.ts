import type { Animal, Prompt } from '../data/types';
import { normalize } from '../validation/normalize';

const WORLDWIDE_REGIONS = new Set(['africa', 'asia', 'europe', 'north-america', 'south-america', 'australia']);

/** A habitat prompt also accepts these more specific habitats (a rainforest is a forest). */
const HABITAT_INCLUDES: Record<string, string[]> = {
  forest: ['rainforest'],
};

/** "Eats other animals" also takes fish-eaters and insect-eaters (a penguin, an anteater). */
const DIET_INCLUDES: Record<string, string[]> = {
  carnivore: ['piscivore', 'insectivore'],
};

const COLOR_WORDS =['black', 'white', 'red', 'blue', 'green', 'golden', 'yellow', 'gray', 'grey', 'brown', 'pink', 'purple', 'orange', 'silver'];

/** Hidden inside a word only counts for animals most players know. */
const HIDDEN_POPULARITY = 85;
/** Group words players count as animals though they aren't one animal in the list. */
const ALSO_HIDDEN = ['fish'];
/** Everyday words that happen to contain an animal ("wesTERN", "CROWned", "giANT"). */
const NOT_HIDING = new Set(['western', 'eastern', 'northern', 'southern', 'crowned', 'giant', 'elegant', 'brilliant', 'aberrant', 'tyrant']);

interface NameSets {
  /** Every one-word animal name or alias: a separate word must be one of these. */
  words: Set<string>;
  /** Well-known one-word names that may also be hidden inside a word. */
  hidden: Set<string>;
}

/** Is a well-known animal hidden in this one word? Four letters or more anywhere
 *  ("kingFISHer"), three at either end with a real word left over ("ANTbird", "bobCAT"). */
function hidesAnimal(word: string, own: Set<string>, hidden: Set<string>): boolean {
  if (NOT_HIDING.has(word)) return false;
  for (let i = 0; i < word.length; i++) {
    for (let j = i + 3; j <= word.length; j++) {
      const part = word.slice(i, j);
      if (part === word || own.has(part) || !hidden.has(part)) continue;
      const atEdge = (i === 0 && word.length - j >= 3) || (j === word.length && i >= 3);
      if (part.length >= 4 || atEdge) return true;
    }
  }
  return false;
}

/**
 * Another animal in the name: a separate word before its kind ("Turkey Vulture") or a
 * well-known animal hidden inside a word ("Kingfisher", "Antbird", "Frogmouth").
 * People's names ("Bates's Swift") don't count.
 */
function containsOtherAnimal(animal: Animal, sets: NameSets): boolean {
  const name = normalize(animal.name);
  const words = name.split(' ');
  // A separate word, but not the animal's own kind: "TURKEY Vulture" and
  // "TIGER Shark" hide an animal; "Bengal Tiger" is just a tiger.
  const own = new Set([name, ...animal.aliases.map(normalize)]);
  if (words.length > 1 && words.slice(0, -1).some((w) => sets.words.has(w) && !own.has(w))) return true;
  return animal.name
    .split(/[\s-]+/)
    .filter((w) => !/['’]/.test(w))
    .map(normalize)
    .some((w) => hidesAnimal(w, own, sets.hidden));
}

let cachedNameSet: { source: readonly Animal[]; sets: NameSets } | null = null;
function nameSetFor(all: readonly Animal[]): NameSets {
  if (cachedNameSet?.source !== all) {
    const words = new Set<string>();
    const hidden = new Set<string>(ALSO_HIDDEN);
    for (const a of all) {
      const name = normalize(a.name);
      words.add(name);
      for (const al of a.aliases) if (!al.includes(' ')) words.add(normalize(al));
      if (a.popularity >= HIDDEN_POPULARITY && name.length >= 3 && !name.includes(' ')) hidden.add(name);
    }
    cachedNameSet = { source: all, sets: { words, hidden } };
  }
  return cachedNameSet.sets;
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
    case 'diet':
      return animal.tags.includes(tag) || (DIET_INCLUDES[value] ?? []).some((x) => animal.tags.includes(`diet:${x}`));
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
