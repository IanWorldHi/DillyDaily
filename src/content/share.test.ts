import { describe, expect, it } from 'vitest';
import { createRepeatFilter, looksLikeShare, readHookMessage, readPercentile } from './share';

describe('looksLikeShare', () => {
  it('accepts text naming a known game, in any case', () => {
    expect(looksLikeShare('Wordle 1,971 4/6')).toBe(true);
    expect(looksLikeShare('I solved the Mini Crossword in 0:31')).toBe(true);
    expect(looksLikeShare('#GLOBLE #1 🌎')).toBe(true);
  });

  it('rejects everything else', () => {
    for (const v of ['hello', '', null, 42, 'wordle'.padEnd(5001, 'x')])
      expect(looksLikeShare(v)).toBe(false);
  });
});

describe('readPercentile', () => {
  const page = () => "Nice! Better than 72% of today's players";
  it('reads it on Krillion only', () => {
    expect(readPercentile('krillion.io', page)).toBe(72);
    expect(readPercentile('www.krillion.io', page)).toBe(72);
    expect(readPercentile('www.nytimes.com', page)).toBeNull();
    expect(readPercentile('notkrillion.io', page)).toBeNull();
  });

  it('does not read the page elsewhere, and ignores out-of-range values', () => {
    expect(
      readPercentile('www.nytimes.com', () => {
        throw new Error('should not read');
      }),
    ).toBeNull();
    expect(readPercentile('krillion.io', () => 'better than 150%')).toBeNull();
    expect(readPercentile('krillion.io', () => 'no rank')).toBeNull();
  });
});

describe('createRepeatFilter', () => {
  it('drops the same text within the window only', () => {
    const isRepeat = createRepeatFilter(2000);
    expect(isRepeat('a', 0)).toBe(false);
    expect(isRepeat('a', 1999)).toBe(true);
    expect(isRepeat('b', 2000)).toBe(false);
    expect(isRepeat('a', 2001)).toBe(false);
    expect(isRepeat('a', 4002)).toBe(false);
  });
});

describe('readHookMessage', () => {
  const msg = { source: 'dilly-hook', type: 'share', text: 'Wordle 1 971 2/6', percentile: 40 };
  it('accepts a well-formed message and drops extra fields', () => {
    expect(readHookMessage({ ...msg, url: 'https://evil.example' })).toEqual({
      text: msg.text,
      percentile: 40,
    });
  });

  it('rejects malformed messages and sanitises the percentile', () => {
    for (const bad of [
      null,
      'x',
      { ...msg, source: 'other' },
      { ...msg, type: 'x' },
      { ...msg, text: '' },
      { ...msg, text: 'x'.repeat(5001) },
      { ...msg, text: 5 },
    ]) {
      expect(readHookMessage(bad)).toBeNull();
    }
    expect(readHookMessage({ ...msg, percentile: 101 })?.percentile).toBeNull();
    expect(readHookMessage({ ...msg, percentile: NaN })?.percentile).toBeNull();
  });
});
