import React from 'react';
import logoImg from '../../assets/logo.png';
import flagLight from '../../assets/flag-light.jpg';
import { useApp } from '../../context/AppContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import './home.css';

const roles = [
  {
    icon: '👤',
    title: 'Citizen',
    text: 'Tell us what you need, get matched to the right service, and track your requests.',
    action: 'Citizen portal',
    href: '/login',
  },
  {
    icon: '🏛️',
    title: 'Government department',
    text: 'Review demand, plan mobile service days, and coordinate your department team.',
    action: 'Department access',
    href: '/admin',
  },
  {
    icon: '🛠️',
    title: 'Service office',
    text: 'Receive assigned requests and update residents on the progress of their services.',
    action: 'Officer sign in',
    href: '/service',
  },
];

const steps = [
  {
    title: 'Choose your role',
    text: 'Citizens, departments and service offices have a dedicated portal.',
  },
  {
    title: 'Describe or review needs',
    text: 'Requests are organised clearly and matched to the responsible service.',
  },
  {
    title: 'Plan and deliver',
    text: 'Teams coordinate schedules and keep everyone informed of the outcome.',
  },
];

export default function Home() {
  const { t } = useApp();

  return (
    <div className="home-page">
      <header className="home-header">
        <a className="home-brand" href="/" aria-label="SewaLanka home">
          <img src={logoImg} alt="" />
          <span>
            <strong>{t('SewaLanka - Government of Sri Lanka')}</strong>
            <small>{t('AI Powered - Mobile Government Service Coordinator')}</small>
          </span>
        </a>
        <LanguageSwitcher />
      </header>

      <main>
        <section className="home-hero" aria-labelledby="home-heading">
          <div className="home-hero-copy">
            <span className="home-kicker">{t('Public service, brought closer')}</span>
            <h1 id="home-heading">{t('Welcome to SewaLanka')}</h1>
            <p>{t('One place to request services, coordinate departments and plan mobile government service days for every community.')}</p>
            <a className="home-primary" href="/login">{t('Get started')}</a>
          </div>
          <div className="home-hero-art" aria-hidden="true">
            <div className="home-orbit orbit-one" />
            <div className="home-orbit orbit-two" />
            <img src={logoImg} alt="" />
          </div>
        </section>

        <section className="home-section" aria-labelledby="choose-heading">
          <h2 id="choose-heading">{t('Choose where you belong')}</h2>
          <div className="home-role-grid">
            {roles.map((role) => (
              <article className="home-role-card" key={role.title}>
                <div className="home-role-icon" aria-hidden="true">{role.icon}</div>
                <h3>{t(role.title)}</h3>
                <p>{t(role.text)}</p>
                <a className="home-role-action" href={role.href}>{t(role.action)} <span aria-hidden="true">→</span></a>
              </article>
            ))}
          </div>
        </section>

        <section className="home-section home-how" aria-labelledby="how-heading">
          <h2 id="how-heading">{t('How SewaLanka works')}</h2>
          <div className="home-steps">
            {steps.map((step, index) => (
              <article className="home-step" key={step.title}>
                <div className="home-step-number">{index + 1}</div>
                <h3>{t(step.title)}</h3>
                <p>{t(step.text)}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <span>{t('SewaLanka - Government of Sri Lanka')}</span>
        <img src={flagLight} alt="Sri Lanka" />
        <span>{t('SewaLanka')}</span>
      </footer>
    </div>
  );
}
