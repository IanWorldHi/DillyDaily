import { useEffect } from 'react';
import type { ThemeId } from '../../shared/types';

/** Puts the theme on <html data-theme>, where themes.css picks it up. */
export function applyTheme(theme: ThemeId): void {
  document.documentElement.dataset.theme = theme;
}

export function useApplyTheme(theme: ThemeId | undefined): void {
  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);
}
