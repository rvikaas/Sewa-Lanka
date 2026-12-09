import React from 'react';
import { useApp } from '../../context/AppContext';

export default function PageHeader({ title, subtitle, action }) {
  const { t } = useApp();
  return (
    <div className="top">
      <div>
        <h2>{t(title)}</h2>
        {subtitle ? <p>{t(subtitle)}</p> : null}
      </div>
      {action || null}
    </div>
  );
}
