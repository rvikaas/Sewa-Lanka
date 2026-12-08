import React from 'react';
import { useApp } from '../../context/AppContext';
import { fmt, statusChipClass } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function CitizenRequests({ citizen }) {
  const { state, apiMode, deleteCitizenRequest, deptName, pendingActions, t, tWord } = useApp();

  const myReqs = state.reqs
    .filter((r) => r.cid === citizen.id)
    .sort((a, b) => b.t - a.t);

  return (
    <>
      <PageHeader title="My requests" />

      <div className="panel">
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>{t('Request')}</th>
                <th>{t('Problem')}</th>
                <th>{t('City')}</th>
                <th>{t('Department')}</th>
                <th>{t('Status')}</th>
                {apiMode && <th />}
              </tr>
            </thead>
            <tbody>
              {myReqs.length ? (
                myReqs.map((r) => {
                  const ev = state.events.find((x) => x.id === r.eid);
                  const audioFiles = (r.files || []).filter((file) =>
                    file.type?.startsWith('audio/')
                  );
                  return (
                    <tr key={r.id}>
                      <td style={{ maxWidth: '300px' }}>
                        {r.text}
                        {audioFiles.map((f, idx) => (
                          <React.Fragment key={idx}>
                            {' '}
                            <span className="chip g">{f.name}</span>
                          </React.Fragment>
                        ))}
                      </td>
                      <td>
                        <span className="chip">{tWord(r.word)}</span>
                      </td>
                      <td>{r.city}</td>
                      <td>{r.serviceName || deptName(r.deptId)}</td>
                      <td>
                        <span className={`chip ${statusChipClass(r.status)}`}>{t(r.status)}</span>
                        <br />
                        <small style={{ color: 'var(--mut)' }}>
                          {r.status === 'Pending'
                            ? t(
                                r.sent
                                  ? 'Sent to department'
                                  : 'Waiting for your city to be selected'
                              )
                            : ev
                            ? fmt(ev.date)
                            : ''}
                        </small>
                      </td>
                      {apiMode && (
                        <td>
                          <button
                            type="button"
                            className="btn sm d"
                            onClick={() => deleteCitizenRequest(r.id)}
                            disabled={pendingActions[`deleteRequest:${r.id}`]}
                          >
                            {pendingActions[`deleteRequest:${r.id}`] ? <span className="loading-inline"><span className="spinner small" aria-hidden="true" />{t('Deleting...')}</span> : t('Delete')}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={apiMode ? 6 : 5} className="empty">
                    {t('You have not sent a request yet. Start in Chat.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
