/**
 * Wikipedia blurbs for Legendary answers (src/data/facts.json, built by
 * scripts/make-facts.ts). Loaded on first use so the main bundle stays small.
 */
export interface Fact {
  text: string;
  /** English Wikipedia article title. */
  title: string;
}

let facts: Promise<Record<string, Fact>> | null = null;

export function factFor(animalId: string): Promise<Fact | null> {
  facts ??= import('../data/facts.json').then((m) => m.default as Record<string, Fact>).catch(() => ({}));
  return facts.then((all) => all[animalId] ?? null);
}

export const wikipediaUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
