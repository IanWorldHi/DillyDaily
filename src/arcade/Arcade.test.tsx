// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Arcade from './Arcade';
import { DEFAULT_PALETTE, readPalette } from './render';

function fakeContext(): CanvasRenderingContext2D {
  const props: Record<string | symbol, unknown> = { measureText: () => ({ width: 10 }) };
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
  return { stage: screen.getByRole('application', { name: 'Dilly Run game' }), onRunEnd, unmount };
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
    expect(screen.getByText(/jump/i).id).toBe(stage.getAttribute('aria-describedby'));
  });

  it('handles keys on the focused stage and prevents page scrolling', () => {
    const { stage } = setup();
    expect(fireEvent.keyDown(stage, { key: ' ' })).toBe(false);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
    expect(fireEvent.keyDown(stage, { key: 'x' })).toBe(true);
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
    advance(6000);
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
    advance(6000);
    start(stage);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
    advance(6000);
    expect(onRunEnd).toHaveBeenCalledTimes(2);
  });

  it('reports a run in progress when unmounted, once', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(500);
    unmount();
    expect(onRunEnd).toHaveBeenCalledTimes(1);
    expect(onRunEnd.mock.calls[0]![0]).toBeGreaterThan(0);
  });

  it('reports on pagehide and not again on unmount', () => {
    const { stage, onRunEnd, unmount } = setup();
    start(stage);
    advance(500);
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
    advance(300);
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

  it('starts with a tap', () => {
    const { stage } = setup();
    fireEvent.pointerDown(stage, { button: 0 });
    fireEvent.pointerUp(stage);
    expect(screen.getByRole('status').textContent).toMatch(/running/i);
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
