import animalsJson from '../data/animals.json';
import promptsJson from '../data/prompts.json';
import type { Animal, Prompt, TierNumber } from '../data/types';
import { AnswerResolver } from '../validation/resolver';
import { promptPool } from './pool';
import { legendsOf, rankTiers } from './tiers';

/** Everything the rules need that isn't game state. Built once, shared. */
export interface GameData {
  animals: readonly Animal[];
  byId: ReadonlyMap<string, Animal>;
  prompts: readonly Prompt[];
  promptById: ReadonlyMap<string, Prompt>;
  resolver: AnswerResolver;
  pool(promptId: string): ReadonlySet<string>;
  /** Tier of every valid answer to the prompt (src/game/tiers.ts). */
  tiers(promptId: string): ReadonlyMap<string, TierNumber>;
  /** The prompt's Legendary answers: its least-known animal (rarely two). */
  legendary(promptId: string): ReadonlySet<string>;
}

export function createGameData(animals: readonly Animal[], prompts: readonly Prompt[]): GameData {
  const byId = new Map(animals.map((a) => [a.id, a]));
  const promptById = new Map(prompts.map((p) => [p.id, p]));
  const pools = new Map<string, Set<string>>();
  const tierMaps = new Map<string, Map<string, TierNumber>>();
  const legends = new Map<string, Set<string>>();
  let resolver: AnswerResolver | undefined;
  return {
    animals,
    byId,
    prompts,
    promptById,
    get resolver() {
      resolver ??= new AnswerResolver(animals);
      return resolver;
    },
    pool(promptId) {
      let pool = pools.get(promptId);
      if (!pool) {
        const prompt = promptById.get(promptId);
        pool = new Set(prompt ? promptPool(prompt, animals).map((a) => a.id) : []);
        pools.set(promptId, pool);
      }
      return pool;
    },
    tiers(promptId) {
      let map = tierMaps.get(promptId);
      if (!map) {
        map = rankTiers([...this.pool(promptId)].map((id) => byId.get(id)!));
        tierMaps.set(promptId, map);
      }
      return map;
    },
    legendary(promptId) {
      let set = legends.get(promptId);
      if (!set) {
        set = legendsOf(this.tiers(promptId));
        legends.set(promptId, set);
      }
      return set;
    },
  };
}

let shared: GameData | undefined;
export function gameData(): GameData {
  shared ??= createGameData(animalsJson as Animal[], promptsJson as Prompt[]);
  return shared;
}
