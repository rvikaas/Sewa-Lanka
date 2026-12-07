import React from 'react';
import { useApp } from '../../context/AppContext';
import { fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function AdminSummary() {
  const { state, apiMode, backendData, t } = useApp();
  const { reqs, feedback, depts, campaigns, events } = state;

  const avg = feedback.length
    ? (feedback.reduce((a, x) => a + x.rating, 0) / feedback.length).toFixed(1)
    : '\u2013';

  const upcoming = [...events]
    .filter((e) => e.status !== 'Completed')
    .sort((a, b) => a.date.localeCompare(b.date));

  const stats = [
    [depts.filter((d) => d.active).length, 'active departments'],
    [campaigns.filter((c) => c.status === 'Open').length, 'open campaigns'],
    [reqs.length, 'citizen requests'],
    [reqs.filter((r) => r.status === 'Pending').length, 'awaiting an event'],
    [events.filter((e) => e.status === 'Confirmed').length, 'confirmed events'],
    [events.filter((e) => e.status === 'Completed').length, 'completed events'],
    [avg, 'average rating'],
    [feedback.length, 'feedback submitted'],
  ];

  const topDepts = depts
    .map((d) => ({
      d,
      n: reqs.filter((r) => r.deptId === d.id).length,
      e: events.filter((ev) => ev.depts.some((x) => x.id === d.id)).length,
    }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);

  const recentFeedback = apiMode ? feedback.slice(0, 5) : feedback.slice(-5).reverse();

  return (
    <>
      <PageHeader
        title="Project summary"
        subtitle="All departments, requests and mobile events in one view."
      />

      <div className="strip">
        {stats.map(([val, label]) => (
          <div key={label}>
            <b>{val}</b>
            <span>{t(label)}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>{t('Upcoming events')}</h3>
        {upcoming.length ? (
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>{t('Date')}</th>
                  <th>{t('City')}</th>
                  <th>{t('Departments')}</th>
                  <th>{t('Status')}</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((e) => (
                  <tr key={e.id}>
                    <td>{fmt(e.date)}</td>
                    <td>{e.city}</td>
                    <td>{e.depts.length}</td>
                    <td>
                      <span className={`chip ${e.status === 'Proposed' ? 'w' : ''}`}>
                        {t(e.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">{t('No upcoming events.')}</div>
        )}
      </div>

      <div className="panel">
        <h3>{t('Citizen feedback')}</h3>
        {recentFeedback.length ? (
          recentFeedback.map((f) => {
            const ev = events.find((x) => x.id === f.eid) || { city: '' };
            return (
              <p key={f.id} style={{ margin: '6px 0' }}>
                <span style={{ color: 'var(--sun)' }}>
                  {'\u2605'.repeat(f.rating)}
                  {'\u2606'.repeat(5 - f.rating)}
                </span>{' '}
                {f.comment} <span className="chip g">{ev.city}</span>
              </p>
            );
          })
        ) : (
          <div className="empty">{t('No feedback yet.')}</div>
        )}
      </div>

      <div className="panel">
        <h3>{t('Departments at a glance')}</h3>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>{t('Department')}</th>
                <th>{t('Requests')}</th>
                <th>{t('Events')}</th>
              </tr>
            </thead>
            <tbody>
              {topDepts.map((x) => (
                <tr key={x.d.id}>
                  <td>{x.d.name}</td>
                  <td>{x.n}</td>
                  <td>{x.e}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {apiMode && (
        <div className="panel">
          <h3>{t('Service availability')}</h3>
          {backendData.availability.length ? (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>{t('Service')}</th>
                    <th>{t('Start')}</th>
                    <th>{t('End')}</th>
                    <th>{t('Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {backendData.availability.map((a) => (
                    <tr key={a.availability_id}>
                      <td>{a.service_name}</td>
                      <td>{new Date(a.start_datetime).toLocaleString()}</td>
                      <td>{new Date(a.end_datetime).toLocaleString()}</td>
                      <td>
                        <span className="chip">{a.availability_status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">{t('No availability slots submitted yet.')}</div>
          )}
        </div>
      )}
    </>
  );
}
