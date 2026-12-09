import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { addDays, fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function CampaignLocation() {
  const {
    state,
    apiMode,
    activeCampaignOf,
    startCampaigns,
    closeCampaign,
    deleteEvent,
    pendingActions,
    t,
  } = useApp();
  const [deadline, setDeadline] = useState(() => addDays(7));
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [openDistricts, setOpenDistricts] = useState({});
  const [selectedCities, setSelectedCities] = useState(() => new Set());

  const activeCampaigns = state.campaigns.filter((c) => c.status === 'Open');

  const toggleDistrict = (d) => {
    setOpenDistricts((prev) => ({ ...prev, [d]: !prev[d] }));
  };

  const toggleCity = (city, checked) => {
    setSelectedCities((prev) => {
      const next = new Set(prev);
      if (checked) next.add(city);
      else next.delete(city);
      return next;
    });
  };

  const handleStart = async () => {
    const ok = await startCampaigns([...selectedCities], deadline, { deadlineTime });
    if (ok) {
      setSelectedCities(new Set());
    }
  };

  return (
    <>
      <PageHeader
        title="Campaign location"
        subtitle="Pick a district, open it, and select the locations for the mobile campaign."
      />

      <div className="panel">
        <h3>{t('Choose campaign location')}</h3>
        <div className="row" style={{ marginBottom: '14px' }}>
          <label htmlFor="cdl" style={{ margin: 0 }}>
            {t('Submission deadline')}
          </label>
          <input
            id="cdl"
            type="date"
            style={{ width: 'auto' }}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
          <label htmlFor="cdt" style={{ margin: 0 }}>
            {t('Deadline time')}
          </label>
          <input
            id="cdt"
            type="time"
            style={{ width: 'auto' }}
            value={deadlineTime}
            onChange={(e) => setDeadlineTime(e.target.value)}
          />
        </div>

        {Object.keys(state.districts).map((d) => {
          const isOpen = !!openDistricts[d];
          const openCount = activeCampaigns.filter((c) => c.district === d).length;

          return (
            <div key={d} style={{ marginBottom: '8px' }}>
              <button
                type="button"
                className={`dh ${isOpen ? 'open' : ''}`}
                onClick={() => toggleDistrict(d)}
                aria-expanded={isOpen}
              >
                <span>{d}</span>
                <span className="row">
                  {openCount > 0 && <span className="chip">{openCount}</span>}
                  <span className="arr">{'\u25be'}</span>
                </span>
              </button>

              {isOpen && (
                <div className="cgrid">
                  {state.districts[d].map((c) => {
                    const isOpenCamp = !!activeCampaignOf(c);
                    return (
                      <label key={c} className="cc">
                        <input
                          type="checkbox"
                          checked={selectedCities.has(c)}
                          disabled={isOpenCamp}
                          onChange={(e) => toggleCity(c, e.target.checked)}
                        />
                        <span>{c}</span>
                        {isOpenCamp && <span className="chip">{t('Campaign open')}</span>}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        <div className="row" style={{ justifyContent: 'space-between', marginTop: '14px' }}>
          <span>
            <b id="selcnt">{selectedCities.size}</b> <span>{t('cities selected')}</span>
          </span>
          <button
            type="button"
            className="btn p"
            onClick={handleStart}
            disabled={pendingActions.startCampaigns}
          >
            {pendingActions.startCampaigns ? (
              <span className="loading-inline">
                <span className="spinner small" aria-hidden="true" />
                {t('Starting...')}
              </span>
            ) : (
              t('Start campaign')
            )}
          </button>
        </div>
      </div>

      <div className="panel">
        <h3>{t('Active campaigns')}</h3>
        {activeCampaigns.length ? (
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>{t('City')}</th>
                  <th>{t('District')}</th>
                  <th>{t('Deadline')}</th>
                  <th>{t('Citizens')}</th>
                  <th>{t('Requests')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {activeCampaigns.map((c) => (
                  <tr key={c.id}>
                    <td>{c.city}</td>
                    <td>{c.district}</td>
                    <td>{c.deadline ? fmt(c.deadline) : '\u2013'}</td>
                    <td>{apiMode ? '\u2013' : state.citizens.filter((x) => x.city === c.city).length}</td>
                    <td>{state.reqs.filter((r) => r.city === c.city).length}</td>
                    <td>
                      {apiMode ? (
                        <button
                          type="button"
                          className="btn sm d"
                          onClick={() => deleteEvent(c.id)}
                          disabled={pendingActions[`deleteEvent:${c.id}`]}
                        >
                          {pendingActions[`deleteEvent:${c.id}`]
                            ? t('Deleting...')
                            : t('Delete event')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn sm d"
                          onClick={() => closeCampaign(c.id)}
                        >
                          {t('Close campaign')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">{t('No active campaigns.')}</div>
        )}
      </div>

    </>
  );
}
