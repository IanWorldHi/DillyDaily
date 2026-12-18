import { beforeEach, describe, expect, it } from 'vitest';
import { installFakeChrome } from '../test/fakeChrome';
import { makeResult } from '../data/schema';
import { addResult, getResults } from '../data/repo';
import { createQueue } from './queue';

const result = (puzzleId: string) =>
  makeResult(
    { gameId: 'wordle', puzzleId, dayKey: '2026-12-17', score: 4, failed: false, display: '4/6' },
    { playerId: 'p1', source: 'auto' },
  );

beforeEach(() => {
  installFakeChrome();
});

describe('createQueue', () => {
  it('runs tasks one at a time, in order', async () => {
    const queue = createQueue();
    const log: string[] = [];
    const task = (name: string) => async () => {
      log.push(`${name} start`);
      await new Promise((r) => setTimeout(r, 5));
      log.push(`${name} end`);
      return name;
    };
    expect(await Promise.all([queue(task('a')), queue(task('b'))])).toEqual(['a', 'b']);
    expect(log).toEqual(['a start', 'a end', 'b start', 'b end']);
  });

  it('keeps going after a task fails, and rejects only that caller', async () => {
    const queue = createQueue();
    const failed = queue(() => Promise.reject(new Error('boom')));
    const next = queue(async () => 'ok');
    await expect(failed).rejects.toThrow('boom');
    expect(await next).toBe('ok');
  });

  it('two concurrent addResult calls both persist when queued', async () => {
    const queue = createQueue();
    await Promise.all([queue(() => addResult(result('1'))), queue(() => addResult(result('2')))]);
    expect((await getResults()).map((r) => r.puzzleId).sort()).toEqual(['1', '2']);
  });

  it('(why it exists) unqueued, one of two concurrent writes is lost', async () => {
    await Promise.all([addResult(result('1')), addResult(result('2'))]);
    expect(await getResults()).toHaveLength(1);
  });
});
