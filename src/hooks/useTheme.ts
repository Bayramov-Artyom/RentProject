import React from 'react';
import {
  applyTheme,
  getThemePreference,
  resolveTheme,
  subscribeSystemTheme,
  toggleTheme,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';

export function useTheme() {
  const [preference, setPreference] = React.useState<ThemePreference>(() => getThemePreference());
  const [resolved, setResolved] = React.useState<ResolvedTheme>(() => resolveTheme());

  React.useEffect(() => {
    setResolved(applyTheme(preference));
    return subscribeSystemTheme(() => {
      setPreference(getThemePreference());
      setResolved(resolveTheme());
    });
  }, [preference]);

  const toggle = () => {
    const next = toggleTheme();
    setPreference(getThemePreference());
    setResolved(next);
  };

  return { preference, resolved, isDark: resolved === 'dark', toggle };
}
