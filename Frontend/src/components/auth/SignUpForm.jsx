import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { isSupabaseConfigured } from '../../utils/api';
import Spinner from '../common/Spinner';

export default function SignUpForm() {
  const { state, registerCitizen, registerCitizenWithBackend, t } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const supabaseEnabled = isSupabaseConfigured();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (supabaseEnabled && email.trim()) {
      setLoading(true);
      const res = await registerCitizenWithBackend({
        name,
        email,
        phone,
        city,
        district,
        preferredLanguage,
        password,
        confirmPassword,
      });
      setLoading(false);
      if (res.error) setError(res.error);
      else if (res.message) setSuccess(res.message);
      return;
    }

    const res = registerCitizen({ name, phone, city, district, preferredLanguage, password, confirmPassword });
    if (res.error) setError(res.error);
  };

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="su_n">{t('Full name')}</label>
      <input id="su_n" required value={name} onChange={(e) => setName(e.target.value)} />

      {supabaseEnabled && (
        <>
          <label htmlFor="su_e">{t('Email')}</label>
          <input
            id="su_e"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </>
      )}

      <label htmlFor="su_p">{t('Mobile number')}</label>
      <input
        id="su_p"
        inputMode="numeric"
        maxLength={10}
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />

      <label htmlFor="su_d">{t('District')}</label>
      <select
        id="su_d"
        required
        value={district}
        onChange={(e) => {
          setDistrict(e.target.value);
          setCity('');
        }}
      >
        <option value="">{t('Select district')}</option>
        {Object.keys(state.districts).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>

      <label htmlFor="su_v">{t('Location')}</label>
      <select
        id="su_v"
        required
        disabled={!district}
        value={city}
        onChange={(e) => setCity(e.target.value)}
      >
        <option value="">{t('Select location')}</option>
        {(state.districts[district] || []).map((location) => (
          <option key={location} value={location}>
            {location}
          </option>
        ))}
      </select>

      <label htmlFor="su_lang">{t('Preferred language')}</label>
      <select
        id="su_lang"
        required
        value={preferredLanguage}
        onChange={(e) => setPreferredLanguage(e.target.value)}
      >
        <option value="en">English</option>
        <option value="si">Sinhala</option>
        <option value="ta">Tamil</option>
      </select>

      <label htmlFor="su_pw">{t('Password (8 or more characters)')}</label>
      <input
        id="su_pw"
        type={showPassword ? 'text' : 'password'}
        minLength={8}
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button
        type="button"
        className="lk"
        onClick={() => setShowPassword((visible) => !visible)}
        aria-controls="su_pw"
        aria-label={t(showPassword ? 'Hide password' : 'Show password')}
      >
        {t(showPassword ? 'Hide password' : 'Show password')}
      </button>

      <label htmlFor="su_pw2">{t('Confirm password')}</label>
      <input
        id="su_pw2"
        type={showConfirmPassword ? 'text' : 'password'}
        minLength={8}
        required
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />
      <button
        type="button"
        className="lk"
        onClick={() => setShowConfirmPassword((visible) => !visible)}
        aria-controls="su_pw2"
        aria-label={t(showConfirmPassword ? 'Hide password' : 'Show password')}
      >
        {t(showConfirmPassword ? 'Hide password' : 'Show password')}
      </button>

      <div className="err" id="err" role="alert">
        {error}
      </div>
      {success && <div role="status">{success}</div>}
      <button type="submit" className="btn s" style={{ width: '100%', marginTop: '6px' }} disabled={loading}>
        {loading ? <Spinner inline label={t('Creating account...')} /> : t('Create account')}
      </button>
    </form>
  );
}
