import { Calendar, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDateDdMmYyyy, getTodayBangkokIso } from '../../utils/format';

interface HeaderProps {
  title: string;
  onOpenMenu: () => void;
}

export function Header({ title, onOpenMenu }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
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
        <h1 className="header-title">{title}</h1>
      </div>

      <div className="header-right">
        <div className="header-meta" title="Clinic date (Asia/Bangkok)">
          <Calendar size={14} />
          <span className="mono">{todayFormatted}</span>
        </div>

        {user && (
          <div className="header-meta" title={user.email}>
            <span>{user.name}</span>
            <span className="badge badge-teal">{user.roleLabel}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-icon"
          onClick={toggleTheme}
          aria-label={
            theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
          }
          title={
            theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
          }
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={logout}
          title="Sign out"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </header>
  );
}
