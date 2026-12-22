// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, localDayKey } from '../../lib/dates';
import { send } from '../api';
import { PopupApp } from '../../popup/PopupApp';
import { fakeReplies, makeResult, renderWithToasts, seed } from '../test/helpers';

vi.mock('../api', () => ({ send: vi.fn() }));
vi.mock('../../arcade/Arcade', () => ({
  default: ({ high, onRunEnd }: { high: number; onRunEnd: (n: number) => void }) => (
    <button type="button" onClick={() => onRunEnd(1234)}>
      fake arcade, high {high}
    </button>
  ),
}));
const sendMock = vi.mocked(send);

beforeEach(() => {
  sendMock.mockReset();
  sendMock.mockImplementation(fakeReplies() as never);
});
afterEach(cleanup);

const today = localDayKey();

describe('Stats and Vs', () => {
  beforeEach(async () => {
    await seed({
      settings: { dailies: ['wordle', 'krillion'] },
      results: [
        makeResult({ gameId: 'wordle', dayKey: today, score: 3, display: '3/6', source: 'auto' }),
        makeResult({
          gameId: 'wordle',
          dayKey: addDays(today, -1),
          score: 4,
          display: '4/6',
          source: 'paste',
        }),
        makeResult({
          gameId: 'wordle',
          dayKey: addDays(today, -2),
          score: null,
          failed: true,
          display: 'X/6',
          source: 'manual',
        }),
      ],
    });
  });

  it('summarises a game with a labelled distribution and recent results', async () => {
    const user = userEvent.setup();
    renderWithToasts(<PopupApp />);
    await user.click(await screen.findByRole('tab', { name: 'Stats' }));
    const chooser = screen.getByRole('radiogroup', { name: 'Game' });
    expect(within(chooser).getByRole('radio', { name: 'Wordle' })).toBeChecked();
    const dist = screen.getByRole('list', { name: 'Wordle: number of games for each result' });
    const rows = within(dist).getAllByRole('listitem');
    expect(rows).toHaveLength(7); // 1..6 + X
    expect(rows[2]).toHaveTextContent('31 game');
    expect(rows[6]).toHaveTextContent('X (failed)1 game');
    const recent = screen.getByRole('region', { name: 'Recent Wordle results' });
    const items = within(recent).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('3/6Captured automatically');
    expect(items[2]).toHaveTextContent('Failed (X/6)Marked by hand');
  });

  it('switches games from the icon chooser with the keyboard', async () => {
    const user = userEvent.setup();
    renderWithToasts(<PopupApp />);
    await user.click(await screen.findByRole('tab', { name: 'Stats' }));
    const chooser = screen.getByRole('radiogroup', { name: 'Game' });
    expect(
      within(chooser)
        .getAllByRole('radio')
        .map((r) => r.getAttribute('value')),
    ).toEqual(['wordle', 'krillion']);
    await user.click(within(chooser).getByRole('radio', { name: 'Wordle' }));
    await user.keyboard('{ArrowRight}');
    expect(within(chooser).getByRole('radio', { name: 'Krillion' })).toBeChecked();
    expect(screen.getByRole('heading', { level: 2, name: 'Krillion' })).toBeInTheDocument();
  });

  it('compares with the published average and links the source safely', async () => {
    const user = userEvent.setup();
    renderWithToasts(<PopupApp />);
    await user.click(await screen.findByRole('tab', { name: 'Vs' }));
    const wordle = await screen.findByRole('region', { name: 'Wordle' });
    expect(await within(wordle).findByText('3.97')).toBeInTheDocument();
    const link = within(wordle).getByRole('link', { name: 'Source' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const krillion = screen.getByRole('region', { name: 'Krillion' });
    expect(await within(krillion).findByText(/No published global average/)).toBeInTheDocument();
  });

  it('records arcade runs and celebrates a new best', async () => {
    sendMock.mockResolvedValue({
      ok: true,
      data: { arcade: { high: 1234, plays: 1 }, isNew: true },
    } as never);
    const user = userEvent.setup();
    renderWithToasts(<PopupApp />);
    await user.click(await screen.findByRole('tab', { name: 'Arcade' }));
    await user.click(await screen.findByRole('button', { name: /fake arcade/ }));
    expect(sendMock).toHaveBeenCalledWith({ type: 'RECORD_ARCADE_RUN', score: 1234 });
    expect(await screen.findByText('New best! 1234')).toBeInTheDocument();
  });
});
