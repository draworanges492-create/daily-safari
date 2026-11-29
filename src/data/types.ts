export const ANIMAL_CLASSES = [
  'mammal',
  'bird',
  'reptile',
  'amphibian',
  'fish',
  'insect',
  'arachnid',
  'mollusc',
  'crustacean',
  'marine-invertebrate',
  'other-invertebrate',
] as const;
export type AnimalClass = (typeof ANIMAL_CLASSES)[number];

export type TierNumber = 1 | 2 | 3 | 4 | 5;

/** Number of rarity tiers (1 = most common, TIER_COUNT = rarest). */
export const TIER_COUNT = 5;

export interface Animal {
  id: string;
  name: string;
  aliases: string[];
  class: AnimalClass;
  habitats: string[];
  tags: string[];
  tier: TierNumber;
  popularity: number;
  /** Set on specific animals split off a generic one (Bengal Tiger -> tiger). */
  parentId?: string;
  /** Set on animals imported from a bulk source (e.g. "wikidata"). */
  source?: string;
  /** Wikidata id (data pipeline only: group, IUCN status and endemic tags). */
  wikidata?: string;
}

export interface Prompt {
  id: string;
  text: string;
  tags: string[];
  minPool: number;
  difficulty: 1 | 2 | 3;
  /** Kind of question (place, ocean, weight, name…); the daily safari mixes families. */
  family: string;
}
