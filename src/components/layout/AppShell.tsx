import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import './AppShell.css';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/appointments': 'Appointments',
  '/patients': 'Patients',
  '/pos': 'POS / Checkout',
  '/packages': 'Packages & Memberships',
  '/inventory': 'Inventory',
  '/reports': 'Reports',
};

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const title = pathname.startsWith('/patients/')
    ? 'Patient Profile'
    : ROUTE_TITLES[pathname] ?? 'Refine Aesthetics';

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-column">
        <Header title={title} onOpenMenu={() => setSidebarOpen(true)} />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
