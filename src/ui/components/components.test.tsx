// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../lib/catalog';
import { ErrorBoundary } from './ErrorBoundary';
import { ExternalButton } from './Button';
import { CardArt, hasArt } from './art/CardArt';
import { initialsOf } from './art/GenericArt';

afterEach(cleanup);

function Boom(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('shows a friendly fallback with a Reload button', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });
});

describe('ExternalButton', () => {
  it('renders nothing for non-http links', () => {
    render(<ExternalButton href="javascript:alert(1)">Go</ExternalButton>);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('CardArt', () => {
  it('has art for every catalog game', () => {
    for (const game of CATALOG) expect(hasArt(game.id), game.id).toBe(true);
  });

  it('uses initials for custom games', () => {
    expect(initialsOf('Daily Darts')).toBe('DD');
    expect(initialsOf('kakuro')).toBe('KA');
    const { container } = render(
      <CardArt game={{ id: 'custom-x', name: 'Daily Darts', color: '#888888' }} />,
    );
    expect(container.querySelector('text')).toHaveTextContent('DD');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
