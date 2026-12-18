// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '../shared/messages';
import { LIMITS } from '../shared/messages';
import { send } from '../ui/api';
import { fakeReplies, renderWithToasts, seed } from '../ui/test/helpers';
import { OptionsApp } from './OptionsApp';

vi.mock('../ui/api', () => ({ send: vi.fn() }));
const sendMock = vi.mocked(send);
const sent = () => sendMock.mock.calls.map(([cmd]) => cmd as Command);

const request = vi.fn(async () => true);
const contains = vi.fn(async () => false);
const noopEvent = { addListener: vi.fn(), removeListener: vi.fn() };

beforeEach(() => {
  sendMock.mockReset();
  sendMock.mockImplementation(fakeReplies() as never);
  request.mockClear();
  contains.mockClear();
  vi.stubGlobal('chrome', {
    permissions: { request, contains, onAdded: noopEvent, onRemoved: noopEvent },
    runtime: { getManifest: () => ({ version: '9.9.9' }) },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

describe('onboarding', () => {
  it('asks for every selected site once, then adds each game and finishes', async () => {
    await seed({ settings: { onboarded: false, dailies: ['wordle', 'connections', 'krillion'] } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await screen.findByRole('heading', { name: 'Pick your dailies' });
    await user.click(screen.getByLabelText('Connections')); // deselect
    await user.click(screen.getByLabelText('TimeGuessr')); // select
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(sent()).toContainEqual({ type: 'COMPLETE_ONBOARDING' }));
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith({
      origins: [
        'https://www.nytimes.com/*',
        'https://krillion.io/*',
        'https://www.krillion.io/*',
        'https://timeguessr.com/*',
        'https://www.timeguessr.com/*',
      ],
    });
    expect(sent()).toEqual([
      { type: 'REMOVE_DAILY', gameId: 'connections' },
      { type: 'ADD_DAILY', gameId: 'wordle' },
      { type: 'ADD_DAILY', gameId: 'krillion' },
      { type: 'ADD_DAILY', gameId: 'timeguessr' },
      { type: 'COMPLETE_ONBOARDING' },
    ]);
  });

  it('still adds the games when site access is declined', async () => {
    request.mockResolvedValueOnce(false);
    await seed({ settings: { onboarded: false, dailies: ['krillion'] } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(sent()).toContainEqual({ type: 'COMPLETE_ONBOARDING' }));
    expect(sent()).toContainEqual({ type: 'ADD_DAILY', gameId: 'krillion' });
    expect(await screen.findByText(/Auto-capture is off/)).toBeInTheDocument();
  });
});

describe('manage', () => {
  it('shows auto-capture status and enables it on request', async () => {
    await seed({ settings: { dailies: ['krillion'] } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    expect(await screen.findByText('Auto-capture: off')).toBeInTheDocument();
    expect(contains).toHaveBeenCalledWith({
      origins: ['https://krillion.io/*', 'https://www.krillion.io/*'],
    });
    await user.click(screen.getByRole('button', { name: 'Enable' }));
    expect(request).toHaveBeenCalledWith({
      origins: ['https://krillion.io/*', 'https://www.krillion.io/*'],
    });
  });

  it('reorders, removes and adds games', async () => {
    await seed({ settings: { dailies: ['wordle', 'krillion'] } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('button', { name: 'Move Krillion up' }));
    expect(screen.getByRole('button', { name: 'Move Wordle up' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove Wordle' }));
    await user.click(screen.getByRole('button', { name: 'Add Bandle' }));
    await waitFor(() => expect(sent()).toHaveLength(3));
    expect(sent()).toEqual([
      { type: 'MOVE_DAILY', gameId: 'krillion', dir: -1 },
      { type: 'REMOVE_DAILY', gameId: 'wordle' },
      { type: 'ADD_DAILY', gameId: 'bandle' },
    ]);
    expect(request).toHaveBeenLastCalledWith({
      origins: ['https://bandle.app/*', 'https://www.bandle.app/*'],
    });
  });
});

describe('custom game form', () => {
  it('rejects a javascript: link and an empty name, then submits a valid game', async () => {
    await seed();
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('button', { name: 'Add game' }));
    expect(screen.getByText('Give the game a name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'Darts');
    await user.type(screen.getByLabelText('Link (optional)'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Add game' }));
    expect(screen.getByText(/starting with https:\/\//)).toBeInTheDocument();
    expect(screen.getByLabelText('Link (optional)')).toHaveAttribute('aria-invalid', 'true');
    expect(sendMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Link (optional)'));
    await user.type(screen.getByLabelText('Link (optional)'), 'https://darts.example');
    await user.click(screen.getByLabelText('Score: higher is better'));
    await user.click(screen.getByRole('button', { name: 'Add game' }));
    expect(sent()).toEqual([
      { type: 'ADD_CUSTOM_GAME', name: 'Darts', url: 'https://darts.example', better: 'higher' },
    ]);
  });
});

describe('settings', () => {
  it('switches theme: sets data-theme and sends SET_THEME', async () => {
    await seed({ settings: { theme: 'pocket-light' } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('radio', { name: 'Midnight table' }));
    expect(document.documentElement.dataset.theme).toBe('midnight');
    expect(sent()).toEqual([{ type: 'SET_THEME', theme: 'midnight' }]);
  });

  it('reverts the theme if saving fails', async () => {
    sendMock.mockResolvedValue({ ok: false, error: { code: 'internal', message: 'x' } } as never);
    await seed({ settings: { theme: 'pocket-light' } });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('radio', { name: 'Ink & paper' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('pocket-light'));
  });

  it('rejects an import that is not JSON', async () => {
    await seed();
    renderWithToasts(<OptionsApp />);
    const input = await screen.findByLabelText('Import a DillyDaily export file');
    const file = new File(['{not json'], 'export.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/isn't valid JSON/)).toBeInTheDocument();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('rejects an oversized import without reading it', async () => {
    await seed();
    renderWithToasts(<OptionsApp />);
    const input = await screen.findByLabelText('Import a DillyDaily export file');
    const file = new File(['{}'], 'big.json', { type: 'application/json' });
    Object.defineProperty(file, 'size', { value: LIMITS.importBytes + 1 });
    const text = vi.spyOn(file, 'text');
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/too large/)).toBeInTheDocument();
    expect(text).not.toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('imports a valid file and reports the count', async () => {
    sendMock.mockResolvedValue({ ok: true, data: { results: 12 } } as never);
    await seed();
    renderWithToasts(<OptionsApp />);
    const input = await screen.findByLabelText('Import a DillyDaily export file');
    const body = { app: 'dillydaily', exportVersion: 1, results: [] };
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(body)], 'e.json')] } });
    expect(await screen.findByText('Imported 12 new results.')).toBeInTheDocument();
    expect(sent()).toEqual([{ type: 'IMPORT_DATA', file: body }]);
  });

  it('only deletes everything after DELETE is typed', async () => {
    await seed();
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    const opener = await screen.findByRole('button', { name: 'Delete all data' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Delete all data?' });
    const confirm = screen.getByRole('button', { name: 'Delete everything' });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'delete');
    expect(confirm).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(sendMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Type DELETE to confirm'));
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(confirm);
    expect(sent()).toEqual([{ type: 'DELETE_ALL_DATA' }]);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });

  it('closes the delete dialog with Escape', async () => {
    await seed();
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('button', { name: 'Delete all data' }));
    expect(screen.getByLabelText('Type DELETE to confirm')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the version and privacy summary', async () => {
    await seed();
    renderWithToasts(<OptionsApp />);
    expect(await screen.findByText('DillyDaily version 9.9.9')).toBeInTheDocument();
    expect(screen.getByText('Your data never leaves your browser.')).toBeInTheDocument();
  });
});
