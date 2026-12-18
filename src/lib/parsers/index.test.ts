import { describe, it, expect } from 'vitest';
import { parseShare, PARSERS } from './index';
import { CATALOG } from '../catalog';

const SAMPLES = {
  wordle: 'Wordle 1,971 4/6*\n\n⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩',
  worldle: '#Worldle #100 1/6 (100%)\nhttps://worldle.teuteuf.fr',
  connections: 'Connections\nPuzzle #1249\n🟨🟨🟨🟨\n🟩🟪🟩🟩\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪',
  strands: 'Strands #8\n“To put it mildly”\n🔵🔵🔵💡\n🔵🔵🔵🔵\n🟡',
  mini: 'I solved the 4/29/2026 New York Times Mini Crossword in 0:31! https://www.nytimes.com/crosswords/game/mini',
  krillion: 'Krillion #103 🦐\n365\n\n🏮🦑🫧🐟🦑🦑🦑',
  timeguessr: 'TimeGuessr #1245 — 28,325/50,000',
  geoguessr: 'GeoGuessr Daily · 11/11/2026 · 18,234 🥈',
  framed: 'Framed #1234\n🎥 🟥 🟥 🟩 ⬛ ⬛ ⬛',
  costcodle: 'Costcodle Classic #1149 3/6',
  bandle: 'Bandle #1210 5/6\n🟥🟥🟥🟥🟩⬜\n#Bandle',
  globle: '🌎 Dec 17, 2026 🌍\n🔥 3 | Avg. Guesses: 5.2\n🟩 = 4\n#globle',
  tradle: '#Tradle #1747 3/6\nhttps://oec.world/en/games/tradle',
};

describe('parseShare', () => {
  it('has a parser for every catalog game', () => {
    expect(PARSERS.map((p) => p.gameId).sort()).toEqual(CATALOG.map((g) => g.id).sort());
  });

  it.each(Object.entries(SAMPLES))('routes a %s share to its own parser only', (gameId, text) => {
    expect(parseShare(text)?.gameId).toBe(gameId);
    const matching = PARSERS.filter((p) => p.parse(text)).map((p) => p.gameId);
    expect(matching).toEqual([gameId]);
  });

  it('keeps Wordle and Worldle apart', () => {
    expect(parseShare('Wordle 1,971 4/6')?.gameId).toBe('wordle');
    expect(parseShare('#Worldle #1755 (11.11.2026) 4/6 (100%)')?.gameId).toBe('worldle');
  });

  it('returns null for unrelated text, empty input and excluded modes', () => {
    expect(parseShare('hello world 4/6')).toBeNull();
    expect(parseShare('')).toBeNull();
    // @ts-expect-error -- untyped callers may pass anything at runtime
    expect(parseShare(undefined)).toBeNull();
    expect(parseShare('Krillion ∞ #5 🦐\n300')).toBeNull();
    expect(parseShare('TimeGuessr 28,325/50,000')).toBeNull();
    expect(parseShare('I solved the Bonus Mystery Mini in 42 seconds!')).toBeNull();
    expect(parseShare('Costcodle Checkout #50 2/6')).toBeNull();
  });
});
