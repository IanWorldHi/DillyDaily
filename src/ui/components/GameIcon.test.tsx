// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CATALOG } from '../../lib/catalog';
import { GLYPHS, type Game } from '../../shared/types';
import { CardArt } from './art/CardArt';
import { GameIcon } from './GameIcon';
import { GameImagesProvider } from './GameImages';
import { CUSTOM_GLYPHS, GAME_GLYPHS } from './glyphs';

afterEach(cleanup);

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const custom = (over: Partial<Game> = {}): Game => ({
  id: 'custom-darts-1',
  name: 'Daily Darts',
  short: 'DAIL',
  url: '',
  hosts: [],
  color: '#8a8f98',
  scoring: { kind: 'check', better: 'higher', max: null, failValue: null },
  globalAvg: null,
  custom: true,
  ...over,
});

describe('GameIcon', () => {
  it('draws a dedicated glyph (not initials) for every catalog game', () => {
    expect(Object.keys(GAME_GLYPHS).sort()).toEqual(CATALOG.map((g) => g.id).sort());
    for (const game of CATALOG) {
      const { container, unmount } = render(<GameIcon game={game} size={20} />);
      const svg = container.querySelector('svg');
      expect(svg?.children.length, game.id).toBeGreaterThan(0);
      expect(container.querySelector('text'), game.id).toBeNull();
      expect(container.firstElementChild).toHaveStyle({ width: '20px', height: '20px' });
      unmount();
    }
  });

  it('has a drawing for every custom glyph', () => {
    expect(Object.keys(CUSTOM_GLYPHS).sort()).toEqual([...GLYPHS].sort());
    for (const glyph of GLYPHS) {
      const { container, unmount } = render(
        <GameIcon game={custom({ icon: { glyph, color: '#123456' } })} />,
      );
      expect(container.querySelector('svg')?.children.length, glyph).toBeGreaterThan(0);
      expect(container.querySelector('text'), glyph).toBeNull();
      unmount();
    }
  });

  it('shows initials in the chosen colour when a custom game has no glyph', () => {
    const { container } = render(
      <GameIcon game={custom({ icon: { glyph: null, color: '#ff3d9a' } })} />,
    );
    expect(container.querySelector('text')).toHaveTextContent('DD');
    expect(container.firstElementChild).toHaveStyle({ backgroundColor: '#ff3d9a' });
  });

  it('is decorative by default and an image when labelled', () => {
    const game = CATALOG[0] as Game;
    const { container } = render(<GameIcon game={game} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    render(<GameIcon game={game} label="Wordle" />);
    expect(screen.getByRole('img', { name: 'Wordle' })).toBeInTheDocument();
  });

  it('shows a stored picture instead of the glyph', () => {
    const { container } = render(
      <GameImagesProvider images={{ 'custom-darts-1': PNG }}>
        <GameIcon game={custom({ icon: { glyph: 'star', color: '#123456' } })} />
      </GameImagesProvider>,
    );
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', PNG);
    expect(img).toHaveAttribute('alt', '');
    expect(container.querySelector('svg')).toBeNull();
  });

  it.each(['javascript:alert(1)', 'https://evil.example/a.png', 'data:image/svg+xml;base64,PA=='])(
    'never renders %s as a picture',
    (bad) => {
      const { container } = render(
        <GameImagesProvider images={{ 'custom-darts-1': bad }}>
          <GameIcon game={custom()} />
          <CardArt game={custom()} />
          <GameIcon game={custom()} image={bad} />
        </GameImagesProvider>,
      );
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
    },
  );
});

describe('CardArt for custom games', () => {
  it('draws the glyph large, or the picture when there is one', () => {
    const game = custom({ icon: { glyph: 'rocket', color: '#2b8ad9' } });
    const { container, rerender } = render(<CardArt game={game} />);
    expect(container.querySelector('circle')).toHaveAttribute('fill', '#2b8ad9');
    expect(container.querySelector('text')).toBeNull();
    rerender(
      <GameImagesProvider images={{ [game.id]: PNG }}>
        <CardArt game={game} className="art" />
      </GameImagesProvider>,
    );
    expect(container.querySelector('.art img')).toHaveAttribute('src', PNG);
  });

  it('ignores pictures for catalog games', () => {
    const { container } = render(
      <GameImagesProvider images={{ wordle: PNG }}>
        <CardArt game={CATALOG[0] as Game} image={PNG} />
      </GameImagesProvider>,
    );
    expect(container.querySelector('img')).toBeNull();
  });
});
