import { describe, expect, it } from 'vitest';
import { SAFARI_ROUNDS, TIERS, tierDef } from '../../src/game/config';
import {
  safariNumber,
  chooseOption,
  createSafari,
  createUnlimited,
  gameId,
  currentRound,
  endRound,
  missedAnswers,
  nextRound,
  rarest,
  remainingMs,
  safariDate,
  startRound,
  submitText,
  tierFor,
  tierCounts,
  totalScore,
  type GameState,
} from '../../src/game/engine';
import animals from '../../src/data/animals.json';
import prompts from '../../src/data/prompts.json';
import type { Animal, Prompt } from '../../src/data/types';
import { createGameData } from '../../src/game/data';

// Real animals and prompts, plus a few fixed prompts the tests rely on.
const FIXED: Prompt[] = [
  { id: 't-flightless', text: "Name a bird that can't fly", tags: ['class:bird', 'trait:cannot-fly'], minPool: 99999, difficulty: 2, family: 'test' },
  { id: 't-africa', text: 'Name a mammal native to Africa', tags: ['class:mammal', 'region:africa'], minPool: 99999, difficulty: 1, family: 'test' },
  { id: 't-europe', text: 'Name a mammal native to Europe', tags: ['class:mammal', 'region:europe'], minPool: 99999, difficulty: 1, family: 'test' },
];
const data = createGameData(animals as Animal[], [...(prompts as Prompt[]), ...FIXED]);

/** A safari whose first stop uses the prompt with exactly these tags. */
function safariWithPrompt(tags: string[]): GameState {
  const prompt = FIXED.find((p) => JSON.stringify(p.tags) === JSON.stringify(tags));
  if (!prompt) throw new Error(`no prompt ${tags}`);
  const s = createSafari(data, '2026-11-28');
  s.rounds[0].promptId = prompt.id;
  return startRound(s, 1_000);
}

describe('safari number', () => {
  it('counts days from the first archive day, across month and year ends', () => {
    expect(safariNumber('2026-11-01')).toBe(1);
    expect(safariNumber('2026-11-30')).toBe(30);
    expect(safariNumber('2026-12-01')).toBe(31);
    expect(safariNumber('2027-01-01')).toBe(62);
    expect(safariNumber('2027-03-29')).toBe(149);
  });
});

describe('daily safari creation', () => {
  it('deals 7 distinct playable prompts', () => {
    const s = createSafari(data, '2026-11-28');
    expect(s.rounds).toHaveLength(SAFARI_ROUNDS);
    expect(new Set(s.rounds.map((r) => r.promptId)).size).toBe(SAFARI_ROUNDS);
    for (const r of s.rounds) expect(data.pool(r.promptId).size).toBeGreaterThanOrEqual(8);
  });
  it('is the same for everyone on a date and changes the next day', () => {
    const a = createSafari(data, '2026-11-28').rounds.map((r) => r.promptId);
    const b = createSafari(data, '2026-11-28').rounds.map((r) => r.promptId);
    const c = createSafari(data, '2026-11-29').rounds.map((r) => r.promptId);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it('every stop is a different kind of question', () => {
    // Real prompts only: the fixed test prompts above share one family.
    const real = createGameData(animals as Animal[], prompts as Prompt[]);
    for (const date of ['2026-01-01', '2026-06-15', '2027-03-09', '2026-12-01']) {
      const families = createSafari(real, date).rounds.map((r) => real.promptById.get(r.promptId)!.family);
      expect(new Set(families).size).toBe(families.length);
    }
  });
  it('uses the local calendar date', () => {
    expect(safariDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('state is plain JSON', () => {
    const s = createSafari(data, '2026-11-28');
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('archive and unlimited', () => {
  it('an archive day has exactly the prompts that day\'s daily safari had', () => {
    const daily = createSafari(data, '2026-11-20', 'daily');
    const archive = createSafari(data, '2026-11-20', 'archive');
    expect(archive.rounds.map((r) => r.promptId)).toEqual(daily.rounds.map((r) => r.promptId));
    expect(archive.config.mode).toBe('archive');
    expect(gameId(archive)).toBe('safari:2026-11-20');
  });
  it('unlimited safaris get their own prompts per nonce, all different kinds', () => {
    const a = createUnlimited(data, '2026-11-29', 'a1');
    const b = createUnlimited(data, '2026-11-29', 'b2');
    expect(a.rounds.map((r) => r.promptId)).not.toEqual(b.rounds.map((r) => r.promptId));
    expect(a.rounds).toHaveLength(SAFARI_ROUNDS);
    expect(gameId(a)).toBe('unlimited:a1');
    const families = a.rounds.map((r) => data.promptById.get(r.promptId)!.family);
    expect(new Set(families).size).toBe(families.length);
  });
});

describe('scoring', () => {
  it('tiers score 5 / 30 / 55 / 85 / 100, from config', () => {
    expect(TIERS.map((t) => t.points)).toEqual([5, 30, 55, 85, 100]);
  });
  it('awards the animal tier points and ends the stop', () => {
    const s = safariWithPrompt(['class:bird', 'trait:cannot-fly']);
    const { state, feedback } = submitText(s, 'kiwi', data, 2_000);
    expect(feedback.type).toBe('accepted');
    expect(currentRound(state).answers[0].points).toBe(tierDef(tierFor(data, 't-flightless', 'kiwi')).points);
    expect(state.phase).toBe('round-results');
  });
  it('common animals score less than obscure ones', () => {
    const lion = submitText(safariWithPrompt(['class:mammal', 'region:africa']), 'lion', data);
    const aardwolf = submitText(safariWithPrompt(['class:mammal', 'region:africa']), 'aardwolf', data);
    if (lion.feedback.type !== 'accepted' || aardwolf.feedback.type !== 'accepted') throw new Error('expected accept');
    expect(lion.feedback.answer.points).toBe(5);
    expect(aardwolf.feedback.answer.points).toBeGreaterThan(lion.feedback.answer.points);
  });
  it('an animal that does not fit is a redo: the next fitting animal becomes the answer', () => {
    const s = safariWithPrompt(['class:bird', 'trait:cannot-fly']);
    const wrong = submitText(s, 'eagle', data);
    expect(wrong.feedback.type).toBe('wrong-prompt');
    expect(wrong.state.phase).toBe('playing');
    expect(currentRound(wrong.state).answers).toHaveLength(0);
    const right = submitText(wrong.state, 'penguin', data);
    expect(right.state.phase).toBe('round-results');
    expect(currentRound(right.state).answers.map((a) => a.animalId)).toEqual(['penguin']);
  });
  it('unknown words and category words do not use up the answer', () => {
    const s = safariWithPrompt(['class:mammal', 'region:africa']);
    expect(submitText(s, 'xylophone', data)).toMatchObject({ state: { phase: 'playing' }, feedback: { type: 'unknown' } });
    for (const word of ['bird', 'birds', 'fish', 'insect', 'animal']) {
      const r = submitText(s, word, data);
      expect(r.feedback.type).toBe('generic');
      expect(r.state.phase).toBe('playing');
    }
  });
  it('the prompt\'s least-known answer is Legendary (100); every other answer is tier 1-4', () => {
    const tags = ['class:mammal', 'region:africa'];
    const prompt = FIXED.find((p) => JSON.stringify(p.tags) === JSON.stringify(tags))!;
    const legends = [...data.legendary(prompt.id)];
    expect(legends.length).toBeGreaterThanOrEqual(1);
    const top = submitText(safariWithPrompt(tags), data.byId.get(legends[0])!.name, data);
    expect(top.feedback).toMatchObject({ type: 'accepted', answer: { tier: 5, points: 100 } });
    for (const [id, tier] of data.tiers(prompt.id)) {
      if (!legends.includes(id)) expect(tier).toBeLessThanOrEqual(4);
    }
    const counts = [1, 2, 3, 4].map((k) => [...data.tiers(prompt.id).values()].filter((t) => t === k).length);
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[2]).toBeLessThan(counts[3]); // most answers are Deep Jungle
  });
  it('a correction is accepted as the corrected animal', () => {
    const r = submitText(safariWithPrompt(['class:mammal', 'region:africa']), 'elphant', data);
    expect(r.feedback).toMatchObject({ type: 'accepted', via: 'corrected', answer: { animalId: 'elephant' } });
  });
});

describe('ambiguous corrections', () => {
  it('awards nothing until the player picks', () => {
    const s = safariWithPrompt(['class:mammal', 'region:europe']);
    const first = submitText(s, 'buar', data);
    expect(first.feedback.type).toBe('ambiguous');
    expect(first.state.phase).toBe('playing');
    const picked = chooseOption(first.state, 'wild-boar', 'buar', data);
    expect(picked.feedback).toMatchObject({ type: 'accepted', via: 'choice' });
    expect(currentRound(picked.state).answers[0].animalId).toBe('wild-boar');
  });
});

describe('round flow', () => {
  it('timer counts down from startedAt and clamps at the limit', () => {
    const s = safariWithPrompt(['class:mammal', 'region:africa']);
    expect(remainingMs(s, 11_000)).toBe(20_000);
    expect(remainingMs(endRound(s, 999_999), 999_999)).toBe(0);
  });
  it('ready -> playing -> round-results -> ready ... -> final after 7 stops', () => {
    let s = createSafari(data, '2026-11-28');
    for (let i = 0; i < SAFARI_ROUNDS; i++) {
      expect([s.phase, s.roundIndex]).toEqual(['ready', i]);
      s = endRound(startRound(s, i * 100_000), i * 100_000 + 5_000);
      expect(s.phase).toBe('round-results');
      s = nextRound(s);
    }
    expect(s.phase).toBe('final');
  });
  it('missed answers are rarest first; totals, rarest and tier counts add up', () => {
    let s = createSafari(data, '2026-11-28');
    const africa = FIXED[1];
    s.rounds[0].promptId = africa.id;
    s.rounds[1].promptId = africa.id;
    s = submitText(startRound(s, 0), 'lion', data, 1).state;
    s = submitText(startRound(nextRound(s), 2), 'aardvark', data, 3).state;
    const missed = missedAnswers(s, data, 0);
    expect(missed.find((a) => a.id === 'lion')).toBeUndefined();
    expect(missed[0].tier).toBeGreaterThanOrEqual(missed[missed.length - 1].tier);
    const all = s.rounds.flatMap((r) => r.answers);
    expect(rarest(all, data)!.animalId).toBe('aardvark');
    expect(totalScore(s)).toBe(tierDef(tierFor(data, 't-africa', 'lion')).points + tierDef(tierFor(data, 't-africa', 'aardvark')).points);
    expect(Object.values(tierCounts(all)).reduce((a, b) => a + b, 0)).toBe(2);
  });
});
