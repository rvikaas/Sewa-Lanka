import React from 'react';
import logoImg from '../../assets/logo.png';
import { useApp } from '../../context/AppContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function Header({ title, subtitle }) {
  const { apiMode, backendData, sess, setTabU, t, logout } = useApp();
  const unreadCount =
    apiMode && sess?.role === 'user'
      ? (backendData.announcements || []).filter((announcement) => !announcement.read_at).length
      : 0;

  return (
    <header className="tb">
      <img src={logoImg} alt="SewaLanka logo" style={{ height: '44px', width: 'auto' }} />
      <div>
        <b>{t(title)}</b>
        <small>{t(subtitle)}</small>
      </div>
      <div className="tbr">
        {unreadCount > 0 && (
          <button
            type="button"
            className="btn sm notification-button"
            aria-label={`${t('Unread announcements')}: ${unreadCount}`}
            title={`${t('Unread announcements')}: ${unreadCount}`}
            onClick={() => setTabU('evt')}
          >
            <span aria-hidden="true">{'\uD83D\uDD14'}</span>
            <span className="notification-count">{unreadCount}</span>
          </button>
        )}
        <LanguageSwitcher />
        <button type="button" className="btn sm" onClick={logout}>
          {t('Sign out')}
        </button>
      </div>
    </header>
  );
}
