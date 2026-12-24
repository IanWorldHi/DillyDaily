// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Arcade from './Arcade';
import {
  BULLET_HIT_SCALE,
  HITBOX_R,
  createGame,
  fireBullet,
  startRun,
  type GameState,
} from './engine';
import { NO_PERKS } from './perks';
import {
  DEFAULT_PALETTE,
  contrast,
  deriveColors,
  hueOf,
  readPalette,
  render as renderGame,
} from './render';

function fakeContext(arcs?: number[][]): CanvasRenderingContext2D {
  const props: Record<string | symbol, unknown> = { measureText: () => ({ width: 10 }) };
  if (arcs) props.arc = (x: number, y: number, r: number) => arcs.push([x, y, r]);
  return new Proxy(props, {
    get: (target, key) => (key in target ? target[key] : () => undefined),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    fakeContext()) as unknown as HTMLCanvasElement['getContext']);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(high = 0): {
  stage: HTMLElement;
  onRunEnd: ReturnType<typeof vi.fn>;
  unmount: () => void;
} {
  const onRunEnd = vi.fn();
  const { unmount } = render(<Arcade high={high} onRunEnd={onRunEnd} />);
  return {
    stage: screen.getByRole('application', { name: 'Shuffle Storm game' }),
    onRunEnd,
    unmount,
  };
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function start(stage: HTMLElement): void {
  fireEvent.keyDown(stage, { key: ' ' });
  fireEvent.keyUp(stage, { key: ' ' });
}

describe('Arcade', () => {
  it('renders a focused, labelled game with visible instructions', () => {
    const { stage } = setup();
    expect(document.activeElement).toBe(stage);
    expect(stage.getAttribute('tabindex')).toBe('0');
    const help = screen.getByText(/Focus: hold Shift/);
    const perks = screen.getByText(/Clear a daily to earn a perk/);
    expect(stage.getAttribute('aria-describedby')).toBe(`${help.id} ${perks.id}`);
    expect(help.textContent).toMatch(/Wild Card: X/);
  });

  it('handles keys on the focused stage and prevents page scrolling', () => {
    const { stage } = setup();
    expect(fireEvent.keyDown(stage, { key: ' ' })).toBe(false);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
    expect(fireEvent.keyDown(stage, { key: 'ArrowLeft' })).toBe(false);
    expect(fireEvent.keyDown(stage, { key: 'Shift' })).toBe(false);
    expect(fireEvent.keyDown(stage, { key: 'q' })).toBe(true);
  });

  it('moves the ship for a key tap shorter than a frame', () => {
    const arcs: number[][] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
      fakeContext(arcs)) as unknown as HTMLCanvasElement['getContext']);
    const { stage } = setup();
    // The ship's core is the only circle drawn at exactly the hitbox radius.
    const shipX = (): number => arcs.filter((a) => a[2] === HITBOX_R).at(-1)![0]!;
    start(stage);
    advance(50);
    const before = shipX();
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    fireEvent.keyUp(stage, { key: 'ArrowRight' });
    advance(34);
    expect(shipX()).toBeGreaterThan(before);
    expect(shipX() - before).toBeLessThan(2);
  });

  it('ignores keys pressed outside the stage', () => {
    const { onRunEnd } = setup();
    const other = document.createElement('button');
    document.body.append(other);
    other.focus();
    fireEvent.keyDown(other, { key: ' ' });
    fireEvent.keyDown(window, { key: ' ' });
    advance(4000);
    expect(screen.getByRole('status').textContent).toBe('');
    expect(onRunEnd).not.toHaveBeenCalled();
    other.remove();
  });

  it('reports a finished run exactly once', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(30_000);
    expect(onRunEnd).toHaveBeenCalledTimes(1);
    expect(onRunEnd.mock.calls[0]![0]).toBeGreaterThan(0);
    expect(screen.getByRole('status').textContent).toMatch(/game over/i);
    advance(2000);
    unmount();
    expect(onRunEnd).toHaveBeenCalledTimes(1);
  });

  it('can retry after game over and reports the next run separately', () => {
    const { stage, onRunEnd } = setup();
    start(stage);
    advance(30_000);
    start(stage);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
    advance(30_000);
    expect(onRunEnd).toHaveBeenCalledTimes(2);
  });

  it('reports a run in progress when unmounted, once', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(4000);
    unmount();
    expect(onRunEnd).toHaveBeenCalledTimes(1);
    expect(onRunEnd.mock.calls[0]![0]).toBeGreaterThan(0);
  });

  it('reports on pagehide and not again on unmount', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(4000);
    fireEvent(window, new Event('pagehide'));
    expect(onRunEnd).toHaveBeenCalledTimes(1);
    unmount();
    expect(onRunEnd).toHaveBeenCalledTimes(1);
  });

  it('does not report when nothing was played', () => {
    const { onRunEnd, unmount } = setup();
    unmount();
    expect(onRunEnd).not.toHaveBeenCalled();
  });

  it('pauses on window blur and when the stage loses focus, and resumes with P', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(4000);
    fireEvent.blur(window);
    expect(screen.getByRole('status').textContent).toMatch(/paused/i);
    advance(10_000);
    expect(onRunEnd).not.toHaveBeenCalled();
    fireEvent.keyDown(stage, { key: 'p' });
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
    fireEvent.blur(stage);
    expect(screen.getByRole('status').textContent).toMatch(/paused/i);
    unmount();
    expect(onRunEnd).toHaveBeenCalledTimes(1);
  });

  it('pauses when the document is hidden', () => {
    const { stage } = setup();
    start(stage);
    advance(300);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.getByRole('status').textContent).toMatch(/paused/i);
    visibility.mockRestore();
  });

  it('uses Space as the Wild Card during play, not as a restart', () => {
    const { stage, onRunEnd } = setup();
    start(stage);
    advance(1000);
    fireEvent.keyDown(stage, { key: 'p' });
    expect(screen.getByRole('status').textContent).toMatch(/paused/i);
    fireEvent.keyDown(stage, { key: ' ' });
    expect(screen.getByRole('status').textContent).toMatch(/^running\.$/i);
    expect(fireEvent.keyDown(stage, { key: ' ' })).toBe(false);
    expect(screen.getByRole('status').textContent).toMatch(/^running\.$/i);
    expect(onRunEnd).not.toHaveBeenCalled();
  });

  it('suppresses the context menu so right-click can focus', () => {
    const { stage } = setup();
    expect(fireEvent.contextMenu(stage)).toBe(false);
  });

  it('starts with a tap', () => {
    const { stage } = setup();
    fireEvent.pointerDown(stage, { button: 0 });
    fireEvent.pointerUp(stage);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
  });
});

describe('deriveColors', () => {
  it('keeps light-table bullet colours and lifts them on dark tables', () => {
    const light = deriveColors(DEFAULT_PALETTE);
    expect(light.dark).toBe(false);
    expect(light.tints[0]).toBe(DEFAULT_PALETTE.chip2);
    const midnight = deriveColors({ ...DEFAULT_PALETTE, table: '#1f3340', chip1: '#1f6db0' });
    expect(midnight.dark).toBe(true);
    expect(midnight.tints[1]).not.toBe('#1f6db0');
  });

  it('keeps the three bullet tints distinct on ink-paper (red accent = red chip)', () => {
    const ink = deriveColors({
      ...DEFAULT_PALETTE,
      table: '#141414',
      card: '#fafafa',
      chip1: '#fafafa',
      chip2: '#cf2e24',
      accent: '#cf2e24',
      back: '#e63a2e',
    });
    expect(new Set(ink.tints).size).toBe(3);
  });

  // The game-relevant tokens of each theme (src/ui/theme/themes.css).
  const THEMES = {
    'pocket-light': DEFAULT_PALETTE,
    'pocket-dark': {
      ...DEFAULT_PALETTE,
      table: '#15122a',
      card: '#fff7f8',
      chip1: '#33e1ff',
      chip2: '#ff3d9a',
      accent: '#ffd23f',
    },
    'ink-paper': {
      ...DEFAULT_PALETTE,
      table: '#141414',
      card: '#fafafa',
      chip1: '#fafafa',
      chip2: '#cf2e24',
      accent: '#cf2e24',
    },
    midnight: {
      ...DEFAULT_PALETTE,
      table: '#1f3340',
      card: '#f2efe6',
      chip1: '#1f6db0',
      chip2: '#c23628',
      accent: '#f4a62a',
    },
  };

  it.each(Object.entries(THEMES))(
    'gives XP a hue no bullet uses that reads on the table (%s)',
    (_name, pal) => {
      const colors = deriveColors(pal);
      const xp = hueOf(colors.xp);
      expect(xp).not.toBeNull();
      for (const tint of colors.tints) {
        const h = hueOf(tint);
        if (h === null) continue;
        const apart = Math.abs(((xp! - h + 540) % 360) - 180);
        expect(apart).toBeGreaterThanOrEqual(60);
      }
      expect(contrast(colors.xp, pal.table)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('render', () => {
  function arcsOf(state: GameState): number[][] {
    const arcs: number[][] = [];
    renderGame(fakeContext(arcs), state, deriveColors(DEFAULT_PALETTE), {
      high: 0,
      newBestAt: null,
      reducedMotion: true,
      perks: NO_PERKS,
    });
    return arcs;
  }

  it('draws bullet cores and the ship core at their true hit radius', () => {
    const state = startRun(createGame(3));
    state.enemies.n = 0;
    for (const [i, shape] of (['heart', 'chip', 'club'] as const).entries())
      fireBullet(state, 60 + i * 60, 100, Math.PI / 2, 50, shape, 0, 4.5);
    const arcs = arcsOf(state);
    for (let i = 0; i < 3; i++)
      expect(arcs).toContainEqual([60 + i * 60, 100, 4.5 * BULLET_HIT_SCALE]);
    const p = state.player;
    expect(arcs).toContainEqual([p.x, p.y, HITBOX_R]);
  });
});

describe('readPalette', () => {
  it('reads theme variables and falls back to pocket-light', () => {
    document.documentElement.style.setProperty('--dd-ink', '#000000');
    const pal = readPalette(document.documentElement);
    expect(pal.ink).toBe('#000000');
    expect(pal.card).toBe(DEFAULT_PALETTE.card);
    document.documentElement.style.removeProperty('--dd-ink');
  });
});
