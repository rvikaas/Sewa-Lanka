import React from 'react';
import { useApp } from '../../context/AppContext';

export default function ThemeToggle() {
  const { theme, toggleTheme, t } = useApp();
  const isDark = theme === 'dark';

  return (
    <button
      id="tgl"
      type="button"
      className="tgl"
      translate="no"
      aria-label={t(isDark ? 'Switch to light mode' : 'Switch to dark mode')}
      title={t(isDark ? 'Switch to light mode' : 'Switch to dark mode')}
      aria-pressed={isDark}
      onClick={toggleTheme}
    >
      <span aria-hidden="true">{isDark ? '\u2600' : '\u263e'}</span>
    </button>
  );
}
