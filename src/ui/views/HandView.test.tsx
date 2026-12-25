// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '../../shared/messages';
import { send } from '../api';
import { PopupApp } from '../../popup/PopupApp';
import { fakeReplies, makeResult, renderWithToasts, seed } from '../test/helpers';

vi.mock('../api', () => ({ send: vi.fn() }));
const sendMock = vi.mocked(send);
const sent = () => sendMock.mock.calls.map(([cmd]) => cmd as Command);

beforeEach(() => {
  sendMock.mockReset();
  sendMock.mockImplementation(fakeReplies() as never);
});
afterEach(cleanup);

async function renderHand() {
  renderWithToasts(<PopupApp />);
  return screen.findByRole('tablist', { name: "Today's hand" });
}

describe('Hand view', () => {
  it('shows played games face-up and the rest face-down', async () => {
    await seed({
      settings: { dailies: ['wordle', 'krillion', 'geoguessr'] },
      results: [makeResult({ gameId: 'wordle', puzzleId: '1642', display: '3/6', score: 3 })],
    });
    const hand = await renderHand();
    const cards = within(hand).getAllByRole('tab');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveAccessibleName('Wordle: played, 3/6');
    expect(within(cards[0]!).getByText('#1,642')).toBeInTheDocument();
    expect(cards[1]).toHaveAccessibleName('Krillion: not played yet');
    expect(cards[1]!.querySelector('.dd-card--back')).not.toBeNull();
    // Face-down cards still show which game they are: an icon in the corner and the medallion.
    expect(cards[1]!.querySelectorAll('.dd-card--back .dd-gicon svg')).toHaveLength(2);
    expect(screen.getByRole('group', { name: /cleared today/ })).toHaveAccessibleName(
      'Streak 0 days, 1 of 3 cleared today',
    );
  });

  it('selects the first unplayed card and moves with the arrow keys', async () => {
    await seed({
      settings: { dailies: ['wordle', 'krillion', 'geoguessr'] },
      results: [makeResult({ gameId: 'wordle' })],
    });
    const user = userEvent.setup();
    const hand = await renderHand();
    const [wordle, krillion, geo] = within(hand).getAllByRole('tab');
    expect(krillion).toHaveAttribute('aria-selected', 'true');
    expect(krillion).toHaveAttribute('tabindex', '0');
    expect(wordle).toHaveAttribute('tabindex', '-1');

    krillion!.focus();
    await user.keyboard('{ArrowRight}');
    expect(geo).toHaveAttribute('aria-selected', 'true');
    expect(geo).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: /GeoGuessr/ })).toBeInTheDocument();

    await user.keyboard('{ArrowRight}'); // wraps
    expect(wordle).toHaveFocus();
    await user.keyboard('{End}');
    expect(geo).toHaveFocus();
    await user.click(krillion!);
    expect(krillion).toHaveAttribute('aria-selected', 'true');
  });

  it('selects the hovered card and keeps it after the mouse leaves', async () => {
    await seed({ settings: { dailies: ['wordle', 'krillion', 'geoguessr'] } });
    const user = userEvent.setup();
    const hand = await renderHand();
    const [, , geo] = within(hand).getAllByRole('tab');

    await user.hover(geo!);
    expect(geo).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: /GeoGuessr/ })).toBeInTheDocument();
    await user.unhover(geo!);
    expect(geo).toHaveAttribute('aria-selected', 'true');
    expect(geo).not.toHaveClass('dd-hand__slot--locked');
  });

  it('locks the clicked card while the mouse hovers others', async () => {
    await seed({ settings: { dailies: ['wordle', 'krillion', 'geoguessr'] } });
    const user = userEvent.setup();
    const hand = await renderHand();
    const [wordle, krillion, geo] = within(hand).getAllByRole('tab');

    await user.click(krillion!);
    expect(krillion).toHaveClass('dd-hand__slot--locked');
    await user.hover(geo!);
    await user.hover(wordle!);
    expect(krillion).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: /Krillion/ })).toBeInTheDocument();

    await user.click(geo!);
    expect(geo).toHaveAttribute('aria-selected', 'true');
    expect(geo).toHaveClass('dd-hand__slot--locked');
    expect(krillion).not.toHaveClass('dd-hand__slot--locked');
  });

  it('unlocks the locked card when it is clicked again', async () => {
    await seed({ settings: { dailies: ['wordle', 'krillion', 'geoguessr'] } });
    const user = userEvent.setup();
    const hand = await renderHand();
    const [wordle, krillion, geo] = within(hand).getAllByRole('tab');

    await user.click(krillion!);
    await user.click(krillion!);
    expect(krillion).not.toHaveClass('dd-hand__slot--locked');
    // Still shown until the mouse picks another card.
    expect(krillion).toHaveAttribute('aria-selected', 'true');
    await user.hover(wordle!);
    expect(wordle).toHaveAttribute('aria-selected', 'true');

    // With a card locked, the arrow keys carry the lock along.
    await user.click(krillion!);
    krillion!.focus();
    await user.keyboard('{ArrowRight}');
    expect(geo).toHaveAttribute('aria-selected', 'true');
    expect(geo).toHaveClass('dd-hand__slot--locked');
  });

  it('opens the game in a new tab on double-click', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await seed({
      settings: {
        dailies: ['krillion', 'custom-nolink'],
        customGames: [
          {
            id: 'custom-nolink',
            name: 'No Link',
            short: 'NL',
            url: '',
            hosts: [],
            color: '#2b8ad9',
            scoring: { kind: 'check', better: 'higher', max: null, failValue: null },
            globalAvg: null,
            custom: true,
          },
        ],
      },
    });
    const user = userEvent.setup();
    const hand = await renderHand();
    const [krillion, noLink] = within(hand).getAllByRole('tab');

    // A double-click opens the game and leaves its card locked.
    expect(krillion).toHaveAttribute('aria-selected', 'true');
    await user.dblClick(krillion!);
    expect(krillion).toHaveAttribute('aria-selected', 'true');
    expect(krillion).toHaveClass('dd-hand__slot--locked');
    expect(open).toHaveBeenCalledWith('https://krillion.io', '_blank', 'noopener,noreferrer');

    open.mockClear();
    await user.dblClick(noLink!);
    expect(noLink).toHaveAttribute('aria-selected', 'true');
    expect(open).not.toHaveBeenCalled();
  });

  it('marks a game done, then undoes it', async () => {
    await seed({ settings: { dailies: ['krillion'] } });
    const user = userEvent.setup();
    await renderHand();
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(sent()).toContainEqual({ type: 'MARK_DONE', gameId: 'krillion' });
    // The toast offers an undo.
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(sent()).toContainEqual({ type: 'UNDO_TODAY', gameId: 'krillion' });
  });

  it('offers Undo today on a played card', async () => {
    await seed({ settings: { dailies: ['wordle'] }, results: [makeResult({ gameId: 'wordle' })] });
    const user = userEvent.setup();
    await renderHand();
    await user.click(screen.getByRole('button', { name: 'Undo today' }));
    expect(sent()).toEqual([{ type: 'UNDO_TODAY', gameId: 'wordle' }]);
    expect(await screen.findByText("Removed today's Wordle result.")).toBeInTheDocument();
  });

  it('asks custom points games for a score', async () => {
    const game = {
      id: 'custom-darts-abc123',
      name: 'Darts',
      short: 'DART',
      url: '',
      hosts: [],
      color: '#888888',
      scoring: { kind: 'points' as const, better: 'higher' as const, max: null, failValue: null },
      globalAvg: null,
      custom: true as const,
    };
    await seed({ settings: { dailies: [game.id], customGames: [game] } });
    const user = userEvent.setup();
    await renderHand();
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(screen.getByText('Enter your score as a number.')).toBeInTheDocument();
    expect(sendMock).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Your Darts score'), '180');
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(sent()).toContainEqual({ type: 'MARK_DONE', gameId: game.id, score: 180 });
    // No Play link without an http(s) URL.
    expect(screen.queryByRole('link', { name: /Play/ })).toBeNull();
  });

  it('links Play to the game in a new tab, safely', async () => {
    await seed({ settings: { dailies: ['wordle'] } });
    await renderHand();
    const play = screen.getByRole('link', { name: /Play/ });
    expect(play).toHaveAttribute('href', 'https://www.nytimes.com/games/wordle/index.html');
    expect(play).toHaveAttribute('target', '_blank');
    expect(play).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('saves a pasted share and reports errors by code', async () => {
    await seed({ settings: { dailies: ['wordle'] } });
    const user = userEvent.setup();
    await renderHand();
    await user.click(screen.getByText('Paste a result'));
    const box = screen.getByLabelText('Share text');

    sendMock.mockResolvedValueOnce({
      ok: true,
      data: {
        name: 'Wordle',
        duplicate: false,
        result: makeResult({ gameId: 'wordle', display: '4/6' }),
      },
    } as never);
    await user.type(box, 'Wordle 1,642 4/6');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(sent()).toContainEqual({ type: 'PASTE_SHARE', text: 'Wordle 1,642 4/6' });
    const saved = await screen.findByText('Saved Wordle: 4/6');
    expect(saved.querySelector('.dd-gicon')).toHaveAttribute('aria-hidden', 'true');
    expect(box).toHaveValue('');

    sendMock.mockResolvedValueOnce({
      ok: false,
      error: { code: 'unrecognized', message: 'x' },
    } as never);
    await user.type(box, 'hello');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/doesn't look like a share/)).toBeInTheDocument();
  });

  it('shows the welcome card before onboarding and a CTA with no dailies', async () => {
    await seed({ settings: { onboarded: false } });
    renderWithToasts(<PopupApp />);
    expect(await screen.findByRole('button', { name: 'Set up' })).toBeInTheDocument();
    cleanup();
    await seed({ settings: { dailies: [] } });
    renderWithToasts(<PopupApp />);
    expect(await screen.findByRole('button', { name: 'Add dailies' })).toBeInTheDocument();
  });

  it('renders every hand size from 1 to 15 cards', async () => {
    const ids = [
      'wordle',
      'connections',
      'strands',
      'mini',
      'krillion',
      'timeguessr',
      'geoguessr',
      'worldle',
      'framed',
      'costcodle',
      'bandle',
      'globle',
      'tradle',
    ];
    await seed({ settings: { dailies: ids } });
    const hand = await renderHand();
    expect(within(hand).getAllByRole('tab')).toHaveLength(13);
  });
});
