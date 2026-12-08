import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { summarizeDemand } from '../../utils/ai';
import { serviceApi } from '../../utils/api';
import { fmtDateTime, statusChipClass } from '../../utils/helpers';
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
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [aiSummary, setAiSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  const districts = [...new Set(mineReqs.map((request) => request.district).filter(Boolean))].sort();
  const filteredReqs = selectedDistrict
    ? mineReqs.filter((request) => request.district === selectedDistrict)
    : mineReqs;
  const summaryRows =
    !apiMode && summaryRequestId
      ? summarizeDemand(
          dept.id,
          state.reqs.filter((request) => !selectedDistrict || request.district === selectedDistrict)
        )
      : null;
  const recentReqs = [...filteredReqs].sort((a, b) => b.t - a.t);

  const fetchAiSummary = useCallback(async () => {
    setSummaryError('');
    setAiSummary(null);
    setSummarizing(true);
    try {
      const data = await serviceApi.summarizeRequests(selectedDistrict);
      setAiSummary({ district: selectedDistrict, data });
    } catch (error) {
      setSummaryError(error.message || t('Unable to summarize requests.'));
    } finally {
      setSummarizing(false);
    }
  }, [selectedDistrict, t]);

  useEffect(() => {
    setAiSummary(null);
  }, [selectedDistrict]);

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
            ? 'Filter your assigned requests by district. The AI summary uses the same filter.'
            : 'Requests sent to your department once a city is selected. Press Summarize with AI to see where the demand is.'
        }
      />

      <div className="panel">
        <div className="row" style={{ marginBottom: '10px' }}>
          <label htmlFor="request-district" style={{ margin: 0 }}>
            {t('District')}
          </label>
          <select
            id="request-district"
            value={selectedDistrict}
            onChange={(event) => setSelectedDistrict(event.target.value)}
            style={{ maxWidth: '280px' }}
          >
            <option value="">{t('All districts')}</option>
            {districts.map((district) => (
              <option key={district} value={district}>{district}</option>
            ))}
          </select>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3 style={{ margin: 0 }}>
            {t('AI summary of citizen demand')}
            {selectedDistrict ? ` · ${selectedDistrict}` : ''}
          </h3>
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
        {apiMode && aiSummary?.district === selectedDistrict && (
          <div>
            <p>
              <b>{t('Total requests')}: {aiSummary.data.total_requests}</b>
            </p>
            <p>
              {t('Languages')}:{' '}
              {Object.entries(aiSummary.data.language_counts)
                .map(([language, count]) => `${t(language)}: ${count}`)
                .join(' · ')}
            </p>
            <p>{aiSummary.data.overview}</p>
            {aiSummary.data.top_request_topics.length > 0 && (
              <>
                <b>{t('Most common request topics')}</b>
                <ul>
                  {aiSummary.data.top_request_topics.map((topic) => (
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
                <th>{t('Location')}</th>
                <th>{t('Language')}</th>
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
                      <td>{r.citizenName || citizen.name || '\u2013'}</td>
                      <td>{[r.city, r.district].filter(Boolean).join(', ') || '\u2013'}</td>
                      <td>
                        {t(
                          r.lang === 'si' ? 'Sinhala' :
                          r.lang === 'ta' ? 'Tamil' :
                          r.lang === 'en' ? 'English' :
                          r.lang || 'Other'
                        )}
                      </td>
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
                          ? fmtDateTime(r.submitted_at || r.t)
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
                  <td colSpan={6} className="empty">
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
