import { describe, expect, it } from 'vitest';
import { hostOfOrigin, hostsNeeded, matchPatternsFor, originsFor } from './hosts';

describe('hosts', () => {
  it('builds deduped origins for a game', () => {
    expect(originsFor({ hosts: ['krillion.io', 'www.krillion.io', 'krillion.io'] })).toEqual([
      'https://krillion.io/*',
      'https://www.krillion.io/*',
    ]);
    expect(originsFor({ hosts: [] })).toEqual([]);
  });

  it('narrows NYT to game paths', () => {
    expect(matchPatternsFor('www.nytimes.com')).toEqual([
      'https://www.nytimes.com/games/*',
      'https://www.nytimes.com/crosswords/*',
    ]);
    expect(matchPatternsFor('krillion.io')).toEqual(['https://krillion.io/*']);
  });

  it('parses only exact https host origins', () => {
    expect(hostOfOrigin('https://krillion.io/*')).toBe('krillion.io');
    expect(hostOfOrigin('http://krillion.io/*')).toBeNull();
    expect(hostOfOrigin('https://*/*')).toBeNull();
    expect(hostOfOrigin('<all_urls>')).toBeNull();
  });

  it('collects hosts still needed', () => {
    expect(hostsNeeded([{ hosts: ['a.com'] }, { hosts: ['a.com', 'b.com'] }])).toEqual(
      new Set(['a.com', 'b.com']),
    );
  });
});
