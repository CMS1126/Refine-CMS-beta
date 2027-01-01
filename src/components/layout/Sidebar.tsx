import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Crown,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { services } from '../../services';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/checkout', label: 'Checkout', icon: CreditCard },
  { to: '/services', label: 'Services', icon: Sparkles },
  { to: '/inventory-management', label: 'Inventory', icon: ClipboardList },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/hr', label: 'HR', icon: Users },
  { to: '/subscription', label: 'Subscription', icon: Crown },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useLanguage();
  const [clinicName, setClinicName] = useState('Refine Aesthetics');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);
  const [logoHeightPx, setLogoHeightPx] = useState<number>(72);

  useEffect(() => {
    const syncBrand = async () => {
      const s = await services.settings.get();
      setClinicName(s.clinicName || 'Refine Aesthetics');
      setLogoDataUrl(s.logoDataUrl);
      setLogoHeightPx(s.logoHeightPx ?? 72);
    };
    void syncBrand();
    const onUpdated = () => void syncBrand();
    window.addEventListener('clinic-settings-updated', onUpdated);
    return () => window.removeEventListener('clinic-settings-updated', onUpdated);
  }, []);

  return (
    <>
      <div
        className={`sidebar-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div
          className="sidebar-brand"
          style={logoDataUrl ? { minHeight: Math.max(84, logoHeightPx + 20) } : undefined}
        >
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt={clinicName}
              style={{
                maxWidth: '100%',
                height: logoHeightPx,
                maxHeight: logoHeightPx,
                width: 'auto',
                objectFit: 'contain',
                display: 'block',
              }}
            />
          ) : (
            <>
              <div className="brand-mark">{clinicName.charAt(0).toUpperCase() || 'R'}</div>
              <div className="brand-text">
                <span className="brand-name">{clinicName}</span>
              </div>
            </>
          )}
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

        <div
          className="sidebar-footer"
          style={{
            fontSize: 11,
            color: 'var(--text-muted)',
            textAlign: 'center',
            letterSpacing: '0.02em',
          }}
        >
          Refine POS System · Beta Version
        </div>
      </aside>
    </>
  );
}
