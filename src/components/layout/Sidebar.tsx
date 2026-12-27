import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Package,
  Settings,
  Sparkles,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/checkout', label: 'Checkout', icon: CreditCard },
  { to: '/services', label: 'Services', icon: Sparkles },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/inventory-management', label: 'Inventory Mgmt', icon: ClipboardList },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useLanguage();
  return (
    <>
      <div
        className={`sidebar-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">R</div>
          <div className="brand-text">
            <span className="brand-name">Refine Aesthetics</span>
            <span className="brand-sub">{t('Clinic OS · Internal')}</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">{t('Menu')}</div>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={16} strokeWidth={1.9} />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-row">
            <span>{t('Hours')}</span>
            <span className="mono">10:00 – 20:00</span>
          </div>
          <div className="sidebar-footer-row">
            <span>{t('Currency')}</span>
            <span className="mono">USD ($) · KHR (៛)</span>
          </div>
        </div>
      </aside>
    </>
  );
}
