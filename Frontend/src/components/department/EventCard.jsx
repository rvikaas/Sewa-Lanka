import React from 'react';
import { useApp } from '../../context/AppContext';
import { fmt } from '../../utils/helpers';

function dateAfterDeadline(deadline, days) {
  const date = new Date(new Date(deadline).getTime() + days * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export default function EventCard({ event, dept }) {
  const {
    apiMode,
    deptName,
    updateEventField,
    updateEventOfficers,
    sendEventNotice,
    completeEvent,
    confirmParticipation,
    rejectParticipation,
    pendingActions,
    t,
  } = useApp();

  const isOrganizer = !apiMode && event.by === dept.id;
  const editable = isOrganizer && event.status === 'Proposed';
  const myRow = event.depts.find((x) => x.id === dept.id);
  const canRespondApi =
    apiMode &&
    event.backendStatus === 'draft' &&
    event.schedulingStatus === 'awaiting_service_confirmation' &&
    event.serviceConfirmationStatus === 'pending';
  const earliestDate = event.submission_deadline
    ? dateAfterDeadline(event.submission_deadline, 14)
    : '';

  return (
    <div className={`ev ${event.status === 'Proposed' ? 'prop' : ''}`}>
      <header>
        <div>
          <h3 style={{ fontSize: '19px' }}>
            {event.event_name ? `${event.event_name} — ${event.city}` : event.city}
          </h3>
          {editable ? (
            <>
              <div className="row" style={{ marginTop: '6px' }}>
                <input
                  type="date"
                  aria-label={t('Date')}
                  style={{ width: 'auto' }}
                  value={event.date}
                  onChange={(e) => updateEventField(event.id, 'date', e.target.value)}
                />
                <input
                  type="time"
                  aria-label={t('Start')}
                  style={{ width: 'auto' }}
                  value={event.start}
                  onChange={(e) => updateEventField(event.id, 'start', e.target.value)}
                />
                <input
                  type="time"
                  aria-label={t('End')}
                  style={{ width: 'auto' }}
                  value={event.end}
                  onChange={(e) => updateEventField(event.id, 'end', e.target.value)}
                />
              </div>
              <input
                aria-label={t('Venue')}
                placeholder={t('Enter the venue')}
                style={{ marginTop: '6px' }}
                value={event.venue}
                onChange={(e) => updateEventField(event.id, 'venue', e.target.value)}
              />
            </>
          ) : (
            <>
              {event.submission_deadline && (
                <div style={{ color: 'var(--mut)' }}>
                  {t('Request deadline')}: {fmt(event.submission_deadline)}
                </div>
              )}
              {event.start_datetime ? (
                <div>
                  {fmt(event.date)}, {event.start} {'\u2013'} {event.end}
                </div>
              ) : (
                <div>
                  {t('Date pending')}
                  {earliestDate && ` \u00b7 ${t('Not before')} ${fmt(earliestDate)}`}
                </div>
              )}
              <div style={{ color: 'var(--mut)' }}>{event.venue || ''}</div>
              {apiMode && event.schedulingStatus && (
                <div style={{ color: 'var(--mut)' }}>
                  {t(
                    event.schedulingStatus === 'collecting_requests'
                      ? 'Collecting requests until deadline'
                      : event.schedulingStatus === 'awaiting_availability'
                        ? 'Finding shared availability'
                        : event.schedulingStatus === 'awaiting_service_confirmation'
                          ? 'Awaiting service confirmation'
                          : event.schedulingStatus === 'action_required'
                            ? 'Admin action required'
                            : event.schedulingStatus === 'confirmed'
                              ? 'Schedule confirmed'
                              : event.schedulingStatus
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="row">
          <span
            className={`chip ${
              event.status === 'Proposed' ? 'w' : event.status === 'Completed' ? 'g' : ''
            }`}
          >
            {t(event.status)}
          </span>
          {isOrganizer && event.status === 'Proposed' && (
            <button
              type="button"
              className="btn p sm"
              onClick={() => sendEventNotice(event.id)}
            >
              {t('Send notice to citizens')}
            </button>
          )}
          {isOrganizer && event.status === 'Confirmed' && (
            <button
              type="button"
              className="btn sm"
              onClick={() => completeEvent(event.id)}
            >
              {t('Mark completed')}
            </button>
          )}
          {!isOrganizer && myRow && myRow.confirm === 'Invited' && (
            <button
              type="button"
              className="btn p sm"
              onClick={() => confirmParticipation(event.id, dept.id)}
            >
              {t('Confirm participation')}
            </button>
          )}
          {canRespondApi && (
            <>
              <button
                type="button"
                className="btn p sm"
                onClick={() => confirmParticipation(event.id, dept.id)}
                disabled={
                  pendingActions[`eventAccept:${event.id}`] ||
                  pendingActions[`eventReject:${event.id}`]
                }
              >
                {pendingActions[`eventAccept:${event.id}`]
                  ? t('Accepting...')
                  : t('Accept')}
              </button>
              <button
                type="button"
                className="btn sm d"
                onClick={() => rejectParticipation(event.id)}
                disabled={
                  pendingActions[`eventAccept:${event.id}`] ||
                  pendingActions[`eventReject:${event.id}`]
                }
              >
                {pendingActions[`eventReject:${event.id}`]
                  ? t('Rejecting...')
                  : t('Reject')}
              </button>
            </>
          )}
          {apiMode &&
            !canRespondApi &&
            event.serviceConfirmationStatus && (
              <span className="chip">
                {t(
                  event.serviceConfirmationStatus === 'accepted'
                    ? 'Accepted'
                    : event.serviceConfirmationStatus === 'rejected'
                      ? 'Rejected'
                      : event.serviceConfirmationStatus === 'pending'
                        ? 'Awaiting date confirmation'
                        : 'Awaiting schedule'
                )}
              </span>
            )}
        </div>
      </header>

      {event.depts.length > 0 && (
        <div className="tw">
        <table>
          <thead>
            <tr>
              <th>{t('Department')}</th>
              <th>{t('Requests')}</th>
              <th>{t('Sinhala officers')}</th>
              <th>{t('Tamil officers')}</th>
              <th>{t('Status')}</th>
            </tr>
          </thead>
          <tbody>
            {event.depts.map((x) => {
              const canEditRow = x.id === dept.id && event.status !== 'Completed';
              return (
                <tr key={x.id}>
                  <td>{deptName(x.id)}</td>
                  <td>{x.demand}</td>
                  <td>
                    {canEditRow ? (
                      <input
                        type="number"
                        min="0"
                        aria-label={t('Sinhala officers')}
                        style={{ width: '70px' }}
                        value={x.sinhala}
                        onChange={(e) =>
                          updateEventOfficers(event.id, x.id, 'sinhala', e.target.value)
                        }
                      />
                    ) : (
                      x.sinhala
                    )}
                  </td>
                  <td>
                    {canEditRow ? (
                      <input
                        type="number"
                        min="0"
                        aria-label={t('Tamil officers')}
                        style={{ width: '70px' }}
                        value={x.tamil}
                        onChange={(e) =>
                          updateEventOfficers(event.id, x.id, 'tamil', e.target.value)
                        }
                      />
                    ) : (
                      x.tamil
                    )}
                  </td>
                  <td>
                    <span className={`chip ${x.confirm === 'Invited' ? 'w' : ''}`}>
                      {t(x.confirm)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
