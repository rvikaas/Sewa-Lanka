import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

const NOTICE_LANGS = [
  ['en', 'English'],
  ['si', '\u0dc3\u0dd2\u0d82\u0dc4\u0dbd'],
  ['ta', '\u0ba4\u0bae\u0bbf\u0bb4\u0bcd'],
];

export default function DeptAnnouncements({ deptEvents }) {
  const { state, apiMode, backendData, noticeLang, setNoticeLang, getNoticeText, t } = useApp();
  const [selectedEventId, setSelectedEventId] = useState(null);

  if (apiMode) {
    const anns = backendData.announcements || [];
    return (
      <>
        <PageHeader
          title="Announcements"
          subtitle="Citizen messages in Sinhala, Tamil and English, drafted from the approved event."
        />
        {anns.length ? (
          <div className="panel">
            <div className="tabs">
              {NOTICE_LANGS.map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  className={`btn ${noticeLang === code ? 'on' : ''}`}
                  onClick={() => setNoticeLang(code)}
                >
                  {label}
                </button>
              ))}
            </div>
            {anns
              .filter((a) => !noticeLang || a.language === noticeLang)
              .map((a) => (
                <div key={a.announcement_id} className="note" style={{ marginBottom: '10px' }} translate="no">
                  <div style={{ fontSize: '12px', color: 'var(--mut)', marginBottom: '4px' }}>
                    {a.announcement_type} · {a.status} · {a.language} ·{' '}
                    {fmt(String(a.published_at || a.created_at || '').slice(0, 10))}
                  </div>
                  {a.content}
                </div>
              ))}
          </div>
        ) : (
          <div className="panel empty">
            {t('Send a notice for an event to see its announcement.')}
          </div>
        )}
      </>
    );
  }

  const approvedEvents = deptEvents.filter((e) => e.status !== 'Proposed');
  const activeEvent = approvedEvents.find((x) => x.id === selectedEventId) || approvedEvents[0];

  return (
    <>
      <PageHeader
        title="Announcements"
        subtitle="Citizen messages in Sinhala, Tamil and English, drafted from the approved event."
      />

      {activeEvent ? (
        <div className="panel">
          <div className="row" style={{ marginBottom: '12px' }}>
            <select
              style={{ width: 'auto' }}
              aria-label={t('Event')}
              value={activeEvent.id}
              onChange={(e) => setSelectedEventId(e.target.value)}
            >
              {approvedEvents.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.city} {'\u00b7'} {fmt(x.date)}
                </option>
              ))}
            </select>
            <span className="chip">
              {t(`${state.citizens.filter((c) => c.city === activeEvent.city).length} citizens notified`)}
            </span>
          </div>

          <div className="tabs">
            {NOTICE_LANGS.map(([code, label]) => (
              <button
                key={code}
                type="button"
                className={`btn ${noticeLang === code ? 'on' : ''}`}
                onClick={() => setNoticeLang(code)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="note" translate="no">
            {getNoticeText(activeEvent, noticeLang)}
          </div>
        </div>
      ) : (
        <div className="panel empty">
          {t('Send a notice for an event to see its announcement.')}
        </div>
      )}
    </>
  );
}
