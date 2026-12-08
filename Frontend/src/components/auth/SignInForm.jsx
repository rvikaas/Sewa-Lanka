import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import Spinner from '../common/Spinner';

export default function SignInForm() {
  const { loginWithBackend, t } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginWithBackend({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (res.error) setError(res.error);
  };

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="li_u">{t('Email')}</label>
      <input
        id="li_u"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <label htmlFor="li_p">{t('Password')}</label>
      <input
        id="li_p"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        required
        minLength={8}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button
        type="button"
        className="lk"
        onClick={() => setShowPassword((visible) => !visible)}
        aria-controls="li_p"
        aria-label={t(showPassword ? 'Hide password' : 'Show password')}
      >
        {t(showPassword ? 'Hide password' : 'Show password')}
      </button>
      <div className="err" id="err" role="alert">
        {error}
      </div>
      <button type="submit" className="btn s" style={{ width: '100%', marginTop: '6px' }} disabled={loading}>
        {loading ? <Spinner inline label={t('Signing in...')} /> : t('Sign in')}
      </button>
    </form>
  );
}
