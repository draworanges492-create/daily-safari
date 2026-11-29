import { describe, expect, it } from 'vitest';
import { load, save } from '../../src/game/storage';
import { clearUnverified, getUnverified, logUnverified } from '../../src/validation/unverified';
import { memoryStore } from '../helpers';

describe('unverified log', () => {
  it('records count and timestamps per word', () => {
    const kv = memoryStore();
    logUnverified('dragon', 'p1', new Date('2026-01-01T00:00:00Z'), kv);
    logUnverified('dragon', 'p2', new Date('2026-01-02T00:00:00Z'), kv);
    logUnverified('unicorn', 'p2', new Date('2026-01-03T00:00:00Z'), kv);
    const [top, second] = getUnverified(kv);
    expect(top).toMatchObject({ word: 'dragon', count: 2, firstSeen: '2026-01-01T00:00:00.000Z', lastSeen: '2026-01-02T00:00:00.000Z', lastPromptId: 'p2' });
    expect(second.word).toBe('unicorn');
    clearUnverified(kv);
    expect(getUnverified(kv)).toEqual([]);
  });
});

describe('storage helpers', () => {
  it('falls back when storage is missing or corrupt', () => {
    expect(load('x', 5, null)).toBe(5);
    const kv = memoryStore();
    kv.setItem('akr:bad', '{not json');
    expect(load('bad', 'ok', kv)).toBe('ok');
    save('good', { a: 1 }, kv);
    expect(load('good', null, kv)).toEqual({ a: 1 });
  });
});

describe('daily safari results', () => {
  const result = (date: string, score: number) => ({ date, score, finds: 3, roundScores: [score], tierCounts: [1, 1, 1, 0, 0], rarestId: null });
  it('records once per day and tracks streaks and best score', async () => {
    const { recordSafari, getSafariStats, getSafariResult } = await import('../../src/game/storage');
    const kv = memoryStore();
    expect(recordSafari(result('2026-11-27', 300), kv)).toMatchObject({ first: true, newBest: true });
    expect(recordSafari(result('2026-11-27', 999), kv).first).toBe(false);
    expect(getSafariResult('2026-11-27', kv)?.score).toBe(300);
    recordSafari(result('2026-11-28', 200), kv);
    expect(getSafariStats(kv)).toMatchObject({ played: 2, streak: 2, bestStreak: 2, bestScore: 300 });
    recordSafari(result('2026-12-01', 500), kv);
    expect(getSafariStats(kv)).toMatchObject({ played: 3, streak: 1, bestStreak: 2, bestScore: 500 });
  });
  it('previousDate crosses month and year boundaries', async () => {
    const { previousDate } = await import('../../src/game/storage');
    expect(previousDate('2026-03-01')).toBe('2026-02-28');
    expect(previousDate('2027-01-01')).toBe('2026-12-31');
  });
});

describe('archive and unlimited storage', () => {
  const result = (date: string, score: number) => ({ date, score, finds: 1, roundScores: [score], tierCounts: [0, 0, 0, 1, 0], rarestId: null });
  it('archive results are saved once and never touch the streak', async () => {
    const { recordArchive, getSafariStats, getSafariResult } = await import('../../src/game/storage');
    const kv = memoryStore();
    expect(recordArchive(result('2026-11-10', 400), kv)).toBe(true);
    expect(recordArchive(result('2026-11-10', 999), kv)).toBe(false);
    expect(getSafariResult('2026-11-10', kv)?.score).toBe(400);
    expect(getSafariStats(kv)).toMatchObject({ played: 0, streak: 0 });
  });
  it('tracks unlimited plays and the unlock', async () => {
    const { getUnlimited, saveUnlimited } = await import('../../src/game/storage');
    const kv = memoryStore();
    expect(getUnlimited(kv)).toEqual({ played: 0, unlocked: false, best: 0 });
    saveUnlimited({ played: 3, unlocked: true, best: 420 }, kv);
    expect(getUnlimited(kv)).toEqual({ played: 3, unlocked: true, best: 420 });
  });
  it('lists archive days from yesterday back to the start', async () => {
    const { archiveDates } = await import('../../src/ui/screens/archive');
    const dates = archiveDates('2026-11-04');
    expect(dates).toEqual(['2026-11-03', '2026-11-02', '2026-11-01']);
  });
});
