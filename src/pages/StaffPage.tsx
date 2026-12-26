import { ArrowLeft, Plus, Shield, TrendingUp, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
import { mockStaff } from '../services/mock/seed';
import type { PosTransaction, StaffMember, StaffRole } from '../types/clinic';
import { formatDateDdMmYyyy, formatUsd } from '../utils/format';

const RBAC_PAGES = [
  'Appointments',
  'Invoices',
  'StaffList',
  'Services',
  'Inventory',
  'Reports',
  'Settings',
];

const RBAC_DASHBOARD_COLS = [
  'Patient',
  'Contact',
  'Assigned Specialist',
  'Date',
  'Quick Actions',
  'Notes',
  'Appt',
];

export function StaffPage() {
  const { id: perfStaffId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invoices, setInvoices] = useState<PosTransaction[]>([]);

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [stName, setStName] = useState('');
  const [stRole, setStRole] = useState<StaffRole>('doctor');
  const [stSpec, setStSpec] = useState('');
  const [stComm, setStComm] = useState('15');

  // Performance Filters & RBAC Modal
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rbacOpen, setRbacOpen] = useState(false);
  const [allowedPages, setAllowedPages] = useState<string[]>(RBAC_PAGES);
  const [allowedCols, setAllowedCols] = useState<string[]>(RBAC_DASHBOARD_COLS);
  const [commAll, setCommAll] = useState(false);

  const loadData = useCallback(async () => {
    const [stf, inv] = await Promise.all([
      services.staff.listActive(),
      services.pos.listAll(),
    ]);
    setStaff(stf);
    setInvoices(inv);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!stName.trim()) return;
    mockStaff.push({
      id: `stf-${Date.now()}`,
      name: stName.trim(),
      role: stRole,
      specialty: stSpec.trim() || undefined,
      commissionRate: (Number(stComm) || 0) / 100,
      active: true,
    });
    setAddOpen(false);
    setStName('');
    setStSpec('');
    await loadData();
  };

  const activeStaff = useMemo(
    () => staff.find((s) => s.id === perfStaffId),
    [staff, perfStaffId]
  );

  // PERFORMANCE SUBMODULE (/staff/:id/performance)
  if (perfStaffId && activeStaff) {
    const staffInvoices = invoices.filter((inv) => {
      if (inv.commissionStaffId !== activeStaff.id) return false;
      const d = inv.createdAt.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
    const uniquePatients = new Set(staffInvoices.map((i) => i.patientName)).size;
    const paidTotal = staffInvoices.reduce((s, i) => s + i.paidUsd, 0);
    const commTotal = staffInvoices.reduce((s, i) => s + (i.commissionUsd ?? 0), 0);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => navigate('/staff')}
            >
              <ArrowLeft size={14} />
              Back to StaffList
            </button>
            <strong style={{ fontSize: 17 }}>{activeStaff.name}</strong>
            <span
              className="badge mono"
              style={{
                background: 'var(--action-rose-subtle)',
                color: 'var(--action-rose)',
              }}
            >
              {Math.round(activeStaff.commissionRate * 100)}% Comm
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 140 }}>
              <DatePicker value={fromDate} onChange={setFromDate} placeholder="From" />
            </div>
            <div style={{ width: 140 }}>
              <DatePicker value={toDate} onChange={setToDate} placeholder="To" />
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setRbacOpen(true)}
            >
              <Shield size={13} />
              Role Permissions
            </button>
          </div>
        </div>

        <section className="kpi-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
          <div className="kpi-card">
            <div className="kpi-top">Patients</div>
            <div className="kpi-val mono">{uniquePatients}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">Invoices</div>
            <div className="kpi-val mono">{staffInvoices.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">Paid Amt Total</div>
            <div className="kpi-val mono">{formatUsd(paidTotal)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">Total Commission</div>
            <div className="kpi-val mono">{formatUsd(commTotal)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">Net Clinic Income</div>
            <div className="kpi-val mono">{formatUsd(paidTotal - commTotal)}</div>
          </div>
        </section>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Invoices ({staffInvoices.length} Records)</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Patient</th>
                  <th>Paid</th>
                  <th>Commission</th>
                </tr>
              </thead>
              <tbody>
                {staffInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                      No invoices attributed in this range.
                    </td>
                  </tr>
                ) : (
                  staffInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="mono">{inv.receiptNumber}</td>
                      <td className="mono">{formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}</td>
                      <td>{inv.patientName}</td>
                      <td className="mono">{formatUsd(inv.paidUsd)}</td>
                      <td className="mono">{formatUsd(inv.commissionUsd ?? 0)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RBAC Permissions Modal */}
        <Modal
          open={rbacOpen}
          onClose={() => setRbacOpen(false)}
          title={`Role · ${activeStaff.name}`}
          subtitle="Page & Dashboard visibility permissions"
          size="md"
          footer={
            <button type="button" className="btn btn-blue" onClick={() => setRbacOpen(false)}>
              Save Permissions
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <strong style={{ fontSize: 12.5 }}>Pages</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                {RBAC_PAGES.map((pg) => (
                  <label key={pg} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={allowedPages.includes(pg)}
                      onChange={() =>
                        setAllowedPages((prev) =>
                          prev.includes(pg) ? prev.filter((x) => x !== pg) : [...prev, pg]
                        )
                      }
                    />
                    {pg}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <strong style={{ fontSize: 12.5 }}>Dashboard Columns &amp; Actions</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                {RBAC_DASHBOARD_COLS.map((col) => (
                  <label key={col} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={allowedCols.includes(col)}
                      onChange={() =>
                        setAllowedCols((prev) =>
                          prev.includes(col) ? prev.filter((x) => x !== col) : [...prev, col]
                        )
                      }
                    />
                    {col}
                  </label>
                ))}
              </div>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={commAll}
                onChange={(e) => setCommAll(e.target.checked)}
              />
              Commission All (View all staff commissions)
            </label>
          </div>
        </Modal>
      </div>
    );
  }

  // STAFF DIRECTORY (/staff)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar">
        <strong style={{ fontSize: 15 }}>Staff Directory ({staff.length})</strong>
        <button
          type="button"
          className="btn"
          style={{
            backgroundColor: 'var(--action-rose)',
            borderColor: 'var(--action-rose)',
            color: '#ffffff',
          }}
          onClick={() => setAddOpen(true)}
        >
          <Plus size={15} />
          Add Staff
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
          gap: 12,
        }}
      >
        {staff.map((st) => (
          <div key={st.id} className="card">
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14.5 }}>{st.name}</strong>
                <span
                  className="badge"
                  style={{
                    background: 'var(--action-rose-subtle)',
                    color: 'var(--action-rose)',
                  }}
                >
                  <UserCheck size={12} />
                  {st.role.replace('_', ' ')}
                </span>
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {st.specialty ?? 'General Clinic Operations'}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 12 }}>
                  Commission: {Math.round(st.commissionRate * 100)}%
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigate(`/staff/${st.id}/performance`)}
                >
                  <TrendingUp size={13} />
                  Performance
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Staff Member"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>Cancel</button>
            <button type="submit" form="add-staff-form" className="btn btn-blue">Save Staff</button>
          </>
        }
      >
        <form id="add-staff-form" onSubmit={handleAddStaff} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group">
            <label>Full Name *</label>
            <input className="input" value={stName} onChange={(e) => setStName(e.target.value)} required />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Role *</label>
              <select className="select" value={stRole} onChange={(e) => setStRole(e.target.value as StaffRole)}>
                <option value="doctor">Doctor</option>
                <option value="therapist">Therapist / Nurse</option>
                <option value="front_desk">Front Desk</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div className="form-group">
              <label>Default Commission (%)</label>
              <input type="number" min="0" max="100" className="input mono" value={stComm} onChange={(e) => setStComm(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label>Specialty</label>
            <input className="input" value={stSpec} onChange={(e) => setStSpec(e.target.value)} placeholder="e.g. Injectables & Laser" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
