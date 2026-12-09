import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import PasswordFields from '../common/PasswordFields';

export default function CitizenProfile({ citizen }) {
  const { state, apiMode, saveProfile, t } = useApp();
  const [name, setName] = useState(citizen.name);
  const [city, setCity] = useState(citizen.city);
  const [district, setDistrict] = useState(citizen.district);
  const [prefLang, setPrefLang] = useState(citizen.lang || 'en');
  const [email, setEmail] = useState(citizen.email || '');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const err = await saveProfile('c', {
        name,
        city,
        district,
        lang: prefLang,
        email,
        curPw,
        newPw,
      });
      setError(err);
      if (!err) {
        setCurPw('');
        setNewPw('');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="panel" style={{ maxWidth: '460px' }}>
      <label htmlFor="c1">{t('Full name')}</label>
      <input id="c1" value={name} onChange={(e) => setName(e.target.value)} />

      <label htmlFor="c0">{t('Mobile number')}</label>
      <input id="c0" value={citizen.phone} disabled />

      <label htmlFor="c2">{t('City')}</label>
      <input id="c2" autoComplete="off" value={city} onChange={(e) => setCity(e.target.value)} />

      <label htmlFor="c3">{t('District')}</label>
      <select id="c3" value={district} onChange={(e) => setDistrict(e.target.value)}>
        {Object.keys(state.districts).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>

      <label htmlFor="c4">{t('Preferred language')}</label>
      <select id="c4" value={prefLang} onChange={(e) => setPrefLang(e.target.value)}>
        <option value="en">English</option>
        <option value="si">{'\u0dc3\u0dd2\u0d82\u0dc4\u0dbd'}</option>
        <option value="ta">{'\u0ba4\u0bae\u0bbf\u0bb4\u0bcd'}</option>
      </select>

      {!apiMode && (
        <>
          <label htmlFor="c5">{t('Email')}</label>
          <input id="c5" value={email} onChange={(e) => setEmail(e.target.value)} />

          <PasswordFields
            curPw={curPw}
            onCurPwChange={setCurPw}
            newPw={newPw}
            onNewPwChange={setNewPw}
            error={error}
          />
        </>
      )}

      <button type="button" className="btn p" onClick={handleSave} disabled={saving}>
        {saving ? t('Saving...') : t('Save profile')}
      </button>
    </div>
  );
}
