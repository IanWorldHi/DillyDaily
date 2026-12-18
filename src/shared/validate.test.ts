import { describe, expect, it } from 'vitest';
import { LIMITS } from './messages';
import type { Result, Settings } from './types';
import {
  isHttpUrl,
  isShareCaptured,
  parseCommand,
  toArcade,
  toCustomGame,
  toExportFile,
  toResult,
  toSettings,
} from './validate';

const defaults: Settings = {
  dailies: ['wordle'],
  customGames: [],
  theme: 'pocket-light',
  onboarded: false,
};

const result: Result = {
  id: 'r1',
  playerId: 'p1',
  gameId: 'wordle',
  puzzleId: '1971',
  dayKey: '2026-12-18',
  score: 3,
  failed: false,
  display: '3/6',
  raw: 'Wordle 1,971 3/6',
  source: 'auto',
  percentile: null,
  createdAt: 1,
  v: 1,
};

describe('isHttpUrl', () => {
  it('accepts http(s)', () => {
    expect(isHttpUrl('https://krillion.io')).toBe(true);
    expect(isHttpUrl('http://example.com/x?y=1')).toBe(true);
  });
  it.each([
    'javascript:alert(1)',
    'data:text/html,hi',
    'file:///c:/x',
    'chrome://settings',
    'not a url',
    '',
    42,
  ])('rejects %s', (v) => expect(isHttpUrl(v)).toBe(false));
  it('rejects overlong URLs', () => {
    expect(isHttpUrl(`https://a.com/${'x'.repeat(LIMITS.url)}`)).toBe(false);
  });
});

describe('isShareCaptured', () => {
  it('accepts a well-formed share', () => {
    expect(
      isShareCaptured({ type: 'SHARE_CAPTURED', text: 'Wordle 1 3/6', percentile: null }),
    ).toBe(true);
    expect(isShareCaptured({ type: 'SHARE_CAPTURED', text: 'x', percentile: 72 })).toBe(true);
  });
  it('rejects oversized, empty or mistyped payloads', () => {
    expect(
      isShareCaptured({
        type: 'SHARE_CAPTURED',
        text: 'x'.repeat(LIMITS.shareText + 1),
        percentile: null,
      }),
    ).toBe(false);
    expect(isShareCaptured({ type: 'SHARE_CAPTURED', text: '', percentile: null })).toBe(false);
    expect(isShareCaptured({ type: 'SHARE_CAPTURED', text: 5, percentile: null })).toBe(false);
    expect(isShareCaptured({ type: 'SHARE_CAPTURED', text: 'x', percentile: 101 })).toBe(false);
    expect(isShareCaptured({ type: 'SHARE_CAPTURED', text: 'x' })).toBe(false);
    expect(isShareCaptured(null)).toBe(false);
  });
  it('is not satisfied by a command', () => {
    expect(isShareCaptured({ type: 'DELETE_ALL_DATA' })).toBe(false);
  });
});

describe('parseCommand', () => {
  it('rejects unknown types and non-objects', () => {
    expect(parseCommand({ type: 'SHARE_CAPTURED', text: 'x', percentile: null })).toBeNull();
    expect(parseCommand({ type: 'RUN_SCRIPT', code: '1' })).toBeNull();
    expect(parseCommand('DELETE_ALL_DATA')).toBeNull();
    expect(parseCommand([])).toBeNull();
  });
  it('strips unknown fields', () => {
    expect(parseCommand({ type: 'DELETE_ALL_DATA', extra: true })).toEqual({
      type: 'DELETE_ALL_DATA',
    });
    expect(parseCommand({ type: 'ADD_DAILY', gameId: 'wordle', admin: true })).toEqual({
      type: 'ADD_DAILY',
      gameId: 'wordle',
    });
  });
  it('validates game ids', () => {
    expect(parseCommand({ type: 'ADD_DAILY', gameId: '../etc' })).toBeNull();
    expect(parseCommand({ type: 'ADD_DAILY', gameId: 'Wordle' })).toBeNull();
    expect(parseCommand({ type: 'REMOVE_DAILY', gameId: 'custom-my-game-a1b2c3' })).not.toBeNull();
  });
  it('validates MARK_DONE scores', () => {
    expect(parseCommand({ type: 'MARK_DONE', gameId: 'wordle' })).toEqual({
      type: 'MARK_DONE',
      gameId: 'wordle',
    });
    expect(parseCommand({ type: 'MARK_DONE', gameId: 'wordle', score: 12 })).toEqual({
      type: 'MARK_DONE',
      gameId: 'wordle',
      score: 12,
    });
    expect(parseCommand({ type: 'MARK_DONE', gameId: 'wordle', score: Number.NaN })).toBeNull();
    expect(parseCommand({ type: 'MARK_DONE', gameId: 'wordle', score: '12' })).toBeNull();
  });
  it('validates MOVE_DAILY direction', () => {
    expect(parseCommand({ type: 'MOVE_DAILY', gameId: 'wordle', dir: 1 })).not.toBeNull();
    expect(parseCommand({ type: 'MOVE_DAILY', gameId: 'wordle', dir: 5 })).toBeNull();
  });
  it('validates ADD_CUSTOM_GAME', () => {
    expect(
      parseCommand({ type: 'ADD_CUSTOM_GAME', name: '  Quordle  ', url: 'https://q.com' }),
    ).toEqual({
      type: 'ADD_CUSTOM_GAME',
      name: 'Quordle',
      url: 'https://q.com',
    });
    expect(
      parseCommand({ type: 'ADD_CUSTOM_GAME', name: 'X', url: 'javascript:alert(1)' }),
    ).toBeNull();
    expect(parseCommand({ type: 'ADD_CUSTOM_GAME', name: '   ' })).toBeNull();
    expect(
      parseCommand({ type: 'ADD_CUSTOM_GAME', name: 'x'.repeat(LIMITS.gameName + 1) }),
    ).toBeNull();
    expect(parseCommand({ type: 'ADD_CUSTOM_GAME', name: 'X', better: 'sideways' })).toBeNull();
  });
  it('validates SET_THEME and RECORD_ARCADE_RUN', () => {
    expect(parseCommand({ type: 'SET_THEME', theme: 'midnight' })).not.toBeNull();
    expect(parseCommand({ type: 'SET_THEME', theme: 'hacker' })).toBeNull();
    expect(parseCommand({ type: 'RECORD_ARCADE_RUN', score: 1240 })).not.toBeNull();
    expect(parseCommand({ type: 'RECORD_ARCADE_RUN', score: -1 })).toBeNull();
    expect(parseCommand({ type: 'RECORD_ARCADE_RUN', score: 1.5 })).toBeNull();
    expect(parseCommand({ type: 'RECORD_ARCADE_RUN', score: LIMITS.arcadeScore + 1 })).toBeNull();
  });
  it('rejects PASTE_SHARE text that is empty or too long', () => {
    expect(parseCommand({ type: 'PASTE_SHARE', text: '' })).toBeNull();
    expect(
      parseCommand({ type: 'PASTE_SHARE', text: 'x'.repeat(LIMITS.shareText + 1) }),
    ).toBeNull();
  });
});

describe('toCustomGame', () => {
  const game = {
    id: 'custom-quordle-a1b2c3',
    name: 'Quordle',
    short: 'QUOR',
    url: 'https://q.com',
    hosts: ['evil.com'],
    color: '#8a8f98',
    scoring: { kind: 'check', better: 'higher', max: null, failValue: null },
    globalAvg: { value: 1, label: 'x', source: 'https://x' },
    custom: true,
  };
  it('never lets a custom game claim hosts or a global average', () => {
    const clean = toCustomGame(game);
    expect(clean?.hosts).toEqual([]);
    expect(clean?.globalAvg).toBeNull();
  });
  it('rejects catalog-looking ids and unsafe URLs', () => {
    expect(toCustomGame({ ...game, id: 'wordle' })).toBeNull();
    expect(toCustomGame({ ...game, url: 'javascript:alert(1)' })).toBeNull();
  });
});

describe('toSettings', () => {
  it('falls back to defaults for garbage', () => {
    expect(toSettings(null, defaults)).toEqual(defaults);
    expect(toSettings('x', defaults)).toEqual(defaults);
  });
  it('fills missing fields and dedupes dailies', () => {
    expect(toSettings({ dailies: ['wordle', 'wordle', 'BAD ID', 'krillion'] }, defaults)).toEqual({
      ...defaults,
      dailies: ['wordle', 'krillion'],
    });
  });
  it('drops an unknown theme', () => {
    expect(toSettings({ ...defaults, theme: 'hacker' }, defaults).theme).toBe('pocket-light');
  });
});

describe('toResult', () => {
  it('accepts a valid result and drops extra keys', () => {
    expect(toResult({ ...result, extra: '<script>' })).toEqual(result);
  });
  it.each([
    ['id', ''],
    ['dayKey', '18/12/2026'],
    ['source', 'server'],
    ['percentile', 140],
    ['score', 'three'],
    ['raw', 'x'.repeat(LIMITS.shareText + 1)],
  ])('rejects a bad %s', (key, value) => {
    expect(toResult({ ...result, [key]: value })).toBeNull();
  });
});

describe('toArcade', () => {
  it('cleans bad numbers', () => {
    expect(toArcade({ high: -5, plays: 'x' })).toEqual({ high: 0, plays: 0 });
    expect(toArcade(undefined)).toEqual({ high: 0, plays: 0 });
    expect(toArcade({ high: 12.7, plays: 3 })).toEqual({ high: 12, plays: 3 });
  });
});

describe('toExportFile', () => {
  const file = {
    app: 'dillydaily',
    exportVersion: 1,
    exportedAt: 5,
    settings: defaults,
    results: [result],
    arcade: { high: 9, plays: 2 },
  };
  it('round-trips a valid export', () => {
    expect(toExportFile(file, defaults)).toEqual({ file, dropped: 0 });
  });
  it('drops and counts bad results', () => {
    const out = toExportFile({ ...file, results: [result, { id: 'x' }, 7] }, defaults);
    expect(out?.file.results).toEqual([result]);
    expect(out?.dropped).toBe(2);
  });
  it('rejects files that are not DillyDaily exports', () => {
    expect(toExportFile({ ...file, app: 'other' }, defaults)).toBeNull();
    expect(toExportFile({ ...file, exportVersion: 2 }, defaults)).toBeNull();
    expect(toExportFile({ ...file, results: 'nope' }, defaults)).toBeNull();
    expect(toExportFile(null, defaults)).toBeNull();
  });
});
