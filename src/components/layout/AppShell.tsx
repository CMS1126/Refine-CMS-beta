import { BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { services } from '../../services';
import type { Appointment, StaffMember } from '../../types/clinic';
import { formatDateDdMmYyyy, getTodayIso } from '../../utils/format';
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

function getTomorrowIso(): string {
  const [y, m, d] = getTodayIso().split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tomorrowApts, setTomorrowApts] = useState<Appointment[]>([]);
  const [staffMap, setStaffMap] = useState<Record<string, StaffMember>>({});
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const loadTomorrow = async () => {
      const tomorrowIso = getTomorrowIso();
      const [apts, staff] = await Promise.all([
        services.appointments.listByDate(tomorrowIso),
        services.staff.listActive(),
      ]);
      setTomorrowApts(
        apts.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
      );
      setStaffMap(Object.fromEntries(staff.map((s) => [s.id, s])));
    };
    void loadTomorrow();
    const onUpdated = () => void loadTomorrow();
    window.addEventListener('appointments-updated', onUpdated);
    const timer = window.setInterval(onUpdated, 60000);
    return () => {
      window.removeEventListener('appointments-updated', onUpdated);
      window.clearInterval(timer);
    };
  }, []);

  let title = ROUTE_TITLES[pathname] ?? 'Refine Aesthetics';
  if (pathname.startsWith('/patient/')) title = 'Patient Details';
  else if (pathname.startsWith('/inventory-management/')) title = 'Product Details';
  else if (pathname.startsWith('/subscription/checkout/')) title = 'Subscription Checkout';
  else if (pathname.startsWith('/staff/') && pathname.endsWith('/performance')) {
    title = 'Staff Performance';
  }

  const tomorrowDateDisplay = formatDateDdMmYyyy(getTomorrowIso());

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-column">
        <Header title={title} onOpenMenu={() => setSidebarOpen(true)} />
        {tomorrowApts.length > 0 && (
          <div
            className="appt-ticker-bar no-print"
            role="button"
            tabIndex={0}
            onClick={() => navigate('/appointments')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') navigate('/appointments');
            }}
            title="Click to view Appointments Calendar"
          >
            <div className="appt-ticker-label">
              <BellRing size={13} />
              <span>
                Tomorrow ({tomorrowDateDisplay}) · {tomorrowApts.length} Upcoming
              </span>
            </div>
            <div className="appt-ticker-track">
              <div className="appt-ticker-content">
                {tomorrowApts.map((a) => {
                  const doc = a.providerId ? staffMap[a.providerId]?.name : undefined;
                  return (
                    <span key={a.id} className="appt-ticker-item">
                      <span className="mono">{a.time}</span>
                      <span>{a.patientName}</span>
                      {doc && <span style={{ opacity: 0.8 }}>({doc})</span>}
                      {a.notes && <span style={{ fontStyle: 'italic', opacity: 0.85 }}>— "{a.notes}"</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
