import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function EventsNearMe({ citizen }) {
  const {
    state,
    apiMode,
    backendData,
    lang,
    getNoticeText,
    submitFeedback,
    markAnnouncementRead,
    pendingActions,
    t,
  } = useApp();
  const [ratings, setRatings] = useState({});
  const [comments, setComments] = useState({});

  if (apiMode) {
    const anns = backendData.announcements || [];
    return (
      <>
        <PageHeader title="Events near me" />
        {anns.length ? (
          anns.map((a) => (
            <div key={a.announcement_id} className="ev">
              <header>
                <h3 style={{ fontSize: '18px' }}>{a.announcement_type}</h3>
                <div className="row">
                  <span className="chip">{fmt(String(a.published_at).slice(0, 10))}</span>
                  <span className={`chip ${a.read_at ? 'g' : 'w'}`}>
                    {a.read_at ? t('Read') : t('Unread')}
                    {' '}{a.read_at ? '\u2713\u2713' : '\u2713'}
                  </span>
                </div>
              </header>
              <div className="note" translate="no">
                {a.content}
              </div>
              {!a.read_at && (
                <button
                  type="button"
                  className="btn p sm"
                  style={{ marginTop: '10px' }}
                  onClick={() => markAnnouncementRead(a.announcement_id)}
                  disabled={pendingActions[`announcementRead:${a.announcement_id}`]}
                >
                  {pendingActions[`announcementRead:${a.announcement_id}`]
                    ? t('Marking read...')
                    : t('Mark as read')}
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="panel empty">
            {t('No mobile service day is planned for your city yet. Check back soon.')}
          </div>
        )}
      </>
    );
  }

  const localEvents = state.events
    .filter((e) => e.city === citizen.city && e.status !== 'Proposed')
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Events near me" />

      {localEvents.length ? (
        localEvents.map((e) => {
          const hadReq = state.reqs.some((r) => r.cid === citizen.id && r.eid === e.id);
          const gaveFeedback = state.feedback.some((f) => f.eid === e.id && f.cid === citizen.id);
          const rating = ratings[e.id] ?? 5;
          const comment = comments[e.id] ?? '';

          return (
            <div key={e.id} className="ev">
              <header>
                <h3 style={{ fontSize: '18px' }}>{e.city}</h3>
                <span className={`chip ${e.status === 'Completed' ? 'g' : ''}`}>
                  {fmt(e.date)}
                </span>
              </header>
              <div className="note" translate="no">
                {getNoticeText(e, lang)}
              </div>

              {e.status === 'Completed' && hadReq && (
                gaveFeedback ? (
                  <p>{t('Thank you for your feedback.')}</p>
                ) : (
                  <div className="row" style={{ marginTop: '12px' }}>
                    <label htmlFor={`fr_${e.id}`} style={{ margin: 0 }}>
                      {t('Rate this event')}
                    </label>
                    <select
                      id={`fr_${e.id}`}
                      style={{ width: 'auto' }}
                      value={rating}
                      onChange={(ev) =>
                        setRatings((prev) => ({ ...prev, [e.id]: +ev.target.value }))
                      }
                    >
                      <option value={5}>{'\u2605\u2605\u2605\u2605\u2605'}</option>
                      <option value={4}>{'\u2605\u2605\u2605\u2605'}</option>
                      <option value={3}>{'\u2605\u2605\u2605'}</option>
                      <option value={2}>{'\u2605\u2605'}</option>
                      <option value={1}>{'\u2605'}</option>
                    </select>
                    <input
                      id={`fc_${e.id}`}
                      aria-label={t('Comment')}
                      placeholder={t('Comment')}
                      style={{ flex: 1, minWidth: '160px' }}
                      value={comment}
                      onChange={(ev) =>
                        setComments((prev) => ({ ...prev, [e.id]: ev.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn p sm"
                      onClick={() => submitFeedback(e.id, citizen.id, rating, comment)}
                    >
                      {t('Submit feedback')}
                    </button>
                  </div>
                )
              )}
            </div>
          );
        })
      ) : (
        <div className="panel empty">
          {t('No mobile service day is planned for your city yet. Check back soon.')}
        </div>
      )}
    </>
  );
}
