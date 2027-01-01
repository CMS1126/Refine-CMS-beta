import {
  AlertTriangle,
  Banknote,
  CalendarCheck,
  Check,
  PhoneCall,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { services } from '../services';
import type {
  Appointment,
  AppointmentStatus,
  DashboardSummary,
  FollowUpItem,
  InventoryItem,
  ServiceItem,
  StaffMember,
} from '../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatCurrency,
  formatDateDdMmYyyy,
  formatKhr,
  formatPhone,
} from '../utils/format';
import type { CurrencyCode } from '../utils/format';
import './DashboardPage.css';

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

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [lowStock, setLowStock] = useState<InventoryItem[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpItem[]>([]);
  const [staffMap, setStaffMap] = useState<Record<string, StaffMember>>({});
  const [catalogMap, setCatalogMap] = useState<Record<string, ServiceItem>>({});
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    const [sum, apts, stock, fus, staffList, catalogList] = await Promise.all([
      services.dashboard.getSummary(),
      services.dashboard.getTodayAppointments(),
      services.dashboard.getLowStockItems(),
      services.dashboard.getDueFollowUps(),
      services.staff.listActive(),
      services.catalog.listActive(),
    ]);

    setSummary(sum);
    setAppointments(apts);
    setLowStock(stock);
    setFollowUps(fus);
    setStaffMap(Object.fromEntries(staffList.map((s) => [s.id, s])));
    setCatalogMap(Object.fromEntries(catalogList.map((c) => [c.id, c])));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStatusChange = async (
    appointmentId: string,
    nextStatus: AppointmentStatus
  ) => {
    await services.appointments.updateStatus(appointmentId, nextStatus);
    await loadDashboard();
  };

  const handleCompleteFollowUp = async (id: string) => {
    await services.dashboard.markFollowUpCompleted(id);
    await loadDashboard();
  };

  if (loading || !summary) {
    return (
      <div className="card">
        <div className="card-body">Loading clinic dashboard…</div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {/* KPI Row */}
      <section className="kpi-grid" aria-label="Today's clinic metrics">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Today&apos;s Appointments</span>
            <span className="kpi-icon accent">
              <CalendarCheck size={15} />
            </span>
          </div>
          <div className="kpi-value mono">{summary.appointmentsTodayCount}</div>
          <div className="kpi-sub">
            {summary.checkedInOrInTreatmentCount} checked in / in treatment
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Revenue Today</span>
            <button
              type="button"
              className="btn btn-sm"
              style={{ height: 22, padding: '0 7px', fontSize: 11 }}
              onClick={() =>
                setCurrency((prev) => (prev === 'USD' ? 'KHR' : 'USD'))
              }
              title="Toggle USD / KHR display"
            >
              <Banknote size={12} />
              {currency}
            </button>
          </div>
          <div className="kpi-value mono">
            {formatCurrency(summary.revenueTodayUsd, currency)}
          </div>
          <div className="kpi-sub">
            {summary.transactionsTodayCount} checkouts ·{' '}
            <span className="mono">
              {currency === 'USD'
                ? formatKhr(summary.revenueTodayUsd * DEFAULT_KHR_RATE)
                : formatCurrency(summary.revenueTodayUsd, 'USD')}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Low Stock Alerts</span>
            <span
              className={`kpi-icon ${summary.lowStockCount > 0 ? 'warning' : ''}`}
            >
              <AlertTriangle size={15} />
            </span>
          </div>
          <div className="kpi-value mono">{summary.lowStockCount}</div>
          <div className="kpi-sub">Items at or below reorder level</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Follow-ups Due</span>
            <span className="kpi-icon">
              <PhoneCall size={15} />
            </span>
          </div>
          <div className="kpi-value mono">{summary.followUpsDueCount}</div>
          <div className="kpi-sub">
            Scheduled for {formatDateDdMmYyyy(summary.todayDate)}
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="dashboard-grid">
        {/* Today's Appointments */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Today&apos;s Appointments</h2>
              <p className="card-subtitle">
                {formatDateDdMmYyyy(summary.todayDate)} · Clinic hours 10:00 –
                20:00
              </p>
            </div>
            <span className="badge badge-teal mono">
              {appointments.length} total
            </span>
          </div>

          {appointments.length === 0 ? (
            <div className="empty-state">No appointments scheduled today.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Patient</th>
                    <th>Treatment</th>
                    <th>Provider</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((apt) => {
                    const statusInfo = STATUS_META[apt.status];
                    const treatmentName = apt.treatmentId
                      ? catalogMap[apt.treatmentId]?.name
                      : undefined;
                    const providerName = apt.providerId
                      ? staffMap[apt.providerId]?.name
                      : undefined;

                    return (
                      <tr key={apt.id}>
                        <td className="mono">{apt.time}</td>
                        <td>
                          <div className="patient-cell">
                            <span className="patient-cell-name">
                              {apt.patientName}
                            </span>
                            <span className="patient-cell-phone mono">
                              {formatPhone(apt.patientPhone)}
                            </span>
                          </div>
                        </td>
                        <td>{treatmentName ?? '—'}</td>
                        <td>{providerName ?? 'Unassigned'}</td>
                        <td>
                          <span className={`badge ${statusInfo.badgeClass}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                        <td>
                          <select
                            className="status-select"
                            value={apt.status}
                            onChange={(e) =>
                              handleStatusChange(
                                apt.id,
                                e.target.value as AppointmentStatus
                              )
                            }
                            aria-label={`Update status for ${apt.patientName}`}
                          >
                            {Object.entries(STATUS_META).map(([key, meta]) => (
                              <option key={key} value={key}>
                                {meta.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Side: Low Stock & Follow-ups */}
        <div className="dashboard-side">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Low Stock</h2>
                <p className="card-subtitle">Consumables &amp; retail</p>
              </div>
              <span className="badge badge-warning mono">
                {lowStock.length}
              </span>
            </div>

            {lowStock.length === 0 ? (
              <div className="empty-state">All stock levels healthy.</div>
            ) : (
              <div className="compact-list">
                {lowStock.map((item) => (
                  <div key={item.id} className="compact-list-item">
                    <div className="compact-item-main">
                      <span className="compact-item-title">{item.name}</span>
                      <span className="compact-item-sub mono">
                        SKU {item.sku} · Reorder at {item.reorderLevel}{' '}
                        {item.unit}
                      </span>
                    </div>
                    <span className="badge badge-danger mono">
                      {item.stockQty} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Follow-ups Due</h2>
                <p className="card-subtitle">Post-treatment care calls</p>
              </div>
              <span className="badge badge-info mono">{followUps.length}</span>
            </div>

            {followUps.length === 0 ? (
              <div className="empty-state">No pending follow-ups.</div>
            ) : (
              <div className="compact-list">
                {followUps.map((fu) => (
                  <div key={fu.id} className="compact-list-item">
                    <div className="compact-item-main">
                      <span className="compact-item-title">
                        {fu.patientName}{' '}
                        <span className="compact-item-sub mono">
                          · {formatPhone(fu.patientPhone)}
                        </span>
                      </span>
                      <span className="compact-item-sub">{fu.reason}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleCompleteFollowUp(fu.id)}
                      title="Mark follow-up done"
                    >
                      <Check size={13} />
                      Done
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
