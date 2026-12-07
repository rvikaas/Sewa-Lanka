import React, { useState } from 'react';
import emblemImg from '../../assets/emblem.png';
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
        <img src={emblemImg} alt="Sri Lanka national emblem" style={{ height: '52px', width: 'auto' }} />
        <div>
          <b>{t('Government of Sri Lanka')}</b>
          <small>{t('Mobile government service coordinator')}</small>
        </div>
        <LanguageSwitcher />
      </header>

      <div className="bgart">
        <div className="bd" />
        <div className="bl" />
      </div>

      <main className="lgm">
        <section className="lcard">
          <h1>{t('Welcome to GovReach')}</h1>
          <p className="sub">{t('Sign in or create an account to tell us what your village needs.')}</p>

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

          <p className="disc2">
            {t('AI answers are not official information. Please confirm with the relevant office.')}
          </p>
        </section>
      </main>
    </div>
  );
}