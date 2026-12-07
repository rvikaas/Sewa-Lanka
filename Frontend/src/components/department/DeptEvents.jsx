import React from 'react';
import { useApp } from '../../context/AppContext';
import PageHeader from '../common/PageHeader';
import EventCard from './EventCard';

export default function DeptEvents({ dept, deptEvents }) {
  const { t } = useApp();
  const ordered = deptEvents.slice().reverse();

  return (
    <>
      <PageHeader
        title="Mobile events"
        subtitle="Review events assigned to your service and accept or reject them. Scheduling is no earlier than 14 days after the submission deadline."
      />

      {ordered.length ? (
        ordered.map((ev) => <EventCard key={ev.id} event={ev} dept={dept} />)
      ) : (
        <div className="panel empty">{t('No events yet.')}</div>
      )}
    </>
  );
}
