import React from 'react';
import { useApp } from '../../context/AppContext';

export default function PasswordFields({ curPw, onCurPwChange, newPw, onNewPwChange, error }) {
  const { t } = useApp();

  return (
    <>
      <h3 style={{ marginTop: '18px' }}>{t('Change password')}</h3>
      <label htmlFor="pc">{t('Current password')}</label>
      <input
        id="pc"
        type="password"
        value={curPw}
        onChange={(e) => onCurPwChange(e.target.value)}
      />
      <label htmlFor="pn">{t('New password (8 or more characters)')}</label>
      <input
        id="pn"
        type="password"
        minLength={8}
        value={newPw}
        onChange={(e) => onNewPwChange(e.target.value)}
      />
      <div className="err" id="pmsg" role="alert" style={{ minHeight: '20px' }}>
        {error}
      </div>
    </>
  );
}
