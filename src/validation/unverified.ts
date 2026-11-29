import { load, save, type KeyValueStore } from '../game/storage';

/**
 * Words the resolver couldn't place. Reviewed by the team to find new
 * aliases and common misspellings (see README, "Reviewing unknown words").
 */
export interface UnverifiedEntry {
  word: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  /** Prompt the word was typed for, most recent. Helps spot missing tags. */
  lastPromptId?: string;
}

const KEY = 'unverified';

export function getUnverified(kv?: KeyValueStore | null): UnverifiedEntry[] {
  const map = load<Record<string, UnverifiedEntry>>(KEY, {}, kv);
  return Object.values(map).sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen));
}

export function logUnverified(
  normalized: string,
  promptId: string | undefined,
  now = new Date(),
  kv?: KeyValueStore | null,
): UnverifiedEntry {
  const map = load<Record<string, UnverifiedEntry>>(KEY, {}, kv);
  const stamp = now.toISOString();
  const entry = map[normalized] ?? { word: normalized, count: 0, firstSeen: stamp, lastSeen: stamp };
  entry.count += 1;
  entry.lastSeen = stamp;
  entry.lastPromptId = promptId;
  map[normalized] = entry;
  save(KEY, map, kv);
  return entry;
}

export function clearUnverified(kv?: KeyValueStore | null): void {
  save(KEY, {}, kv);
}
