import React, { useEffect, useMemo, useState } from 'react';
import { getHoliday } from '../../data/holidays';
import { useApp } from '../../context/AppContext';
import { colomboIso, ymd } from '../../utils/helpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EMPTY_DAYS = [];

export default function CalendarGrid({
  events,
  unavailableDays = EMPTY_DAYS,
  deptId = null,
  availabilityServiceId = null,
}) {
  const {
    apiMode,
    backendData,
    pendingActions,
    replaceServiceAvailability,
    sess,
    cal,
    calGo,
    lang,
    t,
    toggleUnavailableDay,
  } = useApp();
  const { y, m } = cal;
  const first = new Date(y, m, 1);
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayIso = colomboIso(new Date());
  const serviceCalendar = apiMode && sess?.role === 'dept';
  const adminCalendar = apiMode && Boolean(availabilityServiceId);
  const editingAllowed = Boolean(deptId) || serviceCalendar;
  const records = useMemo(
    () =>
      (backendData.availability || []).filter(
        (record) => !availabilityServiceId || record.service_id === availabilityServiceId
      ),
    [availabilityServiceId, backendData.availability]
  );
  const recordsByDate = useMemo(
    () => new Map(records.map((record) => [colomboIso(record.start_datetime), record])),
    [records]
  );
  const [editing, setEditing] = useState(false);
  const [selectedDays, setSelectedDays] = useState(new Set());

  useEffect(() => {
    if (!editing) return;
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const selected = serviceCalendar
      ? new Set(
          records
            .filter(
              (record) =>
                record.availability_status === 'unavailable' &&
                colomboIso(record.start_datetime).slice(0, 7) === monthKey
            )
            .map((record) => colomboIso(record.start_datetime))
        )
      : new Set(
          (unavailableDays || []).filter((dateStr) => dateStr.slice(0, 7) === monthKey)
        );
    setSelectedDays(selected);
  }, [editing, m, records, serviceCalendar, unavailableDays, y]);

  const isFixedUnavailable = (dateStr, dayOfWeek) =>
    [0, 6].includes(dayOfWeek) || Boolean(getHoliday(dateStr));

  const dayCells = Array.from({ length: daysInMonth }, (_, idx) => {
    const dayNum = idx + 1;
    const dateStr = ymd(y, m, dayNum);
    const holiday = getHoliday(dateStr);
    const dayOfWeek = new Date(`${dateStr}T12:00:00+05:30`).getUTCDay();
    const isWeekend = [0, 6].includes(dayOfWeek);
    const fixedUnavailable = isFixedUnavailable(dateStr, dayOfWeek);
    const record = recordsByDate.get(dateStr);
    const isOff = serviceCalendar
      ? fixedUnavailable || (editing ? selectedDays.has(dateStr) : record?.availability_status === 'unavailable')
      : (Boolean(deptId || availabilityServiceId) && fixedUnavailable) ||
        (editing ? selectedDays.has(dateStr) : (unavailableDays || []).includes(dateStr)) ||
        (adminCalendar && record?.availability_status === 'unavailable');
    const isAvail =
      (serviceCalendar &&
        !isOff &&
        (editing || record?.availability_status === 'available' || !record)) ||
      (adminCalendar && !fixedUnavailable && record?.availability_status === 'available');
    const savingAvailability = Boolean(
      pendingActions[`availability:${dateStr}`] || pendingActions.availabilityCalendar
    );
    const clickable =
      !savingAvailability &&
      ((serviceCalendar && editing && !fixedUnavailable) ||
        (deptId &&
          !apiMode &&
          editing &&
          !fixedUnavailable &&
          !events.some((event) => event.date === dateStr)));
    const dayEvents = events.filter((event) => event.date === dateStr);
    const classes = [
      'cd',
      isWeekend ? 'we' : '',
      holiday ? (holiday[0] === 'p' ? 'po' : 'ho') : '',
      isOff ? 'of' : '',
      dateStr === todayIso ? 'td' : '',
      clickable ? 'clickable' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const handleDayClick = () => {
      if (!clickable) return;
      setSelectedDays((prev) => {
        const next = new Set(prev);
        if (next.has(dateStr)) next.delete(dateStr);
        else next.add(dateStr);
        return next;
      });
    };

    return (
      <div
        key={dateStr}
        className={classes}
        onClick={clickable ? handleDayClick : undefined}
        aria-busy={savingAvailability}
        style={clickable ? { cursor: 'pointer' } : undefined}
      >
        <b>{dayNum}</b>
        {holiday && <span className="hn">{t(holiday[1])}</span>}
        {(isOff || fixedUnavailable) && <span className="hn">{t('Unavailable day')}</span>}
        {isAvail && <span className="ec">{t('Available')}</span>}
        {savingAvailability && (
          <span className="hn">
            <span className="spinner small" aria-hidden="true" /> {t('Saving...')}
          </span>
        )}
        {dayEvents.map((event) => (
          <span
            key={event.id}
            className={`ec ${event.status === 'Proposed' ? 'w' : event.status === 'Completed' ? 'g' : ''}`}
            title={event.city}
          >
            {event.city}
          </span>
        ))}
      </div>
    );
  });

  const saveCalendar = async () => {
    if (serviceCalendar) {
      const availability = Array.from({ length: daysInMonth }, (_, idx) => {
        const day = idx + 1;
        const dateStr = ymd(y, m, day);
        const unavailable = isFixedUnavailable(
          dateStr,
          new Date(`${dateStr}T12:00:00+05:30`).getUTCDay()
        ) || selectedDays.has(dateStr);
        return {
          start_datetime: `${dateStr}T09:00:00+05:30`,
          end_datetime: `${dateStr}T10:00:00+05:30`,
          availability_status: unavailable ? 'unavailable' : 'available',
        };
      });
      const saved = await replaceServiceAvailability(availability);
      if (saved) setEditing(false);
      return;
    }

    const initial = new Set(unavailableDays || []);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = ymd(y, m, day);
      if (
        isFixedUnavailable(
          dateStr,
          new Date(`${dateStr}T12:00:00+05:30`).getUTCDay()
        )
      ) continue;
      if (initial.has(dateStr) !== selectedDays.has(dateStr)) {
        toggleUnavailableDay(deptId, dateStr);
      }
    }
    setEditing(false);
  };

  const locale = { si: 'si-LK', ta: 'ta-LK' }[lang] || 'en-GB';
  const monthLabel = first.toLocaleDateString(locale, {
    timeZone: 'Asia/Colombo',
    month: 'long',
    year: 'numeric',
  });
  const leadingBlanks = Array.from({ length: new Date(Date.UTC(y, m, 1)).getUTCDay() }, (_, idx) => (
    <div key={`blank-${idx}`} className="cd x" />
  ));
  const footerNote =
    'Weekends and public holidays are unavailable. Service availability is set for 9:00-10:00 Sri Lanka time.';

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: '12px' }}>
        <h3 style={{ margin: 0 }}>{t(`Sri Lankan calendar: ${monthLabel}`)}</h3>
        <div className="row">
          {editingAllowed && (
            editing ? (
              <>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setEditing(false)}
                  disabled={Boolean(pendingActions.availabilityCalendar)}
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  className="btn p sm"
                  onClick={saveCalendar}
                  disabled={Boolean(pendingActions.availabilityCalendar)}
                >
                  {pendingActions.availabilityCalendar ? t('Saving...') : t('Save calendar')}
                </button>
              </>
            ) : (
              <button type="button" className="btn p sm" onClick={() => setEditing(true)}>
                {t('Set calendar')}
              </button>
            )
          )}
          <button type="button" className="btn sm" onClick={() => calGo(-1)} aria-label={t('Previous month')}>
            {'\u2039'}
          </button>
          <button type="button" className="btn sm" onClick={() => calGo(0)}>
            {t('Today')}
          </button>
          <button type="button" className="btn sm" onClick={() => calGo(1)} aria-label={t('Next month')}>
            {'\u203a'}
          </button>
        </div>
      </div>

      {editing && (
        <p style={{ color: 'var(--mut)', fontSize: '13px' }}>
          {t('Select working days you are unavailable. Weekends and public holidays are locked.')}
        </p>
      )}

      <div className="cg">
        {WEEKDAYS.map((day) => (
          <div key={day} className="ch">{t(day)}</div>
        ))}
        {leadingBlanks}
        {dayCells}
      </div>

      <div className="row lg">
        <span><i style={{ background: 'var(--sun2)', border: '1px solid var(--sun)' }} />{t('Poya day')}</span>
        <span><i style={{ background: 'var(--red2)', border: '1px solid var(--red)' }} />{t('Public holiday')}</span>
        <span><i style={{ background: 'var(--teal)' }} />{t('Scheduled event')}</span>
        <span><i style={{ background: 'var(--sun)' }} />{t('Proposed event')}</span>
        <span><i style={{ background: 'var(--line)' }} />{t('Unavailable day')}</span>
      </div>

      <p style={{ fontSize: '13px', color: 'var(--mut)', margin: '10px 0 0' }}>{t(footerNote)}</p>
    </div>
  );
}
