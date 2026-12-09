import React from 'react';
import { useApp } from '../../context/AppContext';
import Header from './Header';

export default function SidebarShell({ title, subtitle, navItems, activeTab, onTabChange, children }) {
  const { t } = useApp();

  return (
    <div className="shell">
      <Header title={title} subtitle={subtitle} />
      <aside className="side">
        {navItems.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`nav ${activeTab === key ? 'on' : ''}`}
            onClick={() => onTabChange(key)}
          >
            {t(label)}
          </button>
        ))}
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
