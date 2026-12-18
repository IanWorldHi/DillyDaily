import { THEMES, type ThemeId } from '../shared/types';
import { Panel } from '../ui/components/Panel';
import { useToast } from '../ui/components/Toast';
import { send } from '../ui/api';
import { friendlyError } from '../ui/errors';
import { THEME_LABELS } from '../ui/theme/meta';
import { applyTheme } from '../ui/theme/useApplyTheme';

/** Four live previews; each sets data-theme on its own box so the real tokens render it. */
export function ThemePicker({ current }: { current: ThemeId }) {
  const toast = useToast();

  const choose = async (theme: ThemeId) => {
    if (theme === current) return;
    applyTheme(theme); // instant feedback; storage confirms it a moment later
    const reply = await send({ type: 'SET_THEME', theme });
    if (!reply.ok) {
      applyTheme(current);
      toast(friendlyError(reply.error), { tone: 'error' });
    }
  };

  return (
    <Panel aria-labelledby="dd-theme-title" className="dd-opt-section">
      <h2 id="dd-theme-title" className="dd-display dd-opt-title">
        Theme
      </h2>
      <div className="dd-themes" role="radiogroup" aria-labelledby="dd-theme-title">
        {THEMES.map((theme) => (
          <label key={theme} className="dd-theme">
            <input
              type="radio"
              name="dd-theme"
              className="dd-visually-hidden"
              value={theme}
              checked={theme === current}
              onChange={() => void choose(theme)}
            />
            <span className="dd-theme__preview" data-theme={theme} aria-hidden="true">
              <span className="dd-theme__chips">
                <i style={{ background: 'var(--dd-chip1)' }} />
                <i style={{ background: 'var(--dd-chip2)' }} />
              </span>
              <span className="dd-theme__cards">
                <i className="dd-theme__card" />
                <i className="dd-theme__card dd-theme__card--back" />
              </span>
              <span className="dd-theme__btn">Hand</span>
            </span>
            <span className="dd-theme__name">
              {theme === current ? '✓ ' : ''}
              {THEME_LABELS[theme]}
            </span>
          </label>
        ))}
      </div>
    </Panel>
  );
}
