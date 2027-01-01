import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import './AppShell.css';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard — Patient Directory',
  '/appointments': 'Appointments',
  '/checkout': 'Checkout',
  '/services': 'Services',
  '/inventory': 'Inventory',
  '/inventory-management': 'Inventory Management',
  '/reports': 'Reports',
  '/hr': 'HR',
  '/subscription': 'Subscription',
  '/settings': 'Settings',
};

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  let title = ROUTE_TITLES[pathname] ?? 'Refine Aesthetics';
  if (pathname.startsWith('/patient/')) title = 'Patient Details';
  else if (pathname.startsWith('/inventory-management/')) title = 'Product Details';
  else if (pathname.startsWith('/subscription/checkout/')) title = 'Subscription Checkout';
  else if (pathname.startsWith('/staff/') && pathname.endsWith('/performance')) {
    title = 'Staff Performance';
  }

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
