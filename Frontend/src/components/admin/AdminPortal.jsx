import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import CalendarGrid from '../common/CalendarGrid';
import PageHeader from '../common/PageHeader';
import SidebarShell from '../common/SidebarShell';
import Spinner from '../common/Spinner';
import AdminSummary from './AdminSummary';
import CampaignLocation from './CampaignLocation';
import DepartmentsTable from './DepartmentsTable';

const ADMIN_NAV = [
  ['sum', 'Summary'],
  ['loc', 'Campaign location'],
  ['cal', 'Calendar'],
  ['dep', 'Departments & logins'],
];

export default function AdminPortal() {
  const { state, apiMode, backendData, tabA, setTabA, t } = useApp();
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const services = state.depts || [];
  const selectedService =
    services.find((service) => service.id === selectedServiceId) || services[0];
  const serviceEvents = selectedService
    ? state.events.filter((event) => event.depts.some((service) => service.id === selectedService.id))
    : [];

  return (
    <SidebarShell
      title="SewaLanka - Government of Sri Lanka"
      subtitle="SewaLanka – Administrator"
      navItems={ADMIN_NAV}
      activeTab={tabA}
      onTabChange={setTabA}
    >
      {apiMode && backendData.loading && !backendData.loaded ? (
        <Spinner label={t('Loading data...')} />
      ) : (
        <>
          {tabA === 'sum' && <AdminSummary />}
          {tabA === 'loc' && <CampaignLocation />}
          {tabA === 'cal' && (
            <>
              <PageHeader title="Calendar" subtitle="Select a service to review its availability." />
              <div className="panel">
                <label htmlFor="admin-calendar-service">{t('Service')}</label>
                <select
                  id="admin-calendar-service"
                  value={selectedService?.id || ''}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  disabled={!services.length}
                >
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedService ? (
                <CalendarGrid
                  events={serviceEvents}
                  unavailableDays={selectedService.off || []}
                  availabilityServiceId={selectedService.id}
                />
              ) : (
                <div className="panel empty">{t('No services available.')}</div>
              )}
            </>
          )}
          {tabA === 'dep' && <DepartmentsTable />}
        </>
      )}
    </SidebarShell>
  );
}
