import React, { useState } from 'react';
import logoImg from '../../assets/logo.png';
import { useApp } from '../../context/AppContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import SignInForm from './SignInForm';
import SignUpForm from './SignUpForm';

export default function LoginPage() {
  const { state, t } = useApp();
  const [mode, setMode] = useState('in'); // 'in' | 'up'

  return (
    <div className="lg2">
      <header className="gh">
        <img src={logoImg} alt="SewaLanka logo" style={{ height: '52px', width: 'auto' }} />
        <div>
          <b>{t('SewaLanka - Government of Sri Lanka')}</b>
          <small>{t('AI Powered - Mobile Government Service Coordinator')}</small>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="bgart">
        <div className="bd" />
        <div className="bl" />
      </div>

      <main className="lgm">
        <section className="lcard">
          <h1>{t('Welcome to SewaLanka')}</h1>
          <p className="sub">{t('Sign in or create an account to tell us what services you need.')}</p>

          <div className="lbox">
            {(mode === 'in' || mode === 'up') && (
              <div className="lt">
                <button
                  type="button"
                  className={mode === 'in' ? 'on' : ''}
                  onClick={() => setMode('in')}
                >
                  {t('Sign in')}
                </button>
                <button
                  type="button"
                  className={mode === 'up' ? 'on' : ''}
                  onClick={() => setMode('up')}
                >
                  {t('Sign up')}
                </button>
              </div>
            )}

            {mode === 'in' && <SignInForm />}
            {mode === 'up' && <SignUpForm />}
          </div>

        </section>
      </main>
    </div>
  );
}