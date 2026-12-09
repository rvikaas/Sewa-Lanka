import React from 'react';
import { useApp } from '../../context/AppContext';

const LANGS = [
  ['en', 'English'],
  ['si', '\u0dc3\u0dd2\u0d82\u0dc4\u0dbd'],
  ['ta', '\u0ba4\u0bae\u0bbf\u0bb4\u0bcd'],
];

export default function LanguageSwitcher() {
  const { lang, setLang, t } = useApp();

  return (
    <div className="lsw" translate="no" role="group" aria-label={t('Language')}>
      {LANGS.map(([code, label]) => (
        <button
          key={code}
          type="button"
          className={lang === code ? 'on' : ''}
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
