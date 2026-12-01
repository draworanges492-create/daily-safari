import { describe, expect, it } from 'vitest';
import { checkAchievements, getAchievements, getLegendaryCount } from '../../src/game/achievements';
import factsJson from '../../src/data/facts.json';
import type { KeyValueStore } from '../../src/game/storage';

const memory = (): KeyValueStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('achievements', () => {
  it('unlocks once, with the date, and counts Legendary finds across safaris', () => {
    const kv = memory();
    const first = checkAchievements({ stopTiers: [5, 4, 3, 2, 1, 4, 4], score: 420, streak: 1, journal: 7 }, '2026-12-01', kv);
    expect(first.map((a) => a.id)).toEqual(expect.arrayContaining(['first-safari', 'full-trail', 'legendary', 'spectrum', 'score-350']));
    expect(first.map((a) => a.id)).not.toContain('off-path');
    expect(getAchievements(kv)['legendary']).toBe('2026-12-01');
    expect(getLegendaryCount(kv)).toBe(1);

    const again = checkAchievements({ stopTiers: [5, 5, 5, 5, null, 4, 4], score: 500, streak: 2, journal: 12 }, '2026-12-02', kv);
    expect(again.map((a) => a.id).sort()).toEqual(['legendary-5', 'score-500']);
    expect(getLegendaryCount(kv)).toBe(5);
  });
  it('"off the beaten path" needs every stop scored and no Trailside', () => {
    const ids = (t: (1 | 2 | 3 | 4 | 5 | null)[]) => checkAchievements({ stopTiers: t, score: 0, streak: 0, journal: 0 }, 'd', memory()).map((a) => a.id);
    expect(ids([2, 3, 4, 4, 3, 2, 2])).toContain('off-path');
    expect(ids([2, 3, 4, 4, 3, 2, null])).not.toContain('off-path');
    expect(ids([2, 3, 4, 4, 3, 2, 1])).not.toContain('off-path');
  });
});

describe('facts', () => {
  it('blurbs are short, tidy sentences', () => {
    const facts = Object.values(factsJson as Record<string, { text: string; title: string }>);
    expect(facts.length).toBeGreaterThan(200);
    for (const f of facts) {
      expect(f.text.length, f.title).toBeLessThanOrEqual(330);
      expect(f.text, f.title).not.toMatch(/\(\s*[,;)]|\{\{|\[\[|<ref/);
    }
  });
});
