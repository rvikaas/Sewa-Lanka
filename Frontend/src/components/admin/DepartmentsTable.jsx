import React from 'react';
import { useApp } from '../../context/AppContext';
import PageHeader from '../common/PageHeader';

export default function DepartmentsTable() {
  const { state, t } = useApp();

  return (
    <>
      <PageHeader title="Departments & logins" subtitle="Services and their current status." />

      <div className="panel">
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>{t('Service')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.depts.length ? (
                state.depts.map((service) => (
                  <tr key={service.id}>
                    <td>{service.name}</td>
                    <td>
                      <span className={`chip ${service.active ? '' : 'g'}`}>
                        {t(service.active ? 'Active' : 'Off')}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={2} className="empty">{t('No services available.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
