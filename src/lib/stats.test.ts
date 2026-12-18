import { describe, it, expect } from 'vitest';
import { summarize, compare, formatScore } from './stats';
import { getCatalogGame } from './catalog';
import type { Game, Result } from '../shared/types';

const wordle = getCatalogGame('wordle')!;
const krillion = getCatalogGame('krillion')!;
const mini = getCatalogGame('mini')!;
const connections = getCatalogGame('connections')!;
const strands = getCatalogGame('strands')!;
const globle = getCatalogGame('globle')!;
const custom: Game = {
  id: 'custom-1',
  name: 'My Game',
  short: 'MYGA',
  url: '',
  hosts: [],
  color: '#8a8f98',
  scoring: { kind: 'check', better: 'higher', max: null, failValue: null },
  globalAvg: null,
  custom: true,
};

let seq = 0;
function result(gameId: string, dayKey: string, score: number | null, failed = false): Result {
  seq += 1;
  return {
    id: `r${seq}`,
    playerId: 'p1',
    gameId,
    puzzleId: dayKey,
    dayKey,
    score,
    failed,
    display: '',
    raw: null,
    source: 'auto',
    percentile: null,
    createdAt: seq,
    v: 1,
  };
}

describe('summarize', () => {
  it('handles no results', () => {
    expect(summarize([], wordle)).toEqual({
      played: 0,
      wins: 0,
      winRate: null,
      best: null,
      bestDisplay: null,
      average: null,
      distribution: [
        { label: '1', count: 0 },
        { label: '2', count: 0 },
        { label: '3', count: 0 },
        { label: '4', count: 0 },
        { label: '5', count: 0 },
        { label: '6', count: 0 },
        { label: 'X', count: 0 },
      ],
      recent: [],
    });
    expect(summarize([], krillion).distribution).toEqual([]);
  });

  it('lower-is-better guesses: fails never best, counted as failValue in the average', () => {
    const results = [
      result('wordle', '2026-12-14', 4),
      result('wordle', '2026-12-15', 3),
      result('wordle', '2026-12-16', null, true),
      result('krillion', '2026-12-16', 300),
    ];
    const s = summarize(results, wordle);
    expect(s).toMatchObject({ played: 3, wins: 2, best: 3, bestDisplay: '3/6' });
    expect(s.winRate).toBeCloseTo(2 / 3);
    expect(s.average).toBeCloseTo((4 + 3 + 7) / 3);
    expect(s.distribution.find((d) => d.label === '3')?.count).toBe(1);
    expect(s.distribution.find((d) => d.label === 'X')?.count).toBe(1);
  });

  it('only fails: no best', () => {
    const s = summarize([result('wordle', '2026-12-16', null, true)], wordle);
    expect(s).toMatchObject({ best: null, bestDisplay: null, average: 7, winRate: 0 });
  });

  it('higher-is-better points with fixed buckets over 0..max', () => {
    const results = [100, 365, 650, 700].map((s, i) => result('krillion', `2026-12-1${i}`, s));
    const s = summarize(results, krillion);
    expect(s).toMatchObject({
      best: 700,
      bestDisplay: '700',
      average: (100 + 365 + 650 + 700) / 4,
    });
    expect(s.distribution).toEqual([
      { label: '0–140', count: 1 },
      { label: '140–280', count: 0 },
      { label: '280–420', count: 1 },
      { label: '420–560', count: 0 },
      { label: '560–700', count: 2 },
    ]);
  });

  it('time: lower is better, buckets over the observed range', () => {
    const results = [31, 45, 90, 131].map((s, i) => result('mini', `2026-12-1${i}`, s));
    const s = summarize(results, mini);
    expect(s).toMatchObject({ best: 31, bestDisplay: '0:31' });
    expect(s.distribution.map((d) => d.label)).toEqual([
      '0:31–0:51',
      '0:51–1:11',
      '1:11–1:31',
      '1:31–1:51',
      '1:51–2:11',
    ]);
    expect(s.distribution.map((d) => d.count)).toEqual([2, 0, 1, 0, 1]);
  });

  it('narrow ranges get one bar per value', () => {
    const results = [0, 2, 0].map((s, i) => result('strands', `2026-12-1${i}`, s));
    expect(summarize(results, strands).distribution).toEqual([
      { label: 'no hints', count: 2 },
      { label: '1 hint', count: 0 },
      { label: '2 hints', count: 1 },
    ]);
    expect(summarize([result('globle', '2026-12-10', 6)], globle).distribution).toEqual([
      { label: '6 guesses', count: 1 },
    ]);
  });

  it('connections distribution runs 0..3 mistakes plus X', () => {
    const results = [
      result('connections', '2026-12-10', 0),
      result('connections', '2026-12-11', null, true),
    ];
    const s = summarize(results, connections);
    expect(s.distribution.map((d) => d.label)).toEqual(['0', '1', '2', '3', 'X']);
    expect(s.average).toBe(2);
    expect(s.bestDisplay).toBe('0 mistakes');
  });

  it('check games are just played', () => {
    const results = [
      result('custom-1', '2026-12-10', null),
      result('custom-1', '2026-12-11', null),
    ];
    expect(summarize(results, custom)).toMatchObject({
      played: 2,
      wins: 2,
      winRate: 1,
      best: null,
      average: null,
      distribution: [],
    });
  });

  it('recent is the last 7, newest first', () => {
    const results = Array.from({ length: 9 }, (_, i) => result('wordle', `2026-12-0${i + 1}`, 3));
    results.reverse();
    const recent = summarize(results, wordle).recent;
    expect(recent).toHaveLength(7);
    expect(recent[0]?.dayKey).toBe('2026-12-09');
    expect(recent[6]?.dayKey).toBe('2026-12-03');
  });
});

describe('compare', () => {
  it('lower is better', () => {
    expect(compare(3.5, 3.97, 'lower')).toEqual({ delta: -0.47, verdict: 'better' });
    expect(compare(4.5, 3.97, 'lower')).toEqual({ delta: 0.53, verdict: 'worse' });
  });

  it('higher is better', () => {
    expect(compare(500, 400, 'higher')).toEqual({ delta: 100, verdict: 'better' });
    expect(compare(300, 400, 'higher')).toEqual({ delta: -100, verdict: 'worse' });
  });

  it('even within rounding, and when a value is missing', () => {
    expect(compare(3.971, 3.97, 'lower')).toEqual({ delta: 0, verdict: 'even' });
    expect(compare(null, 3.97, 'lower')).toEqual({ delta: null, verdict: 'even' });
  });
});

describe('formatScore', () => {
  it('matches parser display strings', () => {
    expect(formatScore(wordle, 4)).toBe('4/6');
    expect(formatScore(krillion, 28325)).toBe('28,325');
    expect(formatScore(mini, 31)).toBe('0:31');
    expect(formatScore(connections, 1)).toBe('1 mistake');
    expect(formatScore(strands, 0)).toBe('no hints');
    expect(formatScore(globle, 4)).toBe('4 guesses');
    expect(formatScore(custom, null)).toBe('done');
  });

  it('formats averages and missing values', () => {
    expect(formatScore(wordle, 3.974)).toBe('3.97/6');
    expect(formatScore(krillion, 412.6)).toBe('413');
    expect(formatScore(wordle, null)).toBe('—');
  });
});
