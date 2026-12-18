import { useRef, type KeyboardEvent } from 'react';
import { nextIndex } from '../roving';
import './Button.css';
import './Dock.css';

export const VIEWS = ['hand', 'stats', 'vs', 'arcade'] as const;
export type ViewId = (typeof VIEWS)[number];

const LABELS: Record<ViewId, string> = { hand: 'Hand', stats: 'Stats', vs: 'Vs', arcade: 'Arcade' };

export const viewTabId = (view: ViewId) => `dd-tab-${view}`;
export const VIEW_PANEL_ID = 'dd-view';

interface Props {
  view: ViewId;
  onChange: (view: ViewId) => void;
  onManage: () => void;
}

/** Bottom bar: view tabs plus a button that opens the options page. */
export function Dock({ view, onChange, onManage }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextIndex(e.key, VIEWS.indexOf(view), VIEWS.length);
    const target = next === null ? undefined : VIEWS[next];
    if (next === null || !target) return;
    e.preventDefault();
    onChange(target);
    refs.current[next]?.focus();
  };

  return (
    <nav className="dd-dock" aria-label="DillyDaily">
      <div className="dd-dock__tabs" role="tablist" aria-label="Views">
        {VIEWS.map((v, i) => (
          <button
            key={v}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={viewTabId(v)}
            type="button"
            role="tab"
            aria-selected={v === view}
            aria-controls={VIEW_PANEL_ID}
            tabIndex={v === view ? 0 : -1}
            className={`dd-btn dd-display dd-dock__btn ${v === view ? 'dd-btn--active' : 'dd-btn--primary'}`}
            onClick={() => onChange(v)}
            onKeyDown={onKeyDown}
          >
            {LABELS[v]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="dd-btn dd-display dd-btn--accent dd-dock__btn dd-dock__plus"
        aria-label="Manage dailies and settings"
        onClick={onManage}
      >
        +
      </button>
    </nav>
  );
}
