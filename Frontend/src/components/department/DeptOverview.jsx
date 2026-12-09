import React from 'react';
import { useApp } from '../../context/AppContext';
import { fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function DeptOverview({ dept, mineReqs, deptEvents, onSummarize }) {
  const { apiMode, confirmParticipation, t } = useApp();

  const stats = [
    [mineReqs.length, 'requests received'],
    [mineReqs.filter((r) => r.status === 'Pending').length, 'awaiting an event'],
    [mineReqs.filter((r) => r.status === 'Scheduled').length, 'scheduled'],
    [mineReqs.filter((r) => r.status === 'Completed').length, 'completed'],
  ];

  const invitations = deptEvents.filter((e) =>
    apiMode
      ? e.backendStatus === 'draft' &&
        e.schedulingStatus === 'awaiting_service_confirmation' &&
        e.serviceConfirmationStatus === 'pending'
      : e.by !== dept.id && e.depts.find((x) => x.id === dept.id)?.confirm === 'Invited'
  );
  const upcoming = deptEvents.filter(
    (e) => !['Completed', 'Cancelled'].includes(e.status)
  );
  return (
    <>
      <PageHeader title="Overview" subtitle={`${dept.name}: demand and planned events.`} />

      <div className="strip">
        {stats.map(([val, label]) => (
          <div key={label}>
            <b>{val}</b>
            <span>{t(label)}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>{t('Invitations')}</h3>
        {invitations.length ? (
          invitations.map((e) => (
            <div
              key={e.id}
              className="row"
              style={{
                justifyContent: 'space-between',
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
              }}
            >
              <span>
                {e.event_name ? `${e.event_name} (${e.city})` : e.city}, {fmt(e.date)}
              </span>
              <div className="row">
                <button
                  type="button"
                  className="btn p sm"
                  onClick={() => confirmParticipation(e.id, dept.id)}
                >
                  {t('Confirm participation')}
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty">{t('No invitations waiting.')}</div>
        )}
      </div>

      <div className="panel">
        <h3>{t('Upcoming events')}</h3>
        {upcoming.length ? (
          upcoming.map((e) => (
            <div
              key={e.id}
              className="row"
              style={{
                justifyContent: 'space-between',
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
              }}
            >
              <span>
                {e.city}, {fmt(e.date)}
              </span>
              <span className={`chip ${e.status === 'Proposed' ? 'w' : ''}`}>{t(e.status)}</span>
            </div>
          ))
        ) : (
          <div className="empty">{t('No upcoming events.')}</div>
        )}
      </div>

    </>
  );
}
