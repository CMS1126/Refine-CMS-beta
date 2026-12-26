import {
  ArrowLeft,
  CalendarPlus,
  Check,
  FileText,
  Pill,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { services } from '../services';
import type { PatientDetailBundle } from '../services/types';
import type {
  PaymentMethod,
  PosTransaction,
  PrescriptionItem,
  ServiceItem,
  StaffMember,
} from '../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatDateDdMmYyyy,
  formatKhr,
  formatPhone,
  formatUsd,
  getTodayIso,
} from '../utils/format';
import './PatientDetailPage.css';

type DetailTab =
  | 'notes'
  | 'treatments'
  | 'records'
  | 'invoices'
  | 'deposits'
  | 'prescriptions'
  | 'appointments'
  | 'documents';

const TABS: Array<{ id: DetailTab; label: string }> = [
  { id: 'notes', label: 'Medical History / Notes' },
  { id: 'treatments', label: 'Treatment History' },
  { id: 'records', label: 'Patient Records' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'deposits', label: 'Deposits' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'documents', label: 'Documents' },
];

function computeAge(dobIso?: string): string {
  if (!dobIso) return '—';
  const [y, m, d] = dobIso.split('-').map(Number);
  if (!y || !m || !d) return '—';
  const now = new Date();
  let age = now.getFullYear() - y;
  if (
    now.getMonth() + 1 < m ||
    (now.getMonth() + 1 === m && now.getDate() < d)
  ) {
    age -= 1;
  }
  return `${age} yrs`;
}

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialTab = (searchParams.get('tab') as DetailTab) || 'notes';
  const [bundle, setBundle] = useState<PatientDetailBundle | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [activeTab, setActiveTab] = useState<DetailTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'notes'
  );
  const [loading, setLoading] = useState(true);

  // Notes & Allergies
  const [noteInput, setNoteInput] = useState('');
  const [allergyInput, setAllergyInput] = useState('');

  // Clinical Record Modal
  const [recordOpen, setRecordOpen] = useState(false);
  const [recDiagnosis, setRecDiagnosis] = useState('');
  const [recTreatment, setRecTreatment] = useState('');
  const [recCostUsd, setRecCostUsd] = useState('0');
  const [recNotes, setRecNotes] = useState('');

  // Prescription Modal
  const [rxOpen, setRxOpen] = useState(false);
  const [rxMed, setRxMed] = useState('');
  const [rxMorn, setRxMorn] = useState('1');
  const [rxAft, setRxAft] = useState('0');
  const [rxNight, setRxNight] = useState('1');
  const [rxDays, setRxDays] = useState('7');
  const [rxInst, setRxInst] = useState('');

  // Deposit Modal
  const [depOpen, setDepOpen] = useState(false);
  const [depAmount, setDepAmount] = useState('100');
  const [depMethod, setDepMethod] = useState<PaymentMethod>('cash');
  const [depNote, setDepNote] = useState('');

  // Appointment Modal
  const [apptOpen, setApptOpen] = useState(false);
  const [apptDate, setApptDate] = useState(getTodayIso());
  const [apptTime, setApptTime] = useState('14:00');
  const [apptProv, setApptProv] = useState('');
  const [apptSrv, setApptSrv] = useState('');

  // Invoice Print Preview Modal
  const [viewInvoice, setViewInvoice] = useState<PosTransaction | null>(null);

  const loadBundle = useCallback(async () => {
    if (!id) return;
    const [b, staffList, catList] = await Promise.all([
      services.patients.getDetailBundle(id),
      services.staff.listActive(),
      services.catalog.listActive(),
    ]);
    setBundle(b);
    setStaff(staffList);
    setCatalog(catList);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  const staffMap = useMemo(
    () => Object.fromEntries(staff.map((s) => [s.id, s])),
    [staff]
  );
  const catalogMap = useMemo(
    () => Object.fromEntries(catalog.map((c) => [c.id, c])),
    [catalog]
  );

  if (loading) {
    return (
      <div className="card">
        <div className="card-body">Loading patient profile…</div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="card">
        <div className="card-body">
          Patient not found.{' '}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigate('/')}
          >
            Back to Patients
          </button>
        </div>
      </div>
    );
  }

  const { patient } = bundle;
  const specialistName = patient.assignedSpecialistId
    ? staffMap[patient.assignedSpecialistId]?.name ?? 'Unassigned'
    : 'Unassigned';

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await services.patients.addNote(
      patient.id,
      noteInput.trim(),
      user?.name ?? 'Staff'
    );
    setNoteInput('');
    await loadBundle();
  };

  const handleAddAllergy = async (e: FormEvent) => {
    e.preventDefault();
    const val = allergyInput.trim();
    if (!val) return;
    await services.patients.update(patient.id, {
      allergies: [...patient.allergies, val],
    });
    setAllergyInput('');
    await loadBundle();
  };

  const handleAddClinicalRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!recDiagnosis.trim() || !recTreatment.trim()) return;
    await services.patients.addClinicalRecord({
      patientId: patient.id,
      date: getTodayIso(),
      doctorName: user?.name ?? specialistName,
      diagnosis: recDiagnosis.trim(),
      treatment: recTreatment.trim(),
      costUsd: Number(recCostUsd) || 0,
      notes: recNotes.trim() || undefined,
    });
    setRecordOpen(false);
    setRecDiagnosis('');
    setRecTreatment('');
    setRecCostUsd('0');
    setRecNotes('');
    setActiveTab('records');
    await loadBundle();
  };

  const handleAddPrescription = async (e: FormEvent) => {
    e.preventDefault();
    if (!rxMed.trim()) return;
    const m = Number(rxMorn) || 0;
    const a = Number(rxAft) || 0;
    const n = Number(rxNight) || 0;
    const d = Number(rxDays) || 1;
    const item: PrescriptionItem = {
      medicineName: rxMed.trim(),
      morning: m,
      afternoon: a,
      night: n,
      days: d,
      totalQty: (m + a + n) * d,
    };
    await services.patients.addPrescription({
      patientId: patient.id,
      date: getTodayIso(),
      doctorName: user?.name ?? specialistName,
      items: [item],
      instructions: rxInst.trim() || undefined,
    });
    setRxOpen(false);
    setRxMed('');
    setRxInst('');
    setActiveTab('prescriptions');
    await loadBundle();
  };

  const handleAddDeposit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(depAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    await services.patients.addDeposit({
      patientId: patient.id,
      date: getTodayIso(),
      amountUsd: amt,
      method: depMethod,
      note: depNote.trim() || undefined,
    });
    setDepOpen(false);
    setDepNote('');
    setActiveTab('deposits');
    await loadBundle();
  };

  const handleAddAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (!apptDate || !apptTime) return;
    await services.appointments.create({
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      date: apptDate,
      time: apptTime,
      providerId: apptProv || undefined,
      treatmentId: apptSrv || undefined,
      status: 'booked',
    });
    setApptOpen(false);
    setActiveTab('appointments');
    await loadBundle();
  };

  return (
    <div className="patient-detail">
      {/* Top Bar */}
      <div className="detail-topbar">
        <div className="detail-identity">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigate('/')}
          >
            <ArrowLeft size={14} />
            Back to Patients
          </button>
          <h2 className="detail-name">{patient.name}</h2>
          <span className="badge badge-neutral mono">{patient.code}</span>
          {patient.isPackageMember && (
            <span className="badge badge-teal">Package Member</span>
          )}
          <span
            className={`badge ${
              patient.consentSigned ? 'badge-success' : 'badge-warning'
            }`}
          >
            <ShieldCheck size={12} />
            {patient.consentSigned ? 'Consent Signed' : 'Consent Pending'}
          </span>
        </div>

        <div className="quick-actions-bar">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setActiveTab('invoices')}
          >
            <FileText size={13} />
            Invoice History
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setRxOpen(true)}
          >
            <Pill size={13} />
            Prescription
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setRecordOpen(true)}
          >
            <Plus size={13} />
            Clinical Record
          </button>
          <button
            type="button"
            className="btn btn-sm btn-blue"
            onClick={() => setApptOpen(true)}
          >
            <CalendarPlus size={13} />
            Book Appt
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <section className="detail-summary-grid">
        <div className="summary-card">
          <span className="summary-label">Age &amp; Gender</span>
          <span className="summary-value">
            {computeAge(patient.dateOfBirth)} · {patient.gender ?? '—'}
          </span>
          <span className="summary-sub mono">
            DOB:{' '}
            {patient.dateOfBirth
              ? formatDateDdMmYyyy(patient.dateOfBirth)
              : '—'}
          </span>
        </div>

        <div className="summary-card">
          <span className="summary-label">Contact &amp; Address</span>
          <span className="summary-value mono">
            {formatPhone(patient.phone)}
          </span>
          <span className="summary-sub">{patient.address ?? 'No address'}</span>
        </div>

        <div className="summary-card">
          <span className="summary-label">Assigned Specialist</span>
          <span className="summary-value">{specialistName}</span>
          <span className="summary-sub">
            Active Packages: {bundle.packages.length}
          </span>
        </div>

        <div className="summary-card">
          <span className="summary-label">Total Billed &amp; Balance</span>
          <span
            className="summary-value mono"
            style={{
              color:
                bundle.balanceDueUsd > 0
                  ? 'var(--status-danger-text)'
                  : 'var(--status-success-text)',
            }}
          >
            Due: {formatUsd(bundle.balanceDueUsd)}
          </span>
          <span className="summary-sub mono">
            Billed: {formatUsd(bundle.originalTotalUsd)} (
            {formatKhr(bundle.originalTotalUsd * DEFAULT_KHR_RATE)})
          </span>
        </div>
      </section>

      {/* 8 Sub-Tabs */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="tabs-strip" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Medical History / Notes */}
          {activeTab === 'notes' && (
            <div className="detail-list">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-subtle)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: 12.5 }}>Allergies:</strong>
                  {patient.allergies.length === 0 ? (
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      None recorded
                    </span>
                  ) : (
                    patient.allergies.map((a) => (
                      <span key={a} className="badge badge-danger">
                        {a}
                      </span>
                    ))
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <form onSubmit={handleAddAllergy} style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      style={{ height: 28, width: 170 }}
                      placeholder="Add allergy…"
                      value={allergyInput}
                      onChange={(e) => setAllergyInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-sm">
                      Add
                    </button>
                  </form>
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      patient.consentSigned ? '' : 'btn-primary'
                    }`}
                    onClick={async () => {
                      await services.patients.update(patient.id, {
                        consentSigned: !patient.consentSigned,
                        consentDate: !patient.consentSigned
                          ? getTodayIso()
                          : undefined,
                      });
                      await loadBundle();
                    }}
                  >
                    {patient.consentSigned ? 'Revoke Consent' : 'Mark Consent Signed'}
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddNote} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Add medical history or consultation note…"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-blue">
                  Add Note
                </button>
              </form>

              {bundle.notes.map((n) => (
                <div key={n.id} className="detail-item-card">
                  <div className="detail-item-top">
                    <span
                      style={{
                        textDecoration: n.done ? 'line-through' : 'none',
                      }}
                    >
                      {n.content}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={async () => {
                          await services.patients.toggleNoteDone(n.id);
                          await loadBundle();
                        }}
                      >
                        <Check size={12} />
                        {n.done ? 'Done' : 'Mark Done'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        onClick={async () => {
                          await services.patients.deleteNote(n.id);
                          await loadBundle();
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <span className="summary-sub">
                    <span className="mono">{formatDateDdMmYyyy(n.date)}</span> ·{' '}
                    {n.authorName}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Tab 2: Treatment History */}
          {activeTab === 'treatments' && (
            <div className="detail-list">
              {bundle.packages.length > 0 && (
                <div className="detail-item-card">
                  <strong style={{ fontSize: 13 }}>Active Package Balances</strong>
                  {bundle.packages.map((pk) => (
                    <div key={pk.id} className="detail-item-top">
                      <span>{pk.packageName}</span>
                      <span className="badge badge-teal mono">
                        {pk.remainingSessions} / {pk.totalSessions} sessions left
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Treatment</th>
                      <th>Provider</th>
                      <th>Invoice</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.treatments.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                          No treatments recorded yet.
                        </td>
                      </tr>
                    ) : (
                      bundle.treatments.map((tr) => (
                        <tr key={tr.id}>
                          <td className="mono">{formatDateDdMmYyyy(tr.date)}</td>
                          <td>
                            <div>{tr.treatmentName}</div>
                            {tr.notes && (
                              <div className="summary-sub">{tr.notes}</div>
                            )}
                          </td>
                          <td>{tr.providerName}</td>
                          <td className="mono">{tr.invoiceNumber ?? '—'}</td>
                          <td className="mono">{formatUsd(tr.totalUsd)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: Clinical Records */}
          {activeTab === 'records' && (
            <div className="detail-list">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-blue"
                  onClick={() => setRecordOpen(true)}
                >
                  <Plus size={13} />
                  New Clinical Record
                </button>
              </div>
              {bundle.clinicalRecords.length === 0 ? (
                <div className="summary-sub">No clinical records yet.</div>
              ) : (
                bundle.clinicalRecords.map((rec) => (
                  <div key={rec.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <strong>{rec.diagnosis}</strong>
                      <span className="badge badge-neutral mono">
                        {formatDateDdMmYyyy(rec.date)} · {formatUsd(rec.costUsd)}
                      </span>
                    </div>
                    <div>Treatment: {rec.treatment}</div>
                    <div className="summary-sub">
                      Doctor: {rec.doctorName}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 4: Invoices */}
          {activeTab === 'invoices' && (
            <div className="detail-list">
              {bundle.invoices.length === 0 ? (
                <div className="summary-sub">No invoices yet.</div>
              ) : (
                bundle.invoices.map((inv) => (
                  <div key={inv.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <div>
                        <strong className="mono">{inv.receiptNumber}</strong>{' '}
                        <span className="summary-sub mono">
                          · {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className={`badge ${
                            inv.balanceDueUsd > 0
                              ? 'badge-warning'
                              : 'badge-success'
                          }`}
                        >
                          {inv.balanceDueUsd > 0 ? 'PARTIAL' : 'PAID'}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setViewInvoice(inv)}
                        >
                          <Printer size={12} />
                          View / Print
                        </button>
                      </div>
                    </div>
                    <div className="summary-sub">
                      Total:{' '}
                      <span className="mono">{formatUsd(inv.totalUsd)}</span> ·
                      Paid:{' '}
                      <span className="mono">{formatUsd(inv.paidUsd)}</span> ·
                      Due:{' '}
                      <span className="mono">
                        {formatUsd(inv.balanceDueUsd)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 5: Deposits */}
          {activeTab === 'deposits' && (
            <div className="detail-list">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-blue"
                  onClick={() => setDepOpen(true)}
                >
                  <Plus size={13} />
                  Add Deposit
                </button>
              </div>
              {bundle.deposits.length === 0 ? (
                <div className="summary-sub">No deposits recorded.</div>
              ) : (
                bundle.deposits.map((dep) => (
                  <div key={dep.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <span className="mono">
                        {formatUsd(dep.amountUsd)} (
                        {formatKhr(dep.amountUsd * DEFAULT_KHR_RATE)})
                      </span>
                      <span className="badge badge-teal">
                        {dep.method.toUpperCase()}
                      </span>
                    </div>
                    <span className="summary-sub">
                      <span className="mono">
                        {formatDateDdMmYyyy(dep.date)}
                      </span>
                      {dep.note ? ` · ${dep.note}` : ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 6: Prescriptions */}
          {activeTab === 'prescriptions' && (
            <div className="detail-list">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-blue"
                  onClick={() => setRxOpen(true)}
                >
                  <Plus size={13} />
                  New Prescription
                </button>
              </div>
              {bundle.prescriptions.length === 0 ? (
                <div className="summary-sub">No prescriptions yet.</div>
              ) : (
                bundle.prescriptions.map((rx) => (
                  <div key={rx.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <strong>{rx.doctorName}</strong>
                      <span className="summary-sub mono">
                        {formatDateDdMmYyyy(rx.date)}
                      </span>
                    </div>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Medicine</th>
                            <th>Morn</th>
                            <th>Aft</th>
                            <th>Night</th>
                            <th>Days</th>
                            <th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rx.items.map((item, idx) => (
                            <tr key={idx}>
                              <td>{item.medicineName}</td>
                              <td className="mono">{item.morning}</td>
                              <td className="mono">{item.afternoon}</td>
                              <td className="mono">{item.night}</td>
                              <td className="mono">{item.days}</td>
                              <td className="mono">{item.totalQty}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {rx.instructions && (
                      <span className="summary-sub">
                        Instructions: {rx.instructions}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 7: Appointments */}
          {activeTab === 'appointments' && (
            <div className="detail-list">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-blue"
                  onClick={() => setApptOpen(true)}
                >
                  <Plus size={13} />
                  New Appointment
                </button>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Treatment</th>
                      <th>Provider</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.appointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                          No appointments for this patient.
                        </td>
                      </tr>
                    ) : (
                      bundle.appointments.map((apt) => (
                        <tr key={apt.id}>
                          <td className="mono">
                            {formatDateDdMmYyyy(apt.date)}
                          </td>
                          <td className="mono">{apt.time}</td>
                          <td>
                            {apt.treatmentId
                              ? catalogMap[apt.treatmentId]?.name ?? '—'
                              : '—'}
                          </td>
                          <td>
                            {apt.providerId
                              ? staffMap[apt.providerId]?.name ?? 'Unassigned'
                              : 'Unassigned'}
                          </td>
                          <td>
                            <span className="badge badge-teal">
                              {apt.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 8: Documents */}
          {activeTab === 'documents' && (
            <div className="detail-list">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <label className="btn btn-sm btn-blue" style={{ cursor: 'pointer' }}>
                  <Upload size={13} />
                  Upload File
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      await services.patients.addDocument({
                        patientId: patient.id,
                        fileName: file.name,
                        fileType: file.type || 'application/octet-stream',
                        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
                        uploadedAt: getTodayIso(),
                      });
                      await loadBundle();
                    }}
                  />
                </label>
              </div>
              {bundle.documents.length === 0 ? (
                <div className="summary-sub">No documents uploaded yet.</div>
              ) : (
                bundle.documents.map((doc) => (
                  <div key={doc.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <strong>{doc.fileName}</strong>
                      <span className="badge badge-neutral mono">
                        {doc.sizeLabel} · {formatDateDdMmYyyy(doc.uploadedAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clinical Record Modal */}
      <Modal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="New Clinical Record"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRecordOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="rec-form" className="btn btn-blue">
              Save Record
            </button>
          </>
        }
      >
        <form id="rec-form" onSubmit={handleAddClinicalRecord} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group">
            <label>Diagnosis *</label>
            <input className="input" value={recDiagnosis} onChange={(e) => setRecDiagnosis(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Treatment Plan *</label>
            <input className="input" value={recTreatment} onChange={(e) => setRecTreatment(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Estimated Cost (USD)</label>
            <input type="number" step="0.01" className="input mono" value={recCostUsd} onChange={(e) => setRecCostUsd(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Notes</label>
            <textarea className="textarea" rows={2} value={recNotes} onChange={(e) => setRecNotes(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Prescription Modal */}
      <Modal
        open={rxOpen}
        onClose={() => setRxOpen(false)}
        title="New Prescription"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRxOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="rx-form" className="btn btn-blue">
              Save Prescription
            </button>
          </>
        }
      >
        <form id="rx-form" onSubmit={handleAddPrescription} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group">
            <label>Medicine Name *</label>
            <input className="input" value={rxMed} onChange={(e) => setRxMed(e.target.value)} required />
          </div>
          <div className="form-grid-2">
            <div className="form-group"><label>Morning</label><input type="number" min="0" className="input mono" value={rxMorn} onChange={(e) => setRxMorn(e.target.value)} /></div>
            <div className="form-group"><label>Afternoon</label><input type="number" min="0" className="input mono" value={rxAft} onChange={(e) => setRxAft(e.target.value)} /></div>
            <div className="form-group"><label>Night</label><input type="number" min="0" className="input mono" value={rxNight} onChange={(e) => setRxNight(e.target.value)} /></div>
            <div className="form-group"><label>Days</label><input type="number" min="1" className="input mono" value={rxDays} onChange={(e) => setRxDays(e.target.value)} /></div>
          </div>
          <div className="form-group">
            <label>Special Instructions</label>
            <textarea className="textarea" rows={2} value={rxInst} onChange={(e) => setRxInst(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Deposit Modal */}
      <Modal
        open={depOpen}
        onClose={() => setDepOpen(false)}
        title="Add Patient Deposit"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDepOpen(false)}>Cancel</button>
            <button type="submit" form="dep-form" className="btn btn-blue">Save Deposit</button>
          </>
        }
      >
        <form id="dep-form" onSubmit={handleAddDeposit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group">
            <label>Amount (USD) · <span className="mono">{formatKhr(Number(depAmount || 0) * DEFAULT_KHR_RATE)}</span></label>
            <input type="number" step="0.01" min="1" className="input mono" value={depAmount} onChange={(e) => setDepAmount(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Method</label>
            <select className="select" value={depMethod} onChange={(e) => setDepMethod(e.target.value as PaymentMethod)}>
              <option value="cash">Cash</option>
              <option value="aba">ABA</option>
              <option value="acleda">ACLEDA</option>
              <option value="wing">Wing</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div className="form-group">
            <label>Note</label>
            <input className="input" value={depNote} onChange={(e) => setDepNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Book Appointment Modal */}
      <Modal
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        title={`Book Appointment · ${patient.name}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setApptOpen(false)}>Cancel</button>
            <button type="submit" form="det-appt-form" className="btn btn-blue">Book</button>
          </>
        }
      >
        <form id="det-appt-form" onSubmit={handleAddAppointment} className="form-grid-2">
          <div className="form-group">
            <label>Date *</label>
            <DatePicker value={apptDate} onChange={setApptDate} />
          </div>
          <div className="form-group">
            <label>Time *</label>
            <input className="input mono" value={apptTime} onChange={(e) => setApptTime(e.target.value)} placeholder="14:00" required />
          </div>
          <div className="form-group">
            <label>Provider (Optional)</label>
            <select className="select" value={apptProv} onChange={(e) => setApptProv(e.target.value)}>
              <option value="">Unassigned</option>
              {staff.filter((s) => s.role === 'doctor' || s.role === 'therapist').map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Treatment (Optional)</label>
            <select className="select" value={apptSrv} onChange={(e) => setApptSrv(e.target.value)}>
              <option value="">Select later</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      {/* Dark Navy Printable Invoice Modal */}
      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={`Invoice ${viewInvoice?.receiptNumber ?? ''}`}
        size="md"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={14} />
            Print Invoice
          </button>
        }
      >
        {viewInvoice && (
          <div className="invoice-doc">
            <div className="invoice-doc-header">
              <div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 700 }}>
                  Refine Aesthetics
                </div>
                <div style={{ fontSize: 11.5, opacity: 0.85 }}>Official Clinic Receipt</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontWeight: 600 }}>{viewInvoice.receiptNumber}</div>
                <div className="mono" style={{ fontSize: 11.5, opacity: 0.85 }}>
                  {formatDateDdMmYyyy(viewInvoice.createdAt.slice(0, 10))}
                </div>
              </div>
            </div>
            <div className="invoice-doc-body">
              <div style={{ fontSize: 13 }}>
                <strong>Bill To:</strong> {viewInvoice.patientName} ({patient.code})
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {viewInvoice.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.name}</td>
                      <td className="mono">{item.quantity}</td>
                      <td className="mono">{formatUsd(item.unitPriceUsd)}</td>
                      <td className="mono">{formatUsd(item.unitPriceUsd * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
                <div>
                  <div>Total: <strong className="mono">{formatUsd(viewInvoice.totalUsd)}</strong> ({formatKhr(viewInvoice.totalUsd * DEFAULT_KHR_RATE)})</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div>Paid: <strong className="mono">{formatUsd(viewInvoice.paidUsd)}</strong></div>
                  <div>Balance Due: <strong className="mono">{formatUsd(viewInvoice.balanceDueUsd)}</strong></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
