import { MinusCircle, Plus, Ticket, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
import type { Patient, PatientPackage, StaffMember } from '../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatDateDdMmYyyy,
  formatKhr,
  formatUsd,
} from '../utils/format';

export function PackagesPage() {
  const [tab, setTab] = useState<'packages' | 'staff'>('packages');
  const [packages, setPackages] = useState<PatientPackage[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // New Package Modal
  const [newOpen, setNewOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [pkgName, setPkgName] = useState('');
  const [sessions, setSessions] = useState('5');
  const [priceUsd, setPriceUsd] = useState('500');
  const [expiresAt, setExpiresAt] = useState('');

  const loadData = useCallback(async () => {
    const [pkgs, pats, stf] = await Promise.all([
      services.packages.listAll(),
      services.patients.listOverview(),
      services.staff.listActive(),
    ]);
    setPackages(pkgs);
    setPatients(pats.map((p) => p.patient));
    setStaff(stf);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.id, p])),
    [patients]
  );

  const handleCreatePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientId || !pkgName.trim()) return;
    const total = Math.max(1, Number(sessions) || 1);
    await services.packages.create({
      patientId,
      packageName: pkgName.trim(),
      totalSessions: total,
      remainingSessions: total,
      purchasePriceUsd: Number(priceUsd) || 0,
      expiresAt: expiresAt || undefined,
    });
    setNewOpen(false);
    setPkgName('');
    await loadData();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${tab === 'packages' ? 'active' : ''}`}
            onClick={() => setTab('packages')}
          >
            Packages &amp; Memberships ({packages.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${tab === 'staff' ? 'active' : ''}`}
            onClick={() => setTab('staff')}
          >
            Staff Directory ({staff.length})
          </button>
        </div>

        {tab === 'packages' && (
          <button
            type="button"
            className="btn btn-blue"
            onClick={() => {
              setPatientId(patients[0]?.id ?? '');
              setNewOpen(true);
            }}
          >
            <Plus size={15} />
            Assign Package
          </button>
        )}
      </div>

      {tab === 'packages' && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Package</th>
                  <th>Balance</th>
                  <th>Value (USD / KHR)</th>
                  <th>Purchased</th>
                  <th>Expires</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((pk) => {
                  const pat = patientMap[pk.patientId];
                  return (
                    <tr key={pk.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {pat?.name ?? pk.patientId}
                        </div>
                        <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {pat?.phone ?? ''}
                        </div>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Ticket size={14} style={{ color: 'var(--accent)' }} />
                          {pk.packageName}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge mono ${
                            pk.remainingSessions > 0
                              ? 'badge-teal'
                              : 'badge-neutral'
                          }`}
                        >
                          {pk.remainingSessions} / {pk.totalSessions} sessions
                        </span>
                      </td>
                      <td className="mono">
                        <div>{formatUsd(pk.purchasePriceUsd)}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {formatKhr(pk.purchasePriceUsd * DEFAULT_KHR_RATE)}
                        </div>
                      </td>
                      <td className="mono">
                        {formatDateDdMmYyyy(pk.purchasedAt)}
                      </td>
                      <td className="mono">
                        {pk.expiresAt
                          ? formatDateDdMmYyyy(pk.expiresAt)
                          : 'No expiry'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={pk.remainingSessions === 0}
                          onClick={async () => {
                            await services.packages.deductSession(pk.id);
                            await loadData();
                          }}
                        >
                          <MinusCircle size={13} />
                          Deduct 1 Session
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 12,
          }}
        >
          {staff.map((st) => (
            <div key={st.id} className="card">
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 14 }}>{st.name}</strong>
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
                <div style={{ fontSize: 12 }} className="mono">
                  Default Commission: {Math.round(st.commissionRate * 100)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Assign Prepaid Package"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setNewOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="pkg-form" className="btn btn-blue">
              Save Package
            </button>
          </>
        }
      >
        <form id="pkg-form" onSubmit={handleCreatePackage} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group">
            <label>Patient *</label>
            <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.phone})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Package Name *</label>
            <input className="input" value={pkgName} onChange={(e) => setPkgName(e.target.value)} placeholder="e.g. Pico Laser (5 Sessions)" required />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>Total Sessions *</label>
              <input type="number" min="1" className="input mono" value={sessions} onChange={(e) => setSessions(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Price (USD) *</label>
              <input type="number" min="0" step="0.01" className="input mono" value={priceUsd} onChange={(e) => setPriceUsd(e.target.value)} required />
            </div>
          </div>
          <div className="form-group">
            <label>Expiry Date (Optional)</label>
            <DatePicker value={expiresAt} onChange={setExpiresAt} placeholder="dd/mm/yyyy" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
