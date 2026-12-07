import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { summarizeDemand } from '../../utils/ai';
import { serviceApi } from '../../utils/api';
import { statusChipClass } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function DeptRequests({
  dept,
  mineReqs,
  summaryRequestId,
  summaryHandledId,
  onSummarize,
  onSummaryHandled,
}) {
  const { state, apiMode, planSelectedCities, setRequestStatus, t, tWord } = useApp();
  const [selectedCities, setSelectedCities] = useState(() => new Set());
  const [aiSummary, setAiSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  const summaryRows =
    !apiMode && summaryRequestId ? summarizeDemand(dept.id, state.reqs) : null;
  const recentReqs = [...mineReqs].sort((a, b) => b.t - a.t);

  const fetchAiSummary = useCallback(async () => {
    setSummaryError('');
    setAiSummary(null);
    setSummarizing(true);
    try {
      setAiSummary(await serviceApi.summarizeRequests());
    } catch (error) {
      setSummaryError(error.message || t('Unable to summarize requests.'));
    } finally {
      setSummarizing(false);
    }
  }, [t]);

  const handleSummarize = () => {
    if (apiMode) fetchAiSummary();
    else onSummarize();
  };

  useEffect(() => {
    if (apiMode && summaryRequestId > summaryHandledId) {
      fetchAiSummary();
      onSummaryHandled(summaryRequestId);
    }
  }, [
    apiMode,
    fetchAiSummary,
    onSummaryHandled,
    summaryHandledId,
    summaryRequestId,
  ]);

  const toggleCity = (city, checked) => {
    setSelectedCities((prev) => {
      const next = new Set(prev);
      if (checked) next.add(city);
      else next.delete(city);
      return next;
    });
  };

  const handlePlan = () => {
    planSelectedCities(dept.id, [...selectedCities]);
    setSelectedCities(new Set());
  };

  return (
    <>
      <PageHeader
        title="Citizen requests"
        subtitle={
          apiMode
            ? 'All requests assigned to your service are listed here. Use Summarize with AI for an overall demand summary.'
            : 'Requests sent to your department once a city is selected. Press Summarize with AI to see where the demand is.'
        }
      />

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3 style={{ margin: 0 }}>{t('AI summary of citizen demand')}</h3>
          <button
            type="button"
            className="btn p"
            onClick={handleSummarize}
            disabled={summarizing}
          >
            {summarizing ? t('Summarizing...') : t('Summarize with AI')}
          </button>
        </div>

        {summaryError && (
          <p role="alert" style={{ color: 'var(--red)' }}>
            {summaryError}
          </p>
        )}
        {apiMode && aiSummary && (
          <div>
            <p>
              <b>{t('Total requests')}: {aiSummary.total_requests}</b>
            </p>
            <p>
              {t('Languages')}:{' '}
              {Object.entries(aiSummary.language_counts)
                .map(([language, count]) => `${t(language)}: ${count}`)
                .join(' · ')}
            </p>
            <p>{aiSummary.overview}</p>
            {aiSummary.top_request_topics.length > 0 && (
              <>
                <b>{t('Most common request topics')}</b>
                <ul>
                  {aiSummary.top_request_topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {summaryRows &&
          (summaryRows.length ? (
            <>
              <p style={{ color: 'var(--mut)', fontSize: '13px' }}>
                {t('Tick the cities you want to plan, then press Plan with AI.')}
              </p>
              {summaryRows.map((row) => (
                <label
                  key={row.city}
                  className="cc"
                  style={{ alignItems: 'flex-start', marginBottom: '8px' }}
                >
                  <input
                    type="checkbox"
                    className="cchk"
                    checked={selectedCities.has(row.city)}
                    onChange={(e) => toggleCity(row.city, e.target.checked)}
                  />
                  <div>
                    <b>{t(`${row.city}: ${row.n} citizens`)}</b>
                    <p style={{ margin: '2px 0 0' }}>{row.words.map(tWord).join(', ')}</p>
                  </div>
                </label>
              ))}
              <button type="button" className="btn p" onClick={handlePlan}>
                {t('Plan with AI')}
              </button>
            </>
          ) : (
            <div className="empty">{t('No requests are waiting for an event.')}</div>
          ))}
      </div>

      <div className="panel">
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>{t('Citizen')}</th>
                <th>{t('City')}</th>
                <th>{t('Request')}</th>
                <th>{t('Submitted at')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {recentReqs.length ? (
                recentReqs.map((r) => {
                  const citizen = state.citizens.find((x) => x.id === r.cid) || {};
                  const ev = state.events.find((x) => x.id === r.eid);
                  return (
                    <tr key={r.id}>
                      <td>{citizen.name || '\u2013'}</td>
                      <td>{r.city}</td>
                      <td style={{ maxWidth: '320px' }}>
                        {r.text}
                        {(r.files || []).map((f, idx) => (
                          <React.Fragment key={idx}>
                            {' '}
                            <span className="chip g">{f.name}</span>
                          </React.Fragment>
                        ))}
                      </td>
                      <td>
                        {r.submitted_at || r.t
                          ? new Date(r.submitted_at || r.t).toLocaleString()
                          : '\u2013'}
                      </td>
                      <td>
                        <span className={`chip ${statusChipClass(r.status)}`}>{t(r.status)}</span>
                        {ev && ev.status === 'Completed' && (
                          <>
                            {' '}
                            {r.status === 'Follow-up' ? (
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => setRequestStatus(r.id, 'Completed')}
                              >
                                {t('Mark done')}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => setRequestStatus(r.id, 'Follow-up')}
                              >
                                {t('Needs follow-up')}
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="empty">
                    {t('No requests yet.')}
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
