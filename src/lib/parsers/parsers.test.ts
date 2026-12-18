import { describe, it, expect } from 'vitest';
import * as wordle from './wordle';
import * as connections from './connections';
import * as strands from './strands';
import * as mini from './mini';
import * as krillion from './krillion';
import * as timeguessr from './timeguessr';
import * as geoguessr from './geoguessr';
import * as worldle from './worldle';
import * as framed from './framed';
import * as costcodle from './costcodle';
import * as bandle from './bandle';
import * as globle from './globle';
import * as tradle from './tradle';

const NNBSP = ' ';

describe('wordle', () => {
  const verbatim = `Wordle 1,971 4/6*

⬛🟨⬛⬛⬛
⬛🟩🟨⬛⬛
🟩🟩⬛🟩⬛
🟩🟩🟩🟩🟩`;

  it('parses the researched share (hard mode)', () => {
    expect(wordle.parse(verbatim)).toEqual({
      gameId: 'wordle',
      puzzleId: '1971',
      dayKey: '2026-11-11',
      score: 4,
      failed: false,
      display: '4/6',
      hard: true,
    });
  });

  it('parses a fail', () => {
    const r = wordle.parse('Wordle 1.971 X/6\n\n⬜⬜🟨⬜⬜');
    expect(r).toMatchObject({ puzzleId: '1971', score: null, failed: true, display: 'X/6' });
    expect(r!.hard).toBeUndefined();
  });

  it('tolerates narrow no-break separators, CRLF, light squares and surrounding text', () => {
    const text = `  my score!\r\nWordle 1${NNBSP}971 3/6\r\n\r\n⬜🟨⬜⬜⬜\r\n🟩🟩🟩🟩🟩\r\nsee you tomorrow  `;
    expect(wordle.parse(text)).toMatchObject({ puzzleId: '1971', score: 3, display: '3/6' });
    expect(wordle.parse('Wordle 1 971 2/6')).toMatchObject({ puzzleId: '1971', score: 2 });
    expect(wordle.parse('Wordle 0 1/6')).toMatchObject({ dayKey: '2021-06-19' });
  });

  it('returns null for non-shares', () => {
    expect(wordle.parse('Wordle 1,971')).toBeNull();
    expect(wordle.parse('Wordle 1,971 7/6')).toBeNull();
    expect(wordle.parse('#Worldle #100 1/6 (100%)')).toBeNull();
    expect(wordle.parse('')).toBeNull();
  });
});

describe('worldle', () => {
  it('parses the old one-line share', () => {
    expect(worldle.parse('#Worldle #100 1/6 (100%)\nhttps://worldle.teuteuf.fr')).toEqual({
      gameId: 'worldle',
      puzzleId: '100',
      dayKey: '2022-05-01',
      score: 1,
      failed: false,
      display: '1/6',
    });
  });

  it('uses the date in the newer format', () => {
    const r = worldle.parse(
      '#Worldle #1755 (11.11.2026) 3/6 (100%)\n🟩🟩🟩🟨⬜\nhttps://worldle.teuteuf.fr',
    );
    expect(r).toMatchObject({ puzzleId: '1755', dayKey: '2026-11-11', score: 3 });
  });

  it('epoch and in-text date agree', () => {
    expect(worldle.parse('#Worldle #1755 3/6 (100%)')?.dayKey).toBe('2026-11-11');
  });

  it('treats X and the 😛 lifesaver as a fail', () => {
    for (const mark of ['X', '😛']) {
      expect(worldle.parse(`#Worldle #1755 (11.11.2026) ${mark}/6 (94%)`)).toMatchObject({
        score: null,
        failed: true,
        display: 'X/6',
      });
    }
  });

  it('tolerates CRLF and surrounding text', () => {
    expect(worldle.parse('Got it!\r\n#Worldle #1,755 2/6 (100%)\r\n')).toMatchObject({
      puzzleId: '1755',
      score: 2,
    });
  });

  it('returns null for non-shares', () => {
    expect(worldle.parse('Wordle 1,971 4/6')).toBeNull();
    expect(worldle.parse('Worldle 100 1/6')).toBeNull();
  });
});

describe('connections', () => {
  const verbatim = `Connections
Puzzle #1249
🟨🟨🟨🟨
🟩🟪🟩🟩
🟩🟩🟩🟩
🟦🟦🟦🟦
🟪🟪🟪🟪`;

  it('parses the researched share (one mixed row = one mistake)', () => {
    expect(connections.parse(verbatim)).toEqual({
      gameId: 'connections',
      puzzleId: '1249',
      dayKey: '2026-11-11',
      score: 1,
      failed: false,
      display: '1 mistake',
    });
  });

  it('counts a perfect game as 0 mistakes', () => {
    const text = 'Connections\nPuzzle #1\n🟨🟨🟨🟨\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪';
    expect(connections.parse(text)).toMatchObject({
      dayKey: '2023-06-12',
      score: 0,
      display: '0 mistakes',
    });
  });

  it('fails at 4 mistakes', () => {
    const text = 'Connections\nPuzzle #1249\n🟨🟩🟨🟨\n🟨🟨🟩🟪\n🟩🟩🟩🟩\n🟦🟪🟦🟦\n🟪🟦🟪🟪';
    expect(connections.parse(text)).toMatchObject({ score: null, failed: true, display: 'X (4)' });
  });

  it('tolerates CRLF, spaced squares and surrounding text', () => {
    const text =
      'look\r\nConnections \r\nPuzzle #1,249\r\n🟨 🟨 🟨 🟨\r\n🟩🟪🟩🟩\r\n🟪🟩🟩🟩\r\n🟩🟩🟩🟩\r\n🟦🟦🟦🟦\r\n🟪🟪🟪🟪\r\nbye';
    expect(connections.parse(text)).toMatchObject({
      puzzleId: '1249',
      score: 2,
      display: '2 mistakes',
    });
  });

  it('returns null without rows or for other games', () => {
    expect(connections.parse('Connections\nPuzzle #1249')).toBeNull();
    expect(connections.parse('Connections: Sports Edition\nPuzzle #123\n🟨🟨🟨🟨')).toBeNull();
  });
});

describe('strands', () => {
  const verbatim = `Strands #8
“To put it mildly”
🔵🔵🔵💡
🔵🔵🔵🔵
🟡`;

  it('parses the researched share', () => {
    expect(strands.parse(verbatim)).toEqual({
      gameId: 'strands',
      puzzleId: '8',
      dayKey: '2024-03-11',
      score: 1,
      failed: false,
      display: '1 hint',
    });
  });

  it('counts no hints and several hints', () => {
    expect(strands.parse('Strands #1\n"Theme"\n🔵🔵🟡🔵\n🔵🔵')).toMatchObject({
      dayKey: '2024-03-04',
      score: 0,
      display: 'no hints',
    });
    const text = 'nice\r\nStrands #1,001\r\n“x”\r\n💡🔵💡🔵\r\n🟡🔵🔵🔵\r\n';
    expect(strands.parse(text)).toMatchObject({ puzzleId: '1001', score: 2, display: '2 hints' });
  });

  it('returns null without a board', () => {
    expect(strands.parse('Strands #8')).toBeNull();
    expect(strands.parse('Strands of hair 🔵')).toBeNull();
  });
});

describe('mini', () => {
  it('parses the researched sentence', () => {
    const text =
      'I solved the 4/29/2026 New York Times Mini Crossword in 0:31! https://www.nytimes.com/crosswords/game/mini';
    expect(mini.parse(text)).toEqual({
      gameId: 'mini',
      puzzleId: '2026-04-29',
      dayKey: '2026-04-29',
      score: 31,
      failed: false,
      display: '0:31',
    });
  });

  it('parses the badge link form', () => {
    const text = 'https://www.nytimes.com/badges/games/mini.html?d=2026-12-17&t=95&c=abc123';
    expect(mini.parse(text)).toMatchObject({ dayKey: '2026-12-17', score: 95, display: '1:35' });
  });

  it('tolerates CRLF and surrounding text', () => {
    const text = 'ha\r\nI solved the 12/7/2026 New York Times Mini Crossword in 1:05!\r\n';
    expect(mini.parse(text)).toMatchObject({ dayKey: '2026-12-07', score: 65, display: '1:05' });
  });

  it('returns null for the Mystery Mini, bad dates and other text', () => {
    expect(mini.parse('I solved the Bonus Mystery Mini in 42 seconds!')).toBeNull();
    expect(mini.parse('I solved the 2/30/2026 New York Times Mini Crossword in 0:31!')).toBeNull();
    expect(mini.parse('The mini fridge is 4/29/2026 in 0:31')).toBeNull();
  });
});

describe('krillion', () => {
  it('parses the researched multi-line share', () => {
    expect(krillion.parse('Krillion #103 🦐\n365\n\n🏮🦑🫧🐟🦑🦑🦑')).toEqual({
      gameId: 'krillion',
      puzzleId: '103',
      dayKey: '2026-10-26',
      score: 365,
      failed: false,
      display: '365',
    });
  });

  it('parses the one-line share', () => {
    expect(
      krillion.parse('Krillion #119 🦐 365  🏮🦑🫧🐟🦑🦑🦑  https://krillion.io'),
    ).toMatchObject({
      puzzleId: '119',
      dayKey: '2026-11-11',
      score: 365,
    });
  });

  it('tolerates CRLF and a missing shrimp', () => {
    expect(krillion.parse('Krillion #1\r\n640\r\n')).toMatchObject({
      dayKey: '2026-07-16',
      score: 640,
    });
  });

  it('returns null for archive, unlimited and impossible scores', () => {
    expect(krillion.parse('Krillion ⟲ #12 🦐\n400')).toBeNull();
    expect(krillion.parse('Krillion ∞ #12 🦐\n400')).toBeNull();
    expect(krillion.parse('Krillion #119 🦐 900')).toBeNull();
    expect(krillion.parse('Krillion is fun')).toBeNull();
  });
});

describe('timeguessr', () => {
  it('parses the researched share', () => {
    expect(timeguessr.parse('TimeGuessr #1245 — 28,325/50,000\n🌎🟩🟨⬛ 📅🟩🟩🟨')).toEqual({
      gameId: 'timeguessr',
      puzzleId: '1245',
      dayKey: '2026-10-27',
      score: 28325,
      failed: false,
      display: '28,325',
    });
  });

  it('tolerates hyphens, other locale separators and surrounding text', () => {
    expect(timeguessr.parse('yo\r\nTimeGuessr #1296 - 41.002/50.000')).toMatchObject({
      dayKey: '2026-12-17',
      score: 41002,
      display: '41,002',
    });
    expect(timeguessr.parse(`TimeGuessr #1,296 – 9${NNBSP}870/50${NNBSP}000`)).toMatchObject({
      puzzleId: '1296',
      score: 9870,
      display: '9,870',
    });
  });

  it('returns null for un-numbered modes', () => {
    expect(timeguessr.parse('TimeGuessr 28,325/50,000')).toBeNull();
    expect(timeguessr.parse('TimeGuessr #1245 — 60,000/50,000')).toBeNull();
  });
});

describe('geoguessr', () => {
  it('parses the researched share', () => {
    const text =
      "GeoGuessr Daily · 11/11/2026 · 18,234 🥈\n🟩🟩🟨🟥🟩\nNow it's your turn! 👇\nwww.geoguessr.com/dc/abc";
    expect(geoguessr.parse(text)).toEqual({
      gameId: 'geoguessr',
      puzzleId: '2026-11-11',
      dayKey: '2026-11-11',
      score: 18234,
      failed: false,
      display: '18,234',
    });
  });

  it('parses a perfect score', () => {
    expect(geoguessr.parse('GeoGuessr Daily · 11/11/2026 · 🌟 25,000 🌟')).toMatchObject({
      score: 25000,
    });
  });

  it('reads locale dates only when unambiguous, else assumes US M/D/Y', () => {
    const at = (date: string) => geoguessr.parse(`GeoGuessr Daily · ${date} · 12 000`)?.dayKey;
    expect(at('17/11/2026')).toBe('2026-11-17');
    expect(at('11/17/2026')).toBe('2026-11-17');
    expect(at('12/11/2026')).toBe('2026-12-11');
    expect(at('11.12.2026')).toBe('2026-12-11');
    expect(at('2026-11-11')).toBe('2026-11-11');
  });

  it('returns null for impossible dates or scores', () => {
    expect(geoguessr.parse('GeoGuessr Daily · 13/13/2026 · 18,234')).toBeNull();
    expect(geoguessr.parse('GeoGuessr Daily · 11/11/2026 · 30,000')).toBeNull();
    expect(geoguessr.parse('GeoGuessr Daily is great')).toBeNull();
  });
});

describe('framed', () => {
  it('parses the position of the green square', () => {
    expect(framed.parse('Framed #1234\n🎥 🟥 🟥 🟩 ⬛ ⬛ ⬛\n\nhttps://framed.wtf')).toEqual({
      gameId: 'framed',
      puzzleId: '1234',
      dayKey: null,
      score: 3,
      failed: false,
      display: '3/6',
    });
  });

  it('parses a fail', () => {
    expect(framed.parse('Framed #1234\n🎥 🟥 🟥 🟥 🟥 🟥 🟥')).toMatchObject({
      score: null,
      failed: true,
      display: 'X/6',
    });
  });

  it('tolerates light squares, CRLF and surrounding text', () => {
    expect(framed.parse('wow\r\nFramed #1,234\r\n🎥 🟩 ⬜ ⬜ ⬜ ⬜ ⬜\r\n')).toMatchObject({
      puzzleId: '1234',
      score: 1,
    });
  });

  it('returns null for other modes or no board', () => {
    expect(framed.parse('Framed - One Frame Challenge #12\n🎥 🟩')).toBeNull();
    expect(framed.parse('Framed #1234')).toBeNull();
  });
});

describe('costcodle', () => {
  it('parses the researched share', () => {
    expect(costcodle.parse('Costcodle Classic #1149 3/6\n⬆️⬇️✅')).toEqual({
      gameId: 'costcodle',
      puzzleId: '1149',
      dayKey: '2026-11-11',
      score: 3,
      failed: false,
      display: '3/6',
    });
  });

  it('parses the older format and a fail', () => {
    expect(costcodle.parse('Costcodle #1 X/6')).toMatchObject({
      dayKey: '2023-09-20',
      failed: true,
      display: 'X/6',
    });
  });

  it('tolerates CRLF and surrounding text', () => {
    expect(costcodle.parse('ok\r\nCostcodle Classic #1,149 2/6\r\n')).toMatchObject({
      puzzleId: '1149',
      score: 2,
    });
  });

  it('returns null for Checkout', () => {
    expect(costcodle.parse('Costcodle Checkout #50 2/6')).toBeNull();
  });
});

describe('bandle', () => {
  const verbatim = 'Bandle #1210 5/6\n🟥🟥🟥🟥🟩⬜\nFound: 25%\nCurrent Streak: 3\n#Bandle';

  it('parses the researched share', () => {
    expect(bandle.parse(verbatim)).toEqual({
      gameId: 'bandle',
      puzzleId: '1210',
      dayKey: null,
      score: 5,
      failed: false,
      display: '5/6',
    });
  });

  it('parses a fail and CRLF', () => {
    expect(bandle.parse('Bandle #1210 x/6\r\n🟥🟥🟥🟥🟥🟥')).toMatchObject({
      failed: true,
      score: null,
      display: 'X/6',
    });
  });

  it('returns null without a puzzle number', () => {
    expect(bandle.parse('Bandle 1210 5/6')).toBeNull();
  });
});

describe('globle', () => {
  const verbatim = '🌎 Dec 17, 2026 🌍\n🔥 3 | Avg. Guesses: 5.2\n🟩🟧🟥 = 4\n\n#globle';

  it('parses the researched share, ignoring the average line', () => {
    expect(globle.parse(verbatim)).toEqual({
      gameId: 'globle',
      puzzleId: '2026-12-17',
      dayKey: '2026-12-17',
      score: 4,
      failed: false,
      display: '4 guesses',
    });
  });

  it('accepts the live site\'s "Today\'s guesses" and CRLF', () => {
    const text =
      '🌎 December 1, 2026 🌍\r\n🔥 1 | Avg. Guesses: 1\r\nToday’s guesses: 1\r\nhttps://globle-game.com\r\n#globle';
    expect(globle.parse(text)).toMatchObject({
      dayKey: '2026-12-01',
      score: 1,
      display: '1 guess',
    });
  });

  it('returns null without a date, a score or the game name', () => {
    expect(globle.parse('🔥 3 | Avg. Guesses: 5.2\n🟩 = 4\n#globle')).toBeNull();
    expect(globle.parse('🌎 Dec 17, 2026 🌍\n🔥 3 | Avg. Guesses: 5.2\n#globle')).toBeNull();
    expect(globle.parse('🌎 Dec 17, 2026 🌍\n🟩 = 4')).toBeNull();
  });
});

describe('tradle', () => {
  const verbatim = '#Tradle #1747 3/6\n🟩🟩🟩🟨⬜\n🟩🟩🟩🟩🟩\nhttps://oec.world/en/games/tradle';

  it('parses a share (2022-03-06 is day #0)', () => {
    expect(tradle.parse(verbatim)).toEqual({
      gameId: 'tradle',
      puzzleId: '1747',
      dayKey: '2026-12-17',
      score: 3,
      failed: false,
      display: '3/6',
    });
  });

  it('flags hard modes and parses fails', () => {
    expect(tradle.parse('#Tradle #1747 2/6 🙈')).toMatchObject({ hard: true, score: 2 });
    expect(tradle.parse('#Tradle #1747 X/6🌀')).toMatchObject({
      hard: true,
      failed: true,
      display: 'X/6',
    });
    expect(tradle.parse('#Tradle #AprilFoolsDay #1,487 4/6')).toMatchObject({
      puzzleId: '1487',
      score: 4,
    });
  });

  it('tolerates CRLF and surrounding text', () => {
    expect(tradle.parse('hey\r\n#Tradle #1747 1/6\r\n')).toMatchObject({ score: 1 });
  });

  it('returns null for non-shares', () => {
    expect(tradle.parse('#Tradle 1747 3/6')).toBeNull();
  });
});
