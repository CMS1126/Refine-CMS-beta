import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatDateDdMmYyyy, getTodayIso } from '../../utils/format';
import './DatePicker.css';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  placeholder?: string;
  id?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toIso(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  id,
}: DatePickerProps) {
  const todayIso = getTodayIso();
  const initial = value || todayIso;
  const [initY, initM] = initial.split('-').map(Number);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initY || 2026);
  const [viewMonth, setViewMonth] = useState((initM || 1) - 1);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells: Array<{ iso: string; day: number; outside: boolean }> = [];
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    cells.push({ iso: toIso(prevY, prevM, d), day: d, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ iso: toIso(viewYear, viewMonth, d), day: d, outside: false });
  }
  while (cells.length < 42) {
    const d = cells.length - (firstDayOfMonth + daysInMonth) + 1;
    const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
    cells.push({ iso: toIso(nextY, nextM, d), day: d, outside: true });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="datepicker-wrap" ref={wrapRef}>
      <button
        id={id}
        type="button"
        className="datepicker-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={value ? 'mono' : 'datepicker-placeholder'}>
          {value ? formatDateDdMmYyyy(value) : placeholder}
        </span>
        <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
      </button>

      {open && (
        <div className="datepicker-popover">
          <div className="datepicker-nav">
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={prevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="datepicker-month-label">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={nextMonth}
              aria-label="Next month"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="datepicker-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="datepicker-grid">
            {cells.map((cell) => (
              <button
                key={cell.iso}
                type="button"
                className={`datepicker-day ${cell.outside ? 'outside' : ''} ${
                  value === cell.iso ? 'selected' : ''
                } ${todayIso === cell.iso ? 'today' : ''}`}
                onClick={() => {
                  onChange(cell.iso);
                  setOpen(false);
                }}
              >
                {cell.day}
              </button>
            ))}
          </div>

          <div className="datepicker-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
