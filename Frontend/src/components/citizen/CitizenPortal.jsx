import React from 'react';
import { useApp } from '../../context/AppContext';
import PageHeader from '../common/PageHeader';
import SidebarShell from '../common/SidebarShell';
import Spinner from '../common/Spinner';
import CitizenChat from './CitizenChat';
import CitizenProfile from './CitizenProfile';
import CitizenRequests from './CitizenRequests';
import EventsNearMe from './EventsNearMe';

const CITIZEN_NAV = [
  ['chat', 'Chat'],
  ['mine', 'My requests'],
  ['evt', 'Events near me'],
  ['pf', 'Profile'],
];

export default function CitizenPortal({ citizen }) {
  const { apiMode, backendData, tabU, setTabU, t } = useApp();

  return (
    <SidebarShell
      title="SewaLanka - Government of Sri Lanka"
      subtitle="SewaLanka – Citizen portal"
      navItems={CITIZEN_NAV}
      activeTab={tabU}
      onTabChange={setTabU}
    >
      {apiMode && backendData.loading && !backendData.loaded ? (
        <Spinner label={t('Loading data...')} />
      ) : (
        <>
          {tabU === 'chat' && <CitizenChat citizen={citizen} />}
          {tabU === 'mine' && <CitizenRequests citizen={citizen} />}
          {tabU === 'evt' && <EventsNearMe citizen={citizen} />}
          {tabU === 'pf' && (
            <>
              <PageHeader title="Profile" />
              <CitizenProfile key={citizen.id} citizen={citizen} />
            </>
          )}
        </>
      )}
    </SidebarShell>
  );
}
