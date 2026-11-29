import animals from '../src/data/animals.json';
import prompts from '../src/data/prompts.json';
import type { Animal, Prompt } from '../src/data/types';
import { createGameData, type GameData } from '../src/game/data';

let data: GameData | undefined;
/** Real dataset, built once per test file. */
export function realData(): GameData {
  data ??= createGameData(animals as Animal[], prompts as Prompt[]);
  return data;
}

export function memoryStore() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}
