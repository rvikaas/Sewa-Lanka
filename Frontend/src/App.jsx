import React, { useEffect } from 'react';
import AdminPortal from './components/admin/AdminPortal';
import LoginPage from './components/auth/LoginPage';
import CitizenPortal from './components/citizen/CitizenPortal';
import NovexaBadge from './components/common/NovexaBadge';
import ThemeToggle from './components/common/ThemeToggle';
import Toast from './components/common/Toast';
import DepartmentPortal from './components/department/DepartmentPortal';
import Home from './components/home/Home';
import { AppProvider, useApp } from './context/AppContext';

function AppRouter() {
  const { sess, adminDeptId, deptById, currentCitizen, logout, backToAdmin } = useApp();

  const missingDept = sess?.role === 'dept' && !deptById(sess.id);
  const missingAdminDept = sess?.role === 'admin' && adminDeptId && !deptById(adminDeptId);
  const missingCitizen = sess?.role === 'user' && !currentCitizen;

  useEffect(() => {
    if (missingDept || missingCitizen) {
      logout();
    } else if (missingAdminDept) {
      backToAdmin();
    }
  }, [backToAdmin, logout, missingAdminDept, missingCitizen, missingDept]);

  const path = typeof window !== 'undefined' ? window.location.pathname : '/';

  let view;
  if (path === '/') {
    view = <Home />;
  } else if (sess?.role === 'admin' && (path === '/login' || path === '/admin')) {
    view = adminDeptId && !missingAdminDept ? (
      <DepartmentPortal deptId={adminDeptId} asAdmin />
    ) : (
      <AdminPortal />
    );
  } else if (sess?.role === 'user' && currentCitizen && (path === '/login' || path === '/citizen')) {
    view = <CitizenPortal citizen={currentCitizen} />;
  } else if (sess?.role === 'dept' && !missingDept && (path === '/login' || path === '/admin' || path === '/service')) {
    view = <DepartmentPortal deptId={sess.id} asAdmin={false} />;
  } else {
    view = <LoginPage />;
  }

  return (
    <>
      {view}
      <ThemeToggle />
      <NovexaBadge />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
