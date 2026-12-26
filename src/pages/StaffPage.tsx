import {
  Activity,
  ArrowLeft,
  Award,
  DollarSign,
  FileText,
  Filter,
  Mail,
  Phone,
  Plus,
  Search,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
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
  'Assigned Doctor(s)',
  'Date',
  'Quick Actions',
  'Notes',
  'Appt',
];

function roleLabel(role: StaffRole): string {
  switch (role) {
    case 'doctor':
      return 'Dr';
    case 'nurse':
    case 'therapist':
      return 'Nurse';
    case 'receptionist':
    case 'front_desk':
      return 'Receptionist';
    case 'admin':
    case 'manager':
      return 'Admin';
    default:
      return role;
  }
}

export function StaffPage() {
  const { id: perfStaffId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invoices, setInvoices] = useState<PosTransaction[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [stName, setStName] = useState('');
  const [stRole, setStRole] = useState<StaffRole>('doctor');
  const [stSpec, setStSpec] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stPassword, setStPassword] = useState('');
  const [stComm, setStComm] = useState('15');

  // Performance Filters & RBAC Modal
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [rbacOpen, setRbacOpen] = useState(false);
  const [allowedPages, setAllowedPages] = useState<string[]>(RBAC_PAGES);
  const [allowedCols, setAllowedCols] = useState<string[]>(RBAC_DASHBOARD_COLS);
  const [commAll, setCommAll] = useState(true);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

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
    if (!stName.trim() || !stPhone.trim() || stPassword.length < 10) return;
    await services.staff.create({
      name: stName.trim(),
      role: stRole,
      specialty: stSpec.trim() || undefined,
      phone: stPhone.trim(),
      email: stEmail.trim() || undefined,
      commissionRate: (Number(stComm) || 0) / 100,
    });
    setAddOpen(false);
    setStName('');
    setStSpec('');
    setStPhone('');
    setStEmail('');
    setStPassword('');
    await loadData();
    showToast('Staff account created');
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
      if (appliedFrom && d < appliedFrom) return false;
      if (appliedTo && d > appliedTo) return false;
      if (
        invSearch.trim() &&
        !inv.patientName.toLowerCase().includes(invSearch.trim().toLowerCase()) &&
        !inv.receiptNumber.toLowerCase().includes(invSearch.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const uniquePatients = new Set(staffInvoices.map((i) => i.patientName)).size;
    const paidTotal = staffInvoices.reduce((s, i) => s + i.paidUsd, 0);
    const commTotal = staffInvoices.reduce((s, i) => s + (i.commissionUsd ?? 0), 0);
    const totalIncome = paidTotal + commTotal;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {toast && <div className="toast-banner">{toast}</div>}

        <div>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/staff')}
          >
            <ArrowLeft size={15} />
            Back to StaffList
          </button>
        </div>

        {/* Profile Header Banner */}
        <div
          className="card"
          style={{
            background: 'linear-gradient(to right, rgba(239, 246, 255, 0.6), #ffffff)',
            padding: 20,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 16,
                  background: '#dbeafe',
                  border: '1px solid #bfdbfe',
                  color: '#3b82f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={34} />
              </div>
              <span
                className="badge badge-success mono"
                style={{
                  position: 'absolute',
                  bottom: -6,
                  right: -8,
                  fontSize: 10,
                  fontWeight: 800,
                }}
              >
                {Math.round(activeStaff.commissionRate * 100)}% COMM
              </span>
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--action-blue)', letterSpacing: '0.06em' }}>
                PERFORMANCE DETAILS
              </div>
              <h2 style={{ margin: '2px 0 4px', fontSize: 22, fontWeight: 800 }}>
                {activeStaff.name}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12.5, color: 'var(--text-muted)' }}>
                <span>{activeStaff.specialty ?? roleLabel(activeStaff.role)}</span>
                {activeStaff.phone && <span className="mono">{activeStaff.phone}</span>}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: 10,
              background: 'var(--bg-surface)',
              padding: 12,
              borderRadius: 14,
              border: '1px solid var(--border-color)',
            }}
          >
            <div className="form-group" style={{ width: 145 }}>
              <label>FROM DATE</label>
              <DatePicker value={fromDate} onChange={setFromDate} placeholder="dd/mm/yyyy" />
            </div>
            <div className="form-group" style={{ width: 145 }}>
              <label>TO DATE</label>
              <DatePicker value={toDate} onChange={setToDate} placeholder="dd/mm/yyyy" />
            </div>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => {
                setAppliedFrom(fromDate);
                setAppliedTo(toDate);
              }}
            >
              <Filter size={14} />
              Apply Filter
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setRbacOpen(true)}
            >
              <Shield size={14} />
              Role
            </button>
          </div>
        </div>

        {/* 5 KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
          }}
        >
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ padding: 7, borderRadius: 10, background: '#eef2ff', color: '#4f46e5' }}>
                <Users size={15} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)' }}>PATIENTS</span>
            </div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 800 }}>{uniquePatients}</div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ padding: 7, borderRadius: 10, background: '#f8fafc', color: '#475569' }}>
                <FileText size={15} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)' }}>INVOICES</span>
            </div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 800 }}>{staffInvoices.length}</div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ padding: 7, borderRadius: 10, background: '#ecfdf5', color: '#059669' }}>
                <DollarSign size={15} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)' }}>PAID AMT TOTAL</span>
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 800 }}>{formatUsd(paidTotal)}</div>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ padding: 7, borderRadius: 10, background: '#faf5ff', color: '#9333ea' }}>
                <Activity size={15} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)' }}>TOTAL COMMISSION</span>
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 800 }}>{formatUsd(commTotal)}</div>
          </div>

          <div
            className="card"
            style={{
              padding: 16,
              background: 'linear-gradient(135deg, #2563eb, #4338ca)',
              borderColor: '#1e40af',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ padding: 7, borderRadius: 10, background: 'rgba(255,255,255,0.2)', color: '#ffffff' }}>
                <Wallet size={15} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#dbeafe' }}>TOTAL INCOME</span>
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 800 }}>{formatUsd(totalIncome)}</div>
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={16} style={{ color: 'var(--action-blue)' }} />
              <h3 className="card-title">Recent Invoices</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="search-box" style={{ minWidth: 200 }}>
                <Search size={14} />
                <input
                  className="search-input"
                  placeholder="Search patient..."
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                />
              </div>
              <span className="badge badge-neutral mono">
                {staffInvoices.length} Records
              </span>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Patient</th>
                  <th style={{ textAlign: 'right' }}>Invoice Amt</th>
                  <th style={{ textAlign: 'right', background: 'rgba(236, 253, 245, 0.5)' }}>Paid Amt</th>
                  <th style={{ textAlign: 'right', background: 'rgba(250, 245, 255, 0.5)' }}>Commission</th>
                  <th style={{ textAlign: 'right', background: 'rgba(239, 246, 255, 0.5)' }}>Income</th>
                </tr>
              </thead>
              <tbody>
                {staffInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                      No invoices found. Adjust your filters or search query.
                    </td>
                  </tr>
                ) : (
                  staffInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="mono">{formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}</td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{inv.patientName}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {inv.receiptNumber}
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatUsd(inv.totalUsd)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#047857', background: 'rgba(236, 253, 245, 0.3)' }}>
                        {formatUsd(inv.paidUsd)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#7e22ce', background: 'rgba(250, 245, 255, 0.3)' }}>
                        {formatUsd(inv.commissionUsd ?? 0)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#1d4ed8', background: 'rgba(239, 246, 255, 0.3)' }}>
                        {formatUsd(inv.paidUsd + (inv.commissionUsd ?? 0))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Role & Permissions Modal */}
        <Modal
          open={rbacOpen}
          onClose={() => setRbacOpen(false)}
          title={`Role · ${activeStaff.name}`}
          subtitle="Configure page visibility and dashboard column permissions for this staff account."
          size="md"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setRbacOpen(false)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-pink"
                onClick={async () => {
                  const perms: Record<string, boolean> = { commAll };
                  RBAC_PAGES.forEach((p) => { perms[`page:${p}`] = allowedPages.includes(p); });
                  RBAC_DASHBOARD_COLS.forEach((c) => { perms[`col:${c}`] = allowedCols.includes(c); });
                  await services.staff.updatePermissions(activeStaff.id, perms);
                  setRbacOpen(false);
                  showToast('Role permissions saved');
                }}
              >
                Save
              </button>
            </>
          }
        >
          <fieldset style={{ border: '1px solid var(--border-lapeau)', borderRadius: 12, padding: 14 }}>
            <legend style={{ fontWeight: 700, fontSize: 12.5, padding: '0 6px' }}>Pages</legend>
            <div className="form-grid-2">
              {RBAC_PAGES.map((p) => (
                <label key={p} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={allowedPages.includes(p)}
                    onChange={(e) =>
                      setAllowedPages((prev) =>
                        e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)
                      )
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset style={{ border: '1px solid var(--border-lapeau)', borderRadius: 12, padding: 14 }}>
            <legend style={{ fontWeight: 700, fontSize: 12.5, padding: '0 6px' }}>Dashboard Columns</legend>
            <div className="form-grid-2">
              {RBAC_DASHBOARD_COLS.map((c) => (
                <label key={c} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={allowedCols.includes(c)}
                    onChange={(e) =>
                      setAllowedCols((prev) =>
                        e.target.checked ? [...prev, c] : prev.filter((x) => x !== c)
                      )
                    }
                  />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset style={{ border: '1px solid var(--border-lapeau)', borderRadius: 12, padding: 14 }}>
            <legend style={{ fontWeight: 700, fontSize: 12.5, padding: '0 6px' }}>Commission</legend>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={commAll}
                onChange={(e) => setCommAll(e.target.checked)}
              />
              Commission All
            </label>
          </fieldset>
        </Modal>
      </div>
    );
  }

  // STAFF DIRECTORY (/staff)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      <div
        className="card"
        style={{
          padding: 22,
          borderRadius: 24,
          borderColor: 'var(--border-lapeau)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <h2 className="serif" style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>
            StaffList
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Manage staff profiles and role-based accounts. Click a specialist to view performance.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-pink btn-lg"
          onClick={() => setAddOpen(true)}
        >
          <Plus size={16} />
          Add Staff
        </button>
      </div>

      <div className="form-grid-2" style={{ gap: 18 }}>
        {staff.map((s) => (
          <div
            key={s.id}
            className="card"
            onClick={() => navigate(`/staff/${s.id}/performance`)}
            style={{
              padding: 20,
              borderRadius: 24,
              borderColor: 'var(--border-lapeau)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
            }}
          >
            <div
              style={{
                width: 108,
                height: 108,
                borderRadius: 16,
                background: 'rgba(224, 108, 156, 0.1)',
                border: '1px solid rgba(224, 108, 156, 0.2)',
                color: 'var(--lapeau-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Users size={38} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>
                {s.name}
              </div>

              <span className="badge badge-rose" style={{ marginBottom: 8 }}>
                <Award size={13} />
                {roleLabel(s.role)}
                {s.specialty ? ` · ${s.specialty}` : ''}
              </span>

              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                {s.hasLoginAccount ? 'Has login account' : 'No login account'}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
                <Phone size={13} />
                <span className="mono">{s.phone ?? '—'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                <Mail size={13} />
                <span style={{ fontStyle: s.email ? 'normal' : 'italic', opacity: s.email ? 1 : 0.6 }}>
                  {s.email ?? 'Not provided'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Staff Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Staff"
        subtitle="Create a staff profile and clinic login account"
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="add-staff-form" className="btn btn-lapeau-gradient">
              Create Staff &amp; Account
            </button>
          </>
        }
      >
        <form id="add-staff-form" className="form-grid-2" onSubmit={handleAddStaff}>
          <div className="form-group">
            <label>Full Name *</label>
            <input
              className="input"
              required
              placeholder="Staff name"
              value={stName}
              onChange={(e) => setStName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Specialization</label>
            <input
              className="input"
              placeholder="e.g. Plastic Surgeon, Dermatology"
              value={stSpec}
              onChange={(e) => setStSpec(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Login Phone *</label>
            <input
              className="input"
              type="tel"
              required
              placeholder="Phone number for login"
              value={stPhone}
              onChange={(e) => setStPhone(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Email (Optional)</label>
            <input
              className="input"
              type="email"
              placeholder="email@refineaesthetics.com"
              value={stEmail}
              onChange={(e) => setStEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Password * (min 10 chars)</label>
            <input
              className="input"
              type="password"
              required
              minLength={10}
              placeholder="At least 10 characters"
              value={stPassword}
              onChange={(e) => setStPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Role *</label>
            <select
              className="select"
              value={stRole}
              onChange={(e) => setStRole(e.target.value as StaffRole)}
            >
              <option value="doctor">Dr</option>
              <option value="nurse">Nurse</option>
              <option value="receptionist">Receptionist</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Default Commission Rate (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              className="input mono"
              placeholder="e.g. 15"
              value={stComm}
              onChange={(e) => setStComm(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
