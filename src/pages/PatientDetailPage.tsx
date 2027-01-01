import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Eye,
  Pen,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  SquarePen,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { InvoiceDocument } from '../components/invoice/InvoiceDocument';
import { ChargeInvoiceModal } from '../components/modals/ChargeInvoiceModal';
import { MedicalHistoryModal } from '../components/modals/MedicalHistoryModal';
import { LaboratoryTab } from '../components/patient/LaboratoryTab';
import { PatientNotebookModal } from '../components/modals/PatientNotebookModal';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { PatientDetailBundle } from '../services/types';
import type {
  ClinicSettings,
  Gender,
  PatientNote,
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
  | 'prescriptions'
  | 'appointments'
  | 'laboratory'
  | 'documents';

const TABS: Array<{ id: DetailTab; label: string }> = [
  { id: 'notes', label: 'Notes' },
  { id: 'treatments', label: 'Treatment History' },
  { id: 'records', label: 'Patient Records' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'laboratory', label: 'Laboratory' },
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
  const { t } = useLanguage();

  const initialTab = (searchParams.get('tab') as DetailTab) || 'notes';
  const [bundle, setBundle] = useState<PatientDetailBundle | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'notes'
  );
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Notes & Allergies
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [editingNotebookNote, setEditingNotebookNote] = useState<PatientNote | null>(null);
  const [medHistoryOpen, setMedHistoryOpen] = useState(false);
  const [editingMedNote, setEditingMedNote] = useState<PatientNote | null>(null);
  const [allergyInput, setAllergyInput] = useState('');

  // Edit Patient Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState<Gender>('Female');
  const [editAddress, setEditAddress] = useState('');
  const [editSpecialist, setEditSpecialist] = useState('');
  const [editRegDate, setEditRegDate] = useState('');
  const [editPhotoDataUrl, setEditPhotoDataUrl] = useState('');
  const [previewNotePhoto, setPreviewNotePhoto] = useState<string | null>(null);

  // Add Treatment Modal
  const [treatOpen, setTreatOpen] = useState(false);
  const [expandedVisitIds, setExpandedVisitIds] = useState<string[]>([]);
  const [treatDate, setTreatDate] = useState(getTodayIso());
  const [treatName, setTreatName] = useState('');
  const [treatAmount, setTreatAmount] = useState('0');
  const [treatNotes, setTreatNotes] = useState('');

  // Receive Payment Modal (from Invoices tab)
  const [payInv, setPayInv] = useState<PosTransaction | null>(null);
  const [payAmt, setPayAmt] = useState('0');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('aba');
  const [payBy, setPayBy] = useState('');
  const [chargeOpen, setChargeOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<PosTransaction | null>(null);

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

  useEffect(() => {
    const refreshSettings = () => {
      void services.settings.get().then(setClinicSettings);
    };
    refreshSettings();
    window.addEventListener('clinic-settings-updated', refreshSettings);
    return () => window.removeEventListener('clinic-settings-updated', refreshSettings);
  }, []);

  useEffect(() => {
    if (viewInvoice) {
      void services.settings.get().then(setClinicSettings);
    }
  }, [viewInvoice]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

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

  const openEditPatientModal = () => {
    setEditName(patient.name);
    setEditPhone(patient.phone);
    setEditGender(patient.gender ?? 'Female');
    setEditAddress(patient.address ?? '');
    setEditSpecialist(patient.assignedSpecialistId ?? '');
    setEditRegDate(patient.createdAt ?? getTodayIso());
    setEditPhotoDataUrl(patient.photoDataUrl ?? '');
    setEditOpen(true);
  };

  const handleSaveEditPatient = async (e: FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    await services.patients.update(patient.id, {
      name: editName.trim(),
      phone: editPhone.trim() || '-',
      gender: editGender,
      address: editAddress.trim() || undefined,
      assignedSpecialistId: editSpecialist || undefined,
      createdAt: editRegDate || patient.createdAt,
      photoDataUrl: editPhotoDataUrl || undefined,
    });
    setEditOpen(false);
    await loadBundle();
    showToast('Patient record updated');
  };

  const handleAddTreatment = async (e: FormEvent) => {
    e.preventDefault();
    if (!treatName.trim()) return;
    const amt = Math.max(0, Number(treatAmount) || 0);
    await services.patients.addTreatment({
      patientId: patient.id,
      date: treatDate,
      treatmentName: treatName.trim(),
      providerName: specialistName === 'Unassigned' ? (user?.name ?? 'Staff') : specialistName,
      quantity: 1,
      unitPriceUsd: amt,
      discountUsd: 0,
      totalUsd: amt,
      notes: treatNotes.trim() || undefined,
    });
    setTreatOpen(false);
    setTreatName('');
    setTreatAmount('0');
    setTreatNotes('');
    await loadBundle();
    showToast('Treatment added');
  };

  const handlePayInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!payInv || !payBy) return;
    const amt = Math.max(0, Number(payAmt) || 0);
    if (amt <= 0) return;
    await services.patients.receivePayment(payInv.id, amt, payMethod, {
      receivedBy: payBy,
      date: getTodayIso(),
    });
    setPayInv(null);
    await loadBundle();
    showToast(`Payment of ${formatUsd(amt)} received`);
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
      {toast && <div className="toast-banner">{toast}</div>}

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
          {patient.photoDataUrl && (
            <img
              src={patient.photoDataUrl}
              alt={patient.name}
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                objectFit: 'cover',
                border: '1px solid var(--border-color)',
              }}
            />
          )}
          <h2 className="detail-name">{patient.name}</h2>
          <span className="badge badge-neutral mono">ID: {patient.code}</span>
          {patient.isPackageMember && (
            <span className="badge badge-info">Package</span>
          )}
          <button
            type="button"
            className="btn btn-icon-circle blue"
            title="Edit Patient Record"
            onClick={openEditPatientModal}
          >
            <SquarePen size={15} />
          </button>
          <span
            className={`badge ${
              patient.consentSigned ? 'badge-success' : 'badge-warning'
            }`}
          >
            <ShieldCheck size={12} />
            {patient.consentSigned ? t('Consent Signed') : t('Consent Pending')}
          </span>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <section className="detail-summary-grid">
        <div className="summary-card">
          <span className="summary-label">{t('Age & Gender')}</span>
          <span className="summary-value">
            {computeAge(patient.dateOfBirth)} · {patient.gender ? t(patient.gender) : '—'}
          </span>
          <span className="summary-sub mono">
            DOB:{' '}
            {patient.dateOfBirth
              ? formatDateDdMmYyyy(patient.dateOfBirth)
              : '—'}
          </span>
        </div>

        <div className="summary-card">
          <span className="summary-label">{t('Phone & Address')}</span>
          <span className="summary-value mono">
            {formatPhone(patient.phone)}
          </span>
          <span className="summary-sub">{patient.address ?? t('No address')}</span>
        </div>

        <div className="summary-card">
          <span className="summary-label">{t('Assigned Specialist(s)')}</span>
          <span className="summary-value">{t(specialistName)}</span>
          <span className="summary-sub">
            {t('Package')}: {bundle.packages.length}
          </span>
        </div>

        <div
          className="summary-card"
          style={{ background: 'rgba(239, 246, 255, 0.5)', borderColor: '#dbeafe' }}
        >
          <span className="summary-label">{t('Original Price & Balance (Discounted)')}</span>
          <span
            className="summary-value mono"
            style={{
              color:
                bundle.balanceDueUsd > 0
                  ? 'var(--status-danger-text)'
                  : 'var(--status-success-text)',
            }}
          >
            Balance: {formatUsd(bundle.balanceDueUsd)}
          </span>
          <span className="summary-sub mono">
            Original: {formatUsd(bundle.originalTotalUsd)} (
            {formatKhr(bundle.originalTotalUsd * DEFAULT_KHR_RATE)})
          </span>
        </div>
      </section>

      {/* 8 Sub-Tabs */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="tabs-strip" role="tablist">
            {TABS.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tabItem.id}
                className={`tab-btn ${activeTab === tabItem.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tabItem.id)}
              >
                {t(tabItem.label)}
              </button>
            ))}
          </div>

          {/* Tab 1: Notes */}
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
                  <strong style={{ fontSize: 12.5 }}>{t('Allergies:')}</strong>
                  {patient.allergies.length === 0 ? (
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {t('None recorded')}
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

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>{t('Notes')}</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-pink"
                  onClick={() => {
                    setEditingNotebookNote(null);
                    setNotebookOpen(true);
                  }}
                >
                  <Plus size={13} />
                  {t('Add Note')}
                </button>
              </div>

              {bundle.notes.filter((n) => !n.medicalHistory).length === 0 ? (
                <div className="summary-sub">{t('No notes recorded yet.')}</div>
              ) : (
                bundle.notes
                  .filter((n) => !n.medicalHistory)
                  .map((n) => (
                    <div key={n.id} className="detail-item-card">
                      <div className="detail-item-top">
                        <div>
                          {n.title && (
                            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 2 }}>
                              {n.title}
                            </div>
                          )}
                          <span
                            style={{
                              textDecoration: n.done ? 'line-through' : 'none',
                            }}
                          >
                            {n.content}
                          </span>
                          {n.photos && n.photos.length > 0 && (
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                              {n.photos.map((src, idx) => (
                                <img
                                  key={idx}
                                  src={src}
                                  alt={`Note photo ${idx + 1}`}
                                  onClick={() => setPreviewNotePhoto(src)}
                                  style={{
                                    width: 72,
                                    height: 72,
                                    objectFit: 'cover',
                                    borderRadius: 8,
                                    border: '1px solid var(--border-color)',
                                    cursor: 'pointer',
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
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
                            className="btn btn-sm"
                            onClick={() => {
                              setEditingNotebookNote(n);
                              setNotebookOpen(true);
                            }}
                          >
                            <Pen size={12} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger-outline"
                            onClick={async () => {
                              await services.patients.deleteNote(n.id);
                              await loadBundle();
                            }}
                          >
                            <Trash2 size={12} />
                            Delete
                          </button>
                        </div>
                      </div>
                      <span className="summary-sub">
                        <span className="mono">{formatDateDdMmYyyy(n.date)}</span> ·{' '}
                        {n.authorName}
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}

          {/* Tab 2: Treatment History */}
          {activeTab === 'treatments' && (
            <div className="detail-list" role="tabpanel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>{t('Treatment History')}</strong>
              </div>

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

              {bundle.invoices.length === 0 ? (
                <div className="summary-sub">No treatments recorded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {bundle.invoices.map((inv) => {
                    const isExpanded = expandedVisitIds.includes(inv.id);
                    const totalQty = inv.items.reduce((s, it) => s + it.quantity, 0);
                    const providerName = inv.commissionStaffId
                      ? staffMap[inv.commissionStaffId]?.name ?? 'Clinic'
                      : 'Clinic';
                    return (
                      <div key={inv.id} className="detail-item-card" style={{ padding: 0, overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedVisitIds((prev) =>
                              prev.includes(inv.id)
                                ? prev.filter((x) => x !== inv.id)
                                : [...prev, inv.id]
                            )
                          }
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            padding: '12px 14px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            cursor: 'pointer',
                            textAlign: 'left',
                            color: 'inherit',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                              {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                              {inv.invoiceTime ? ` · ${inv.invoiceTime}` : ''}
                            </span>
                            <span className="badge badge-neutral mono">{inv.receiptNumber}</span>
                            <span className="badge badge-blue">
                              {inv.items.length} treatment{inv.items.length === 1 ? '' : 's'}/service{inv.items.length === 1 ? '' : 's'} ({totalQty} qty)
                            </span>
                            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                              {providerName}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span className="mono" style={{ fontWeight: 700, color: 'var(--action-blue)' }}>
                              {formatUsd(inv.totalUsd)}
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 12,
                                fontWeight: 600,
                                color: 'var(--text-muted)',
                              }}
                            >
                              {isExpanded ? 'Hide' : 'Details'}
                              {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div
                            style={{
                              borderTop: '1px solid var(--border-color)',
                              background: 'var(--bg-surface-subtle)',
                              padding: '10px 14px',
                            }}
                          >
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>Treatment / Service</th>
                                  <th>Category</th>
                                  <th style={{ textAlign: 'center' }}>Qty</th>
                                  <th style={{ textAlign: 'right' }}>Unit Price</th>
                                  <th style={{ textAlign: 'right' }}>Discount</th>
                                  <th style={{ textAlign: 'right' }}>Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {inv.items.map((item, idx) => {
                                  const net = Math.max(
                                    0,
                                    item.unitPriceUsd * item.quantity - (item.itemDiscountUsd ?? 0)
                                  );
                                  return (
                                    <tr key={`${item.serviceId}-${idx}`}>
                                      <td>
                                        <div style={{ fontWeight: 600 }}>{item.name}</div>
                                        {item.note && (
                                          <div className="summary-sub">{item.note}</div>
                                        )}
                                      </td>
                                      <td>
                                        <span className="badge badge-neutral">{item.category}</span>
                                      </td>
                                      <td className="mono" style={{ textAlign: 'center' }}>
                                        {item.quantity}
                                      </td>
                                      <td className="mono" style={{ textAlign: 'right' }}>
                                        {formatUsd(item.unitPriceUsd)}
                                      </td>
                                      <td className="mono" style={{ textAlign: 'right' }}>
                                        {item.itemDiscountUsd ? `-${formatUsd(item.itemDiscountUsd)}` : '—'}
                                      </td>
                                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                                        {formatUsd(net)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Patient Records (Medical History + Clinical Records) */}
          {activeTab === 'records' && (
            <div className="detail-list" role="tabpanel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{t('Patient Records — Medical History')}</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-pink"
                    onClick={() => {
                      setEditingMedNote(null);
                      setMedHistoryOpen(true);
                    }}
                  >
                    <Plus size={13} />
                    {t('Create Medical History')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-cyan"
                    onClick={() => setRecordOpen(true)}
                  >
                    <Plus size={13} />
                    {t('New Record')}
                  </button>
                </div>
              </div>

              {bundle.notes
                .filter((n) => Boolean(n.medicalHistory))
                .map((n) => (
                  <div key={n.id} className="detail-item-card">
                    <div className="detail-item-top" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {n.title && (
                          <div style={{ marginBottom: 4 }}>
                            <strong style={{ fontSize: 13.5 }}>{n.title}</strong>
                          </div>
                        )}
                        {n.medicalHistory?.photos && n.medicalHistory.photos.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                            {n.medicalHistory.photos.map((src, idx) => (
                              <img
                                key={idx}
                                src={src}
                                alt={`Patient ${idx + 1}`}
                                style={{
                                  width: 64,
                                  height: 64,
                                  objectFit: 'cover',
                                  borderRadius: 8,
                                  border: '1px solid var(--border-color)',
                                }}
                              />
                            ))}
                          </div>
                        )}
                        <div style={{ whiteSpace: 'pre-line', fontSize: 13 }}>
                          {n.content}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditingMedNote(n);
                            setMedHistoryOpen(true);
                          }}
                        >
                          <Pen size={12} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          onClick={async () => {
                            await services.patients.deleteNote(n.id);
                            await loadBundle();
                          }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </div>
                    </div>
                    <span className="summary-sub">
                      <span className="mono">{formatDateDdMmYyyy(n.date)}</span> ·{' '}
                      {n.authorName}
                    </span>
                  </div>
                ))}

              {bundle.clinicalRecords.length === 0 &&
              bundle.notes.filter((n) => Boolean(n.medicalHistory)).length === 0 ? (
                <div className="summary-sub">No patient records found.</div>
              ) : (
                bundle.clinicalRecords.map((rec) => (
                  <div key={rec.id} className="detail-item-card">
                    <div className="detail-item-top">
                      <strong>{rec.diagnosis}</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="badge badge-neutral mono">
                          {formatDateDdMmYyyy(rec.date)} · {formatUsd(rec.costUsd)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          onClick={async () => {
                            await services.patients.deleteClinicalRecord(rec.id);
                            await loadBundle();
                            showToast('Record deleted');
                          }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </div>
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
            <div className="detail-list" role="tabpanel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{t('Invoices')}</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-blue-outline"
                    onClick={() => window.print()}
                  >
                    <Printer size={13} />
                    {t('Print All Invoices')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-blue"
                    onClick={() => {
                      setEditingInvoice(null);
                      setChargeOpen(true);
                    }}
                  >
                    <Plus size={13} />
                    {t('Create Invoice')}
                  </button>
                </div>
              </div>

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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                          <Eye size={12} />
                          View
                        </button>
                        {inv.balanceDueUsd > 0 && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setEditingInvoice(inv);
                              setChargeOpen(true);
                            }}
                          >
                            <Pen size={12} />
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-blue-outline"
                          onClick={() => showToast(`Shared ${inv.receiptNumber} to Telegram`)}
                        >
                          <Send size={12} />
                          Share
                        </button>
                        {inv.balanceDueUsd > 0 && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-blue"
                              onClick={() => {
                                setPayInv(inv);
                                setPayAmt(String(inv.balanceDueUsd));
                                setPayMethod('aba');
                                setPayBy(staff[0]?.name ?? user?.name ?? '');
                              }}
                            >
                              <DollarSign size={12} />
                              Pay
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger-outline"
                              title="Delete Invoice & Refund"
                              onClick={async () => {
                                await services.patients.deleteInvoice(inv.id);
                                await loadBundle();
                                showToast(`Invoice ${inv.receiptNumber} deleted`);
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="summary-sub">
                      Total:{' '}
                      <span className="mono">{formatUsd(inv.totalUsd)}</span> ·
                      Paid:{' '}
                      <span className="mono">{formatUsd(inv.paidUsd)}</span> ·
                      Remaining:{' '}
                      <span className="mono" style={{ color: inv.balanceDueUsd > 0 ? '#dc2626' : undefined }}>
                        {formatUsd(inv.balanceDueUsd)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 5: Prescriptions */}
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

          {/* Tab 8: Laboratory */}
          {activeTab === 'laboratory' && <LaboratoryTab patient={patient} />}

          {/* Tab 9: Documents */}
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
        size="lg"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={14} />
            Print Invoice
          </button>
        }
      >
        {viewInvoice && (
          <InvoiceDocument
            settings={clinicSettings}
            tx={viewInvoice}
            currency="USD"
            patientPhone={patient.phone}
            patientCode={patient.code}
          />
        )}
      </Modal>

      {/* Edit Patient Record Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Patient Record"
        subtitle={`ID: ${patient.code}`}
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="edit-patient-form" className="btn btn-lapeau-gradient">
              Save Changes
            </button>
          </>
        }
      >
        <form id="edit-patient-form" className="form-grid-2" onSubmit={handleSaveEditPatient}>
          <div className="form-group">
            <label>Full Name *</label>
            <input className="input" required value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Phone Number</label>
            <input className="input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Gender</label>
            <select className="select" value={editGender} onChange={(e) => setEditGender(e.target.value as Gender)}>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="form-group">
            <label>Assigned Specialist</label>
            <select className="select" value={editSpecialist} onChange={(e) => setEditSpecialist(e.target.value)}>
              <option value="">Unassigned</option>
              {staff.filter((s) => s.role === 'doctor' || s.role === 'nurse').map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Registration Date</label>
            <DatePicker value={editRegDate} onChange={setEditRegDate} />
          </div>
          <div className="form-group">
            <label>Address</label>
            <input className="input" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Profile Photo</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {editPhotoDataUrl && (
                <img
                  src={editPhotoDataUrl}
                  alt="Profile preview"
                  style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border-color)' }}
                />
              )}
              <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                {editPhotoDataUrl ? 'Change Photo' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setEditPhotoDataUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {editPhotoDataUrl && (
                <button type="button" className="btn btn-sm" onClick={() => setEditPhotoDataUrl('')}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>
      {previewNotePhoto && (
        <Modal
          open={Boolean(previewNotePhoto)}
          onClose={() => setPreviewNotePhoto(null)}
          title="Photo Preview"
          size="lg"
          footer={
            <a
              href={previewNotePhoto}
              download="patient-note-photo"
              className="btn btn-primary"
            >
              Download Original
            </a>
          }
        >
          <img
            src={previewNotePhoto}
            alt="Full preview"
            style={{ width: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 8, display: 'block' }}
          />
        </Modal>
      )}

      {/* Add Treatment Modal */}
      <Modal
        open={treatOpen}
        onClose={() => setTreatOpen(false)}
        title="Add Treatment"
        subtitle={`For ${patient.name}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setTreatOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="add-treat-form" className="btn btn-blue">
              Add Treatment
            </button>
          </>
        }
      >
        <form id="add-treat-form" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={handleAddTreatment}>
          <div className="form-group">
            <label>Date *</label>
            <DatePicker value={treatDate} onChange={setTreatDate} />
          </div>
          <div className="form-group">
            <label>Treatment Type *</label>
            <input className="input" required placeholder="e.g. Pico Laser, HydraGlow Facial" value={treatName} onChange={(e) => setTreatName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Amount ($) *</label>
            <input type="number" step="0.01" min="0" required className="input mono" value={treatAmount} onChange={(e) => setTreatAmount(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea className="textarea" rows={2} placeholder="Additional notes..." value={treatNotes} onChange={(e) => setTreatNotes(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Receive Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title="Receive Payment"
        subtitle={payInv ? `${payInv.receiptNumber} · Due ${formatUsd(payInv.balanceDueUsd)}` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setPayInv(null)}>
              Cancel
            </button>
            <button type="submit" form="detail-pay-form" className="btn btn-blue" disabled={!payBy}>
              Receive Payment
            </button>
          </>
        }
      >
        <form id="detail-pay-form" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={handlePayInvoice}>
          <div className="form-group">
            <label>Amount ($)</label>
            <input type="number" step="0.01" min="0.01" max={payInv?.balanceDueUsd} className="input mono" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Received By *</label>
            <select className="select" required value={payBy} onChange={(e) => setPayBy(e.target.value)}>
              <option value="">-- Select Staff --</option>
              {staff.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Payment Method</label>
            <select className="select" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
              <option value="aba">ABA</option>
              <option value="acleda">ACLEDA</option>
              <option value="wing">Wing</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </div>
        </form>
      </Modal>

      <ChargeInvoiceModal
        open={chargeOpen}
        onClose={() => {
          setChargeOpen(false);
          setEditingInvoice(null);
        }}
        patient={patient}
        editingInvoice={editingInvoice}
        staff={staff}
        catalog={catalog}
        receivedByName={user?.name ?? 'Staff'}
        onSaved={(msg) => {
          void loadBundle();
          showToast(msg);
        }}
      />

      <PatientNotebookModal
        open={notebookOpen}
        onClose={() => {
          setNotebookOpen(false);
          setEditingNotebookNote(null);
        }}
        patient={patient}
        initialEditingNote={editingNotebookNote}
        openWithForm
        onChanged={loadBundle}
      />

      <MedicalHistoryModal
        open={medHistoryOpen}
        onClose={() => {
          setMedHistoryOpen(false);
          setEditingMedNote(null);
        }}
        patient={patient}
        editingNote={editingMedNote}
        onSave={async ({ date, title, content, medicalHistory }) => {
          if (editingMedNote) {
            await services.patients.updateNote(editingMedNote.id, {
              date,
              title,
              content,
              medicalHistory,
            });
            showToast('Medical history updated');
          } else {
            await services.patients.addNote(
              patient.id,
              content,
              user?.name ?? 'Clinician',
              title,
              date,
              medicalHistory
            );
            showToast('Medical history note saved');
          }
          await loadBundle();
        }}
      />
    </div>
  );
}
