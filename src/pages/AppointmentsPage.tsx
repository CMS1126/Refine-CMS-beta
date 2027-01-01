import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type {
  Appointment,
  AppointmentStatus,
  Patient,
  ServiceItem,
  StaffMember,
} from '../types/clinic';
import {
  formatDateDdMmYyyy,
  formatPhone,
  formatUsd,
  getTodayIso,
} from '../utils/format';
import './AppointmentsPage.css';

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; badgeClass: string }
> = {
  booked: { label: 'Booked', badgeClass: 'badge-neutral' },
  confirmed: { label: 'Confirmed', badgeClass: 'badge-info' },
  checked_in: { label: 'Checked in', badgeClass: 'badge-teal' },
  in_treatment: { label: 'In treatment', badgeClass: 'badge-purple' },
  completed: { label: 'Completed', badgeClass: 'badge-success' },
  rescheduled: { label: 'Rescheduled', badgeClass: 'badge-info' },
  cancelled: { label: 'Cancelled', badgeClass: 'badge-danger' },
  no_show: { label: 'No-show', badgeClass: 'badge-warning' },
};

function formatApptStatus(apt: Appointment): string {
  if (apt.status === 'rescheduled') {
    return `Rescheduled to ${formatDateDdMmYyyy(apt.rescheduledTo ?? apt.date)}`;
  }
  return STATUS_META[apt.status].label;
}

const BUSINESS_HOURS = [
  '10:00', '11:00', '12:00', '13:00', '14:00',
  '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];

const TIME_SLOTS = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00',
];

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getWeekDays(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayOfWeek = dt.getDay();
  const sunday = addDaysIso(anchorIso, -dayOfWeek);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(sunday, i));
}

export function AppointmentsPage() {
  const { t } = useLanguage();
  const todayIso = getTodayIso();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');
  const [calMode, setCalMode] = useState<'day' | 'week' | 'month'>('month');
  const [anchorDate, setAnchorDate] = useState(todayIso);

  // Filters
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');

  // Notes / Details Modal
  const [notesAppt, setNotesAppt] = useState<Appointment | null>(null);
  const [notesText, setNotesText] = useState('');

  // Reschedule Modal
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [reschedDate, setReschedDate] = useState(todayIso);
  const [reschedTime, setReschedTime] = useState('10:00');

  // New Appointment Modal (Existing Patient vs New Patient toggle)
  const [newOpen, setNewOpen] = useState(false);
  const [patientMode, setPatientMode] = useState<'existing' | 'new'>('existing');
  const [patientQuery, setPatientQuery] = useState('');
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [apptDate, setApptDate] = useState(todayIso);
  const [apptTime, setApptTime] = useState('14:00');
  const [apptProviderId, setApptProviderId] = useState('');
  const [apptTreatmentId, setApptTreatmentId] = useState('');
  const [apptNotes, setApptNotes] = useState('');
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    const [apts, ov, staffList, catList] = await Promise.all([
      services.appointments.listAll(),
      services.patients.listOverview(),
      services.staff.listActive(),
      services.catalog.listActive(),
    ]);
    setAppointments(apts);
    setPatients(ov.map((o) => o.patient));
    setStaff(staffList);
    setCatalog(catList);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const staffMap = useMemo(
    () => Object.fromEntries(staff.map((s) => [s.id, s])),
    [staff]
  );
  const catalogMap = useMemo(
    () => Object.fromEntries(catalog.map((c) => [c.id, c])),
    [catalog]
  );

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (providerFilter !== 'all' && a.providerId !== providerFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (fromDate && a.date < fromDate) return false;
      if (toDate && a.date > toDate) return false;
      if (!q) return true;
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.patientPhone.toLowerCase().includes(q)
      );
    });
  }, [appointments, search, providerFilter, statusFilter, fromDate, toDate]);

  const matchingPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return patients.slice(0, 8);
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [patients, patientQuery]);

  const openNewModal = () => {
    setFormError('');
    setPatientMode('existing');
    setPatientQuery('');
    setSelectedPatientId('');
    setPatientName('');
    setPatientPhone('');
    setApptDate(anchorDate || todayIso);
    setApptTime('14:00');
    setApptProviderId('');
    setApptTreatmentId('');
    setApptNotes('');
    setNewOpen(true);
  };

  const handleCreateAppointment = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = patientName.trim();
    const cleanPhone = patientPhone.trim();
    if (!cleanName || !cleanPhone || !apptDate || !apptTime) {
      setFormError('Name, Phone, Date, and Time are required.');
      return;
    }

    await services.appointments.create({
      patientId: patientMode === 'existing' ? selectedPatientId || undefined : undefined,
      patientName: cleanName,
      patientPhone: cleanPhone,
      date: apptDate,
      time: apptTime,
      providerId: apptProviderId || undefined,
      treatmentId: apptTreatmentId || undefined,
      status: 'booked',
      notes: apptNotes.trim() || undefined,
    });
    setNewOpen(false);
    await loadData();
  };

  const handleSaveNotes = async (e: FormEvent) => {
    e.preventDefault();
    if (!notesAppt) return;
    await services.appointments.updateNotes(notesAppt.id, notesText);
    setNotesAppt(null);
    await loadData();
  };

  const openRescheduleModal = (apt: Appointment) => {
    setRescheduleAppt(apt);
    setReschedDate(apt.date);
    setReschedTime(apt.time);
  };

  const handleConfirmReschedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt || !reschedDate) return;
    const updated = await services.appointments.reschedule(
      rescheduleAppt.id,
      reschedDate,
      reschedTime
    );
    if (notesAppt?.id === rescheduleAppt.id) {
      setNotesAppt(updated);
    }
    setRescheduleAppt(null);
    await loadData();
  };

  const handleQuickStatus = async (apt: Appointment, status: AppointmentStatus) => {
    const updated = await services.appointments.updateStatus(apt.id, status);
    if (notesAppt?.id === apt.id) {
      setNotesAppt(updated);
    }
    await loadData();
  };

  const handleNav = (dir: -1 | 1) => {
    if (calMode === 'day') setAnchorDate((d) => addDaysIso(d, dir));
    else if (calMode === 'week') setAnchorDate((d) => addDaysIso(d, dir * 7));
    else {
      const [y, m] = anchorDate.split('-').map(Number);
      const next = new Date(y, m - 1 + dir, 1);
      setAnchorDate(
        `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);

  const monthCells = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const startOffset = first.getDay();
    const startIso = addDaysIso(
      `${y}-${String(m).padStart(2, '0')}-01`,
      -startOffset
    );
    return Array.from({ length: 42 }, (_, i) => {
      const iso = addDaysIso(startIso, i);
      const cellMonth = Number(iso.split('-')[1]);
      return { iso, day: Number(iso.split('-')[2]), outside: cellMonth !== m };
    });
  }, [anchorDate]);

  return (
    <div className="appointments-page">
      {/* Top Toolbar */}
      <div className="appt-toolbar">
        <div className="segmented" role="group" aria-label="View mode">
          <button
            type="button"
            className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            {t('List View')}
          </button>
          <button
            type="button"
            className={`segmented-btn ${viewMode === 'calendar' ? 'active' : ''}`}
            onClick={() => setViewMode('calendar')}
          >
            {t('Calendar View')}
          </button>
        </div>

        <div className="appt-filters">
          <div className="search-box" style={{ minWidth: 200 }}>
            <Search size={14} />
            <input
              type="text"
              className="search-input"
              placeholder={t('Search patient name or phone…')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 165 }}
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Filter by provider"
          >
            <option value="all">{t('All Providers')}</option>
            {staff
              .filter((s) => s.role === 'doctor' || s.role === 'therapist')
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>

          <select
            className="select"
            style={{ width: 145 }}
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AppointmentStatus)
            }
            aria-label="Filter by status"
          >
            <option value="all">{t('All Statuses')}</option>
            {Object.entries(STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {t(v.label)}
              </option>
            ))}
          </select>

          {viewMode === 'list' && (
            <>
              <div className="appt-date-wrap">
                <DatePicker
                  value={fromDate}
                  onChange={setFromDate}
                  placeholder="From dd/mm/yyyy"
                />
              </div>
              <div className="appt-date-wrap">
                <DatePicker
                  value={toDate}
                  onChange={setToDate}
                  placeholder="To dd/mm/yyyy"
                />
              </div>
            </>
          )}

          <button type="button" className="btn btn-blue" onClick={openNewModal}>
            <Plus size={15} />
            {t('New Appointment')}
          </button>
        </div>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="card">
          {loading ? (
            <div className="card-body">{t('Loading appointments…')}</div>
          ) : filteredAppointments.length === 0 ? (
            <div className="card-body" style={{ color: 'var(--text-muted)' }}>
              {t('No appointments match the current filters.')}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('Date & Time')}</th>
                    <th>{t('Patient')}</th>
                    <th>{t('Provider & Treatment')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Notes')}</th>
                    <th>{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((apt) => {
                    const meta = STATUS_META[apt.status];
                    const provider = apt.providerId
                      ? staffMap[apt.providerId]?.name
                      : undefined;
                    const treatment = apt.treatmentId
                      ? catalogMap[apt.treatmentId]?.name
                      : undefined;

                    return (
                      <tr key={apt.id}>
                        <td className="mono">
                          <div>{formatDateDdMmYyyy(apt.date)}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {apt.time}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{apt.patientName}</div>
                          <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {formatPhone(apt.patientPhone)}
                          </div>
                        </td>
                        <td>
                          <div>{provider ?? 'Unassigned'}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {treatment ?? 'Treatment TBD'}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${meta.badgeClass}`}>
                            {formatApptStatus(apt)}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setNotesAppt(apt);
                              setNotesText(apt.notes ?? '');
                            }}
                          >
                            <FileText size={12} />
                            Notes
                            {apt.notes && <span className="note-dot" />}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                              onClick={() => void handleQuickStatus(apt, 'checked_in')}
                            >
                              Checked in
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                              onClick={() => openRescheduleModal(apt)}
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                              onClick={() => void handleQuickStatus(apt, 'no_show')}
                            >
                              No show
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 28, padding: '0 8px', fontSize: 11.5, color: '#dc2626' }}
                              onClick={() => void handleQuickStatus(apt, 'cancelled')}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              onClick={async () => {
                                await services.appointments.remove(apt.id);
                                await loadData();
                              }}
                              title="Delete appointment"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CALENDAR VIEW */}
      {viewMode === 'calendar' && (
        <div className="card">
          <div className="calendar-header-bar">
            <div className="calendar-nav">
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => handleNav(-1)}
                aria-label="Previous"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setAnchorDate(todayIso)}
              >
                Today
              </button>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => handleNav(1)}
                aria-label="Next"
              >
                <ChevronRight size={14} />
              </button>
              <h2 className="calendar-title mono">
                {calMode === 'day' && formatDateDdMmYyyy(anchorDate)}
                {calMode === 'week' &&
                  `${formatDateDdMmYyyy(weekDays[0])} – ${formatDateDdMmYyyy(
                    weekDays[6]
                  )}`}
                {calMode === 'month' && anchorDate.slice(0, 7)}
              </h2>
            </div>

            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${calMode === 'day' ? 'active' : ''}`}
                onClick={() => setCalMode('day')}
              >
                Day
              </button>
              <button
                type="button"
                className={`segmented-btn ${calMode === 'week' ? 'active' : ''}`}
                onClick={() => setCalMode('week')}
              >
                Week
              </button>
              <button
                type="button"
                className={`segmented-btn ${calMode === 'month' ? 'active' : ''}`}
                onClick={() => setCalMode('month')}
              >
                Month
              </button>
            </div>
          </div>

          {/* Day View (10:00 - 20:00) */}
          {calMode === 'day' && (
            <div className="time-grid">
              {BUSINESS_HOURS.map((hour) => {
                const hourPrefix = hour.slice(0, 2);
                const slotApts = filteredAppointments.filter(
                  (a) => a.date === anchorDate && a.time.startsWith(hourPrefix)
                );
                return (
                  <div key={hour} className="time-slot-row">
                    <div className="time-slot-label mono">{hour}</div>
                    <div className="time-slot-events">
                      {slotApts.map((apt) => {
                        const meta = STATUS_META[apt.status];
                        return (
                          <button
                            key={apt.id}
                            type="button"
                            className="appt-chip"
                            onClick={() => {
                              setNotesAppt(apt);
                              setNotesText(apt.notes ?? '');
                            }}
                          >
                            <div>
                              <strong className="mono">{apt.time}</strong> ·{' '}
                              {apt.patientName}
                            </div>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              <span className={`badge ${meta.badgeClass}`}>
                                {meta.label}
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>
                                {apt.providerId
                                  ? staffMap[apt.providerId]?.name
                                  : 'Unassigned'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Week View */}
          {calMode === 'week' && (
            <div className="week-grid">
              {weekDays.map((dayIso) => {
                const dayApts = filteredAppointments.filter(
                  (a) => a.date === dayIso
                );
                return (
                  <div key={dayIso} className="week-col">
                    <div className="week-col-header mono">
                      <span>{formatDateDdMmYyyy(dayIso)}</span>
                      <span className="badge badge-neutral">{dayApts.length}</span>
                    </div>
                    <div className="week-col-body">
                      {dayApts.map((apt) => {
                        const meta = STATUS_META[apt.status];
                        const docName = apt.providerId ? staffMap[apt.providerId]?.name : undefined;
                        return (
                          <button
                            key={apt.id}
                            type="button"
                            className={`appt-chip ${apt.status === 'booked' ? 'appt-chip-booked' : ''}`}
                            onClick={() => {
                              setNotesAppt(apt);
                              setNotesText(apt.notes ?? '');
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, width: '100%' }}>
                              <span className="mono" style={{ fontWeight: 700 }}>{apt.time}</span>
                              <span className={`badge ${meta.badgeClass}`} style={{ fontSize: 10, padding: '1px 5px' }}>
                                {formatApptStatus(apt)}
                              </span>
                            </div>
                            <span style={{ fontWeight: 700 }}>{apt.patientName}</span>
                            {apt.status === 'rescheduled' && (
                              <div style={{ fontSize: 10, fontWeight: 700, color: '#1d4ed8' }}>
                                {formatApptStatus(apt)}
                              </div>
                            )}
                            {docName && (
                              <span style={{ fontSize: 11, opacity: 0.85 }}>Dr: {docName}</span>
                            )}
                            {apt.notes && (
                              <span style={{ fontSize: 10.5, opacity: 0.8, fontStyle: 'italic' }}>
                                {apt.notes}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Month View */}
          {calMode === 'month' && (
            <div>
              <div className="month-weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="month-weekday">
                    {d}
                  </div>
                ))}
              </div>
              <div className="month-grid">
                {monthCells.map((cell) => {
                  const dayApts = filteredAppointments.filter(
                    (a) => a.date === cell.iso
                  );
                  return (
                    <div
                      key={cell.iso}
                      className={`month-cell ${cell.outside ? 'outside' : ''}`}
                    >
                      <span className="month-day-num mono">{cell.day}</span>
                      {dayApts.slice(0, 3).map((apt) => {
                        const docName = apt.providerId ? staffMap[apt.providerId]?.name : undefined;
                        return (
                          <button
                            key={apt.id}
                            type="button"
                            className={`appt-chip ${apt.status === 'booked' ? 'appt-chip-booked' : ''}`}
                            onClick={() => {
                              setNotesAppt(apt);
                              setNotesText(apt.notes ?? '');
                            }}
                          >
                            <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                              <span className="mono">{apt.time}</span> · {apt.patientName}
                            </div>
                            {apt.status === 'rescheduled' && (
                              <div style={{ fontSize: 10, fontWeight: 700, color: '#1d4ed8' }}>
                                {formatApptStatus(apt)}
                              </div>
                            )}
                            {docName && (
                              <div style={{ fontSize: 10.5, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                                {docName}
                              </div>
                            )}
                            {apt.notes && (
                              <div style={{ fontSize: 10.5, opacity: 0.8, fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                                {apt.notes}
                              </div>
                            )}
                          </button>
                        );
                      })}
                      {dayApts.length > 3 && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          +{dayApts.length - 3} more
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="status-legend">
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
              Status:
            </span>
            {Object.entries(STATUS_META).map(([k, v]) => (
              <span key={k} className={`badge ${v.badgeClass}`}>
                {v.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* New Appointment Modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New Appointment"
        subtitle="Required: Name, Phone, Date, Time (10:00–20:00)"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setNewOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" form="new-appt-form" className="btn btn-blue">
              Save Appointment
            </button>
          </>
        }
      >
        <form
          id="new-appt-form"
          onSubmit={handleCreateAppointment}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          {formError && (
            <div className="badge badge-danger" style={{ padding: '6px 10px' }}>
              {formError}
            </div>
          )}

          {/* Existing vs New Patient Toggle */}
          <div className="segmented" style={{ alignSelf: 'flex-start' }}>
            <button
              type="button"
              className={`segmented-btn ${
                patientMode === 'existing' ? 'active' : ''
              }`}
              onClick={() => {
                setPatientMode('existing');
                setSelectedPatientId('');
              }}
            >
              Existing Patient
            </button>
            <button
              type="button"
              className={`segmented-btn ${
                patientMode === 'new' ? 'active' : ''
              }`}
              onClick={() => {
                setPatientMode('new');
                setSelectedPatientId('');
                setPatientName('');
                setPatientPhone('');
              }}
            >
            {t('New Patient')}
            </button>
          </div>

          {patientMode === 'existing' && (
            <div className="form-group patient-picker-wrap">
              <label htmlFor="existing-search">
                {t('Search Existing Patient (Name or Phone)')}
              </label>
              <input
                id="existing-search"
                className="input"
                placeholder={t('Type patient name or phone…')}
                value={patientQuery}
                onFocus={() => setPatientDropdownOpen(true)}
                onChange={(e) => {
                  setPatientQuery(e.target.value);
                  setPatientDropdownOpen(true);
                }}
              />
              {patientDropdownOpen && (
                <div className="patient-picker-dropdown">
                  {matchingPatients.length === 0 ? (
                    <div style={{ padding: '8px 10px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                      No matching patients. Switch to &quot;New Patient&quot; above.
                    </div>
                  ) : (
                    matchingPatients.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="patient-picker-item"
                        onClick={() => {
                          setSelectedPatientId(p.id);
                          setPatientName(p.name);
                          setPatientPhone(p.phone);
                          setPatientQuery(`${p.name} (${p.phone})`);
                          setPatientDropdownOpen(false);
                        }}
                      >
                        <span>
                          <strong>{p.name}</strong> ·{' '}
                          <span className="mono">{p.code}</span>
                        </span>
                        <span className="mono">{p.phone}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="na-name">{t('Name *')}</label>
              <input
                id="na-name"
                className="input"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full Name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="na-phone">{t('Phone *')}</label>
              <input
                id="na-phone"
                className="input"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="na-date">{t('Date *')}</label>
              <DatePicker
                id="na-date"
                value={apptDate}
                onChange={setApptDate}
              />
            </div>

            <div className="form-group">
              <label htmlFor="na-time">{t('Time *')}</label>
              <select
                id="na-time"
                className="select mono"
                value={apptTime}
                onChange={(e) => setApptTime(e.target.value)}
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="na-prov">{t('Provider (Optional)')}</label>
              <select
                id="na-prov"
                className="select"
                value={apptProviderId}
                onChange={(e) => setApptProviderId(e.target.value)}
              >
                <option value="">{t('Unassigned')}</option>
                {staff
                  .filter((s) => s.role === 'doctor' || s.role === 'therapist')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="na-srv">{t('Treatment (Optional)')}</label>
              <select
                id="na-srv"
                className="select"
                value={apptTreatmentId}
                onChange={(e) => setApptTreatmentId(e.target.value)}
              >
                <option value="">{t('Select later')}</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatUsd(c.priceUsd)})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="na-notes">Notes (Optional)</label>
              <textarea
                id="na-notes"
                className="textarea"
                rows={2}
                value={apptNotes}
                onChange={(e) => setApptNotes(e.target.value)}
                placeholder="Any special requests or preparation notes"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Appointment Notes Modal */}
      <Modal
        open={Boolean(notesAppt)}
        onClose={() => setNotesAppt(null)}
        title={`Appointment Details · ${notesAppt?.patientName ?? ''}`}
        subtitle={
          notesAppt
            ? `${formatDateDdMmYyyy(notesAppt.date)} at ${notesAppt.time}`
            : undefined
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setNotesAppt(null)}
            >
              Close
            </button>
            <button type="submit" form="appt-notes-form" className="btn btn-blue">
              Save Notes
            </button>
          </>
        }
      >
        {notesAppt && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 10,
                padding: 12,
                borderRadius: 10,
                background: 'var(--bg-surface-subtle)',
                border: '1px solid var(--border-color)',
                fontSize: 13,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>PATIENT NAME</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>{notesAppt.patientName}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>PHONE</div>
                <div className="mono" style={{ fontWeight: 600, marginTop: 2 }}>{notesAppt.patientPhone}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>DATE &amp; TIME</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 2 }}>
                  {formatDateDdMmYyyy(notesAppt.date)} · {notesAppt.time}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>DOCTOR / STAFF</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>
                  {notesAppt.providerId ? staffMap[notesAppt.providerId]?.name ?? 'Unassigned' : 'Unassigned'}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>STATUS</div>
                <div style={{ marginTop: 4 }}>
                  <span className={`badge ${STATUS_META[notesAppt.status].badgeClass}`}>
                    {formatApptStatus(notesAppt)}
                  </span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleQuickStatus(notesAppt, 'checked_in')}
              >
                Checked in
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => openRescheduleModal(notesAppt)}
              >
                Reschedule
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleQuickStatus(notesAppt, 'no_show')}
              >
                No show
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ color: '#dc2626' }}
                onClick={() => void handleQuickStatus(notesAppt, 'cancelled')}
              >
                Cancel
              </button>
            </div>
            <form id="appt-notes-form" onSubmit={handleSaveNotes}>
              <div className="form-group">
                <label>Notes</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={notesText}
                  onChange={(e) => setNotesText(e.target.value)}
                  placeholder="Add appointment notes…"
                />
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Reschedule Appointment Modal */}
      <Modal
        open={Boolean(rescheduleAppt)}
        onClose={() => setRescheduleAppt(null)}
        title={`Reschedule Appointment · ${rescheduleAppt?.patientName ?? ''}`}
        subtitle={
          rescheduleAppt
            ? `Current: ${formatDateDdMmYyyy(rescheduleAppt.date)} at ${rescheduleAppt.time}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setRescheduleAppt(null)}
            >
              Cancel
            </button>
            <button type="submit" form="resched-appt-form" className="btn btn-primary">
              Save Reschedule
            </button>
          </>
        }
      >
        <form
          id="resched-appt-form"
          onSubmit={handleConfirmReschedule}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="form-group">
            <label>New Date *</label>
            <DatePicker value={reschedDate} onChange={setReschedDate} />
          </div>
          <div className="form-group">
            <label>New Time *</label>
            <select
              className="select"
              value={reschedTime}
              onChange={(e) => setReschedTime(e.target.value)}
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
