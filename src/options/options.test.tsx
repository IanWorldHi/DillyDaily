// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '../shared/messages';
import { LIMITS } from '../shared/messages';
import type { Game } from '../shared/types';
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
      {
        type: 'ADD_CUSTOM_GAME',
        name: 'Darts',
        url: 'https://darts.example',
        better: 'higher',
        icon: { glyph: null, color: '#2b8ad9' },
      },
    ]);
  });
});

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const darts: Game = {
  id: 'custom-darts-abc123',
  name: 'Darts',
  short: 'DART',
  url: '',
  hosts: [],
  color: '#8a8f98',
  scoring: { kind: 'check', better: 'higher', max: null, failValue: null },
  globalAvg: null,
  custom: true,
  icon: { glyph: 'star', color: '#e8746a' },
};

/** jsdom has no image decoding or canvas: fake just enough to run encodeIcon. */
function fakeImagePipeline(dataUrls: string[] = [PNG]) {
  const created: string[] = [];
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 200;
      naturalHeight = 100;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(url: string) {
        created.push(url);
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
    imageSmoothingQuality: 'low',
  } as never);
  const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL');
  for (const url of dataUrls) toDataURL.mockReturnValueOnce(url);
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: () => 'blob:fake',
      revokeObjectURL: revoke,
    }),
  );
  return { created, drawImage, toDataURL, revoke };
}

describe('custom game icons', () => {
  it('picks a glyph with the arrow keys and a colour swatch, and sends them', async () => {
    await seed();
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    const form = (await screen.findByRole('heading', { name: 'Add your own game' })).closest(
      'section',
    ) as HTMLElement;
    await user.type(within(form).getByLabelText('Name'), 'Darts');
    expect(within(form).getByRole('radio', { name: 'Initials' })).toBeChecked();
    await user.click(within(form).getByRole('radio', { name: 'Star' }));
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(within(form).getByRole('radio', { name: 'Lightning bolt' })).toBeChecked();
    await user.click(within(form).getByRole('radio', { name: 'Teal' }));
    await user.click(within(form).getByRole('button', { name: 'Add game' }));
    expect(sent()).toEqual([
      { type: 'ADD_CUSTOM_GAME', name: 'Darts', icon: { glyph: 'bolt', color: '#3f9c8f' } },
    ]);
  });

  it('re-encodes an uploaded picture to a cropped 96 px PNG and previews it', async () => {
    const pipe = fakeImagePipeline();
    await seed();
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    const form = (await screen.findByRole('heading', { name: 'Add your own game' })).closest(
      'section',
    ) as HTMLElement;
    await user.type(within(form).getByLabelText('Name'), 'Darts');
    const file = new File(['fake-jpeg-bytes'], 'me.jpg', { type: 'image/jpeg' });
    fireEvent.change(within(form).getByLabelText('Upload image'), { target: { files: [file] } });

    await waitFor(() => expect(form.querySelector('.dd-iconpick__preview img')).not.toBeNull());
    expect(form.querySelector('.dd-iconpick__preview img')).toHaveAttribute('src', PNG);
    // Centre square of a 200×100 picture, drawn at 96×96.
    expect(pipe.drawImage).toHaveBeenCalledWith(expect.anything(), 50, 0, 100, 100, 0, 0, 96, 96);
    expect(pipe.toDataURL).toHaveBeenCalledWith('image/png');
    expect(pipe.revoke).toHaveBeenCalledWith('blob:fake');

    await user.click(within(form).getByRole('button', { name: 'Add game' }));
    expect(sent()).toEqual([
      {
        type: 'ADD_CUSTOM_GAME',
        name: 'Darts',
        icon: { glyph: null, color: '#2b8ad9' },
        image: PNG,
      },
    ]);
  });

  it('retries smaller when the PNG is too big, and never sends an unusable result', async () => {
    const big = 'data:image/png;base64,' + 'A'.repeat(LIMITS.iconImage);
    const pipe = fakeImagePipeline([big, big, big]);
    await seed();
    renderWithToasts(<OptionsApp />);
    const input = await screen.findByLabelText('Upload image');
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'noise.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText(/too detailed to store/)).toBeInTheDocument();
    expect(pipe.drawImage.mock.calls.map((c) => c[7])).toEqual([96, 80, 64]);
    expect(document.querySelector('.dd-iconpick__preview img')).toBeNull();
  });

  it.each([
    [
      'a wrong type',
      new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }),
      /PNG, JPEG, WebP or GIF/,
    ],
    ['an oversized file', new File(['x'], 'huge.png', { type: 'image/png' }), /over 2 MB/],
  ])('rejects %s without decoding it', async (_what, file, message) => {
    if (file.name === 'huge.png')
      Object.defineProperty(file, 'size', { value: 2 * 1024 * 1024 + 1 });
    const pipe = fakeImagePipeline();
    await seed();
    renderWithToasts(<OptionsApp />);
    fireEvent.change(await screen.findByLabelText('Upload image'), { target: { files: [file] } });
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(pipe.created).toEqual([]);
    expect(pipe.drawImage).not.toHaveBeenCalled();
  });

  it('edits a custom game icon from the list and can remove its picture', async () => {
    await seed({
      settings: { dailies: [darts.id], customGames: [darts] },
      images: { [darts.id]: PNG },
    });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    expect(screen.queryByRole('button', { name: /Edit icon for Wordle/ })).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Edit icon for Darts' }));
    const dialog = screen.getByRole('dialog', { name: 'Icon for Darts' });
    expect(within(dialog).getByRole('radio', { name: 'Star' })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'Coral' })).toBeChecked();
    expect(dialog.querySelector('.dd-iconpick__preview img')).toHaveAttribute('src', PNG);

    await user.click(within(dialog).getByRole('radio', { name: 'Rocket' }));
    await user.click(within(dialog).getByRole('button', { name: 'Remove image' }));
    expect(dialog.querySelector('.dd-iconpick__preview img')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Save icon' }));
    expect(sent()).toEqual([
      {
        type: 'SET_CUSTOM_ICON',
        id: darts.id,
        icon: { glyph: 'rocket', color: '#e8746a' },
        image: null,
      },
    ]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Updated the icon for Darts.')).toBeInTheDocument();
  });

  it('keeps the stored picture when only the colour changes', async () => {
    await seed({
      settings: { dailies: [darts.id], customGames: [darts] },
      images: { [darts.id]: PNG },
    });
    const user = userEvent.setup();
    renderWithToasts(<OptionsApp />);
    await user.click(await screen.findByRole('button', { name: 'Edit icon for Darts' }));
    const dialog = screen.getByRole('dialog', { name: 'Icon for Darts' });
    await user.click(within(dialog).getByRole('radio', { name: 'Gold' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save icon' }));
    expect(sent()).toEqual([
      {
        type: 'SET_CUSTOM_ICON',
        id: darts.id,
        icon: { glyph: 'star', color: '#f0b429' },
        image: PNG,
      },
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
