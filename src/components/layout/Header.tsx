import { Calendar, Globe, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDateDdMmYyyy, getTodayBangkokIso } from '../../utils/format';

interface HeaderProps {
  title: string;
  onOpenMenu: () => void;
}

export function Header({ title, onOpenMenu }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const todayFormatted = formatDateDdMmYyyy(getTodayBangkokIso());

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          type="button"
          className="btn btn-icon mobile-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>
        <h1 className="header-title">{t(title)}</h1>
      </div>

      <div className="header-right">
        <div
          className="segmented"
          style={{ height: 30, padding: 2 }}
          role="group"
          aria-label="Language switcher"
        >
          <button
            type="button"
            className={`segmented-btn ${lang === 'en' ? 'active' : ''}`}
            style={{ padding: '2px 8px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => setLang('en')}
          >
            <Globe size={12} />
            EN
          </button>
          <button
            type="button"
            className={`segmented-btn ${lang === 'km' ? 'active' : ''}`}
            style={{ padding: '2px 8px', fontSize: 11.5 }}
            onClick={() => setLang('km')}
          >
            ខ្មែរ
          </button>
        </div>

        <div className="header-meta" title="Clinic date (Asia/Bangkok)">
          <Calendar size={14} />
          <span className="mono">{todayFormatted}</span>
        </div>

        {user && (
          <div className="header-meta" title={user.email}>
            <span className="header-avatar">
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <span>{user.name}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-icon"
          onClick={toggleTheme}
          aria-label={
            theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')
          }
          title={
            theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')
          }
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={logout}
          title={t('Logout')}
          style={{ color: 'var(--text-muted)' }}
        >
          <LogOut size={14} />
          {t('Logout')}
        </button>
      </div>
    </header>
  );
}
