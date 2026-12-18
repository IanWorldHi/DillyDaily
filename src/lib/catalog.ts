// Built-in games DillyDaily knows how to parse. See docs/share-formats.md for sources.
// globalAvg is null unless a published figure exists: we never invent comparison data.

import type { Game } from '../shared/types';

export const CATALOG: readonly Game[] = [
  {
    id: 'wordle',
    name: 'Wordle',
    short: 'WRDL',
    url: 'https://www.nytimes.com/games/wordle/index.html',
    hosts: ['www.nytimes.com'],
    color: '#6aaa64',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: {
      value: 3.97,
      label: 'avg guesses',
      source:
        'https://www.techradar.com/computing/websites-apps/last-month-was-officially-wordles-toughest-month-ever-but-it-could-get-harder-still-heres-why',
    },
  },
  {
    id: 'connections',
    name: 'Connections',
    short: 'CONN',
    url: 'https://www.nytimes.com/games/connections',
    hosts: ['www.nytimes.com'],
    color: '#b59f3b',
    scoring: { kind: 'mistakes', better: 'lower', max: 4, failValue: 4 },
    globalAvg: null,
  },
  {
    id: 'strands',
    name: 'Strands',
    short: 'STRD',
    url: 'https://www.nytimes.com/games/strands',
    hosts: ['www.nytimes.com'],
    color: '#4f85e5',
    scoring: { kind: 'hints', better: 'lower', max: null, failValue: null },
    globalAvg: null,
  },
  {
    id: 'mini',
    name: 'The Mini',
    short: 'MINI',
    url: 'https://www.nytimes.com/crosswords/game/mini',
    hosts: ['www.nytimes.com'],
    color: '#4a90d9',
    scoring: { kind: 'time', better: 'lower', max: null, failValue: null },
    globalAvg: null,
  },
  {
    id: 'krillion',
    name: 'Krillion',
    short: 'KRIL',
    url: 'https://krillion.io',
    hosts: ['krillion.io', 'www.krillion.io'],
    color: '#e8746a',
    scoring: { kind: 'points', better: 'higher', max: 700, failValue: null },
    globalAvg: null,
  },
  {
    id: 'timeguessr',
    name: 'TimeGuessr',
    short: 'TIME',
    url: 'https://timeguessr.com/play?mode=daily',
    hosts: ['timeguessr.com', 'www.timeguessr.com'],
    color: '#d9a441',
    scoring: { kind: 'points', better: 'higher', max: 50000, failValue: null },
    globalAvg: null,
  },
  {
    id: 'geoguessr',
    name: 'GeoGuessr Daily',
    short: 'GEO',
    url: 'https://www.geoguessr.com/daily-challenges',
    hosts: ['www.geoguessr.com', 'geoguessr.com'],
    color: '#5b4bdb',
    scoring: { kind: 'points', better: 'higher', max: 25000, failValue: null },
    globalAvg: null,
  },
  {
    id: 'worldle',
    name: 'Worldle',
    short: 'WRLD',
    url: 'https://worldle.teuteuf.fr',
    hosts: ['worldle.teuteuf.fr'],
    color: '#3f9c8f',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: null,
  },
  {
    id: 'framed',
    name: 'Framed',
    short: 'FRMD',
    url: 'https://framed.wtf',
    hosts: ['framed.wtf', 'www.framed.wtf'],
    color: '#c94c4c',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: null,
  },
  {
    id: 'costcodle',
    name: 'Costcodle',
    short: 'COST',
    url: 'https://www.costcodle.com',
    hosts: ['costcodle.com', 'www.costcodle.com'],
    color: '#d3443c',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: null,
  },
  {
    id: 'bandle',
    name: 'Bandle',
    short: 'BNDL',
    url: 'https://bandle.app',
    hosts: ['bandle.app', 'www.bandle.app'],
    color: '#9b59b6',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: null,
  },
  {
    id: 'globle',
    name: 'Globle',
    short: 'GLBL',
    url: 'https://globle-game.com',
    hosts: ['globle-game.com', 'www.globle-game.com'],
    color: '#2e86c1',
    scoring: { kind: 'guesses', better: 'lower', max: null, failValue: null },
    globalAvg: null,
  },
  {
    id: 'tradle',
    name: 'Tradle',
    short: 'TRDL',
    url: 'https://oec.world/en/games/tradle',
    hosts: ['oec.world', 'games.oec.world'],
    color: '#1f8a5b',
    scoring: { kind: 'guesses', better: 'lower', max: 6, failValue: 7 },
    globalAvg: null,
  },
];

export const DEFAULT_DAILY_IDS: readonly string[] = [
  'wordle',
  'connections',
  'mini',
  'krillion',
  'timeguessr',
  'geoguessr',
  'worldle',
];

const byId = new Map(CATALOG.map((game) => [game.id, game]));

export function getCatalogGame(id: string): Game | null {
  return byId.get(id) ?? null;
}
