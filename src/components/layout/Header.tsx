import { Calendar, Menu, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { formatDateDdMmYyyy, getTodayBangkokIso } from '../../utils/format';

interface HeaderProps {
  title: string;
  onOpenMenu: () => void;
}

export function Header({ title, onOpenMenu }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const [activeRole, setActiveRole] = useState<'front_desk' | 'doctor' | 'manager'>('front_desk');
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

        <select
          className="role-select"
          value={activeRole}
          onChange={(e) =>
            setActiveRole(e.target.value as 'front_desk' | 'doctor' | 'manager')
          }
          aria-label="Active staff view"
          title="Staff view"
        >
          <option value="front_desk">Front Desk</option>
          <option value="doctor">Doctor / Therapist</option>
          <option value="manager">Manager</option>
        </select>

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
      </div>
    </header>
  );
}
