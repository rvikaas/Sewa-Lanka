import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import CalendarGrid from '../common/CalendarGrid';
import PageHeader from '../common/PageHeader';
import SidebarShell from '../common/SidebarShell';
import Spinner from '../common/Spinner';
import DeptAnnouncements from './DeptAnnouncements';
import DeptEvents from './DeptEvents';
import DeptOverview from './DeptOverview';
import DeptRequests from './DeptRequests';

const DEPT_NAV = [
  ['ov', 'Overview'],
  ['rq', 'Citizen requests'],
  ['ev', 'Mobile events'],
  ['cal', 'Calendar'],
  ['an', 'Announcements'],
];

export default function DepartmentPortal({ deptId, asAdmin }) {
  const { state, apiMode, backendData, deptById, tabD, setTabD, backToAdmin, t } = useApp();
  const [summaryRequestId, setSummaryRequestId] = useState(0);
  const [summaryHandledId, setSummaryHandledId] = useState(0);

  const dept = deptById(deptId);
  if (!dept) return null;

  const mineReqs = apiMode
    ? state.reqs
    : state.reqs.filter((r) => r.deptId === dept.id && r.sent);
  const deptEvents = (
    apiMode
      ? state.events
      : state.events.filter((e) => e.depts.some((x) => x.id === dept.id))
  )
    .slice()
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const openSummary = () => {
    setSummaryRequestId((prev) => prev + 1);
    setTabD('rq');
  };

  return (
    <SidebarShell
      title={dept.name}
      subtitle="SewaLanka – Department officer"
      navItems={DEPT_NAV}
      activeTab={tabD}
      onTabChange={setTabD}
    >
      {apiMode && backendData.loading && !backendData.loaded ? (
        <Spinner label={t('Loading data...')} />
      ) : (
      <>
      {asAdmin && (
        <div className="banner">
          <span>{t(`Viewing the ${dept.name} portal as admin.`)}</span>
          <button type="button" className="btn sm" onClick={backToAdmin}>
            {t('Back to dashboard')}
          </button>
        </div>
      )}

      {tabD === 'ov' && (
        <DeptOverview
          dept={dept}
          mineReqs={mineReqs}
          deptEvents={deptEvents}
          onSummarize={openSummary}
        />
      )}
      {tabD === 'rq' && (
        <DeptRequests
          dept={dept}
          mineReqs={mineReqs}
          summaryRequestId={summaryRequestId}
          summaryHandledId={summaryHandledId}
          onSummarize={() => setSummaryRequestId((prev) => prev + 1)}
          onSummaryHandled={setSummaryHandledId}
        />
      )}
      {tabD === 'ev' && <DeptEvents dept={dept} deptEvents={deptEvents} />}
      {tabD === 'cal' && (
        <>
          <PageHeader
            title="Calendar"
            subtitle="Set your availability for the month. Weekends and public holidays are unavailable by default."
          />
          <CalendarGrid events={deptEvents} unavailableDays={dept.off} deptId={dept.id} />
        </>
      )}
      {tabD === 'an' && <DeptAnnouncements deptEvents={deptEvents} />}
      </>
      )}
    </SidebarShell>
  );
}
