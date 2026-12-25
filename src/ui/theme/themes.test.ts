import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../../shared/types';
import { contrastRatio } from './contrast';

const css = readFileSync(fileURLToPath(new URL('./themes.css', import.meta.url)), 'utf8');

function tokens(theme: string): Record<string, string> {
  const block = new RegExp(`\\[data-theme='${theme}'\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  if (!block) throw new Error(`No block for ${theme}`);
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--dd-([a-z0-9-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

// [foreground, background]
const TEXT_PAIRS: [string, string][] = [
  ['title', 'table'],
  ['ink', 'card'],
  ['muted', 'card'],
  ['ink', 'played'],
  ['muted', 'played'],
  ['ink', 'stat'],
  ['muted', 'stat'],
  ['on-chip1', 'chip1'],
  ['on-chip2', 'chip2'],
  ['on-accent', 'accent'],
  ['on-ribbon', 'ribbon'],
  ['on-button', 'button'],
  ['on-button', 'button-active'],
];

// Focus rings are non-text UI: 3:1 against the surface they sit on.
const FOCUS_PAIRS: [string, string][] = [
  ['focus', 'table'],
  ['focus-card', 'card'],
];

const REQUIRED = [
  'table',
  'card',
  'ink',
  'title',
  'muted',
  'chip1',
  'on-chip1',
  'chip2',
  'on-chip2',
  'accent',
  'on-accent',
  'back',
  'back-line',
  'played',
  'ribbon',
  'button',
  'button-active',
  'on-button',
  'stat',
  'grain',
  'vignette',
  'on-ribbon',
  'focus',
];

describe('theme tokens', () => {
  it.each(THEMES)('%s defines every contract token', (theme) => {
    const t = tokens(theme);
    for (const name of REQUIRED) expect(t[name], name).toBeDefined();
  });

  it.each(THEMES)('%s text pairs reach 4.5:1', (theme) => {
    const t = tokens(theme);
    for (const [fg, bg] of TEXT_PAIRS) {
      const ratio = contrastRatio(t[fg]!, t[bg]!);
      expect(ratio, `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(THEMES)('%s focus rings reach 3:1', (theme) => {
    const t = tokens(theme);
    for (const [fg, bg] of FOCUS_PAIRS) {
      expect(contrastRatio(t[fg]!, t[bg]!), `${theme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('computes known WCAG ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});
