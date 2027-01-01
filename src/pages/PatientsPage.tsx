import {
  BookOpen,
  Calendar,
  Check,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Filter,
  History,
  ImagePlus,
  Layers,
  Pen,
  Pin,
  Plus,
  Printer,
  Search,
  Send,
  Trash2,
  User,
  WrapText,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { InvoiceDocument } from '../components/invoice/InvoiceDocument';
import { ChargeInvoiceModal } from '../components/modals/ChargeInvoiceModal';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { PatientOverviewRow } from '../services/types';
import type {
  ClinicSettings,
  Gender,
  Patient,
  PatientNote,
  PatientPackage,
  PosTransaction,
  ServiceItem,
  StaffMember,
} from '../types/clinic';
import { downloadInvoicePdf } from '../utils/exportPdf';
import {
  DEFAULT_KHR_RATE,
  formatDateDdMmYyyy,
  formatKhr,
  formatPhone,
  formatUsd,
  getTodayIso,
} from '../utils/format';
import './PatientsPage.css';

const TIME_SLOTS = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00',
];

export function PatientsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [rows, setRows] = useState<PatientOverviewRow[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<'all' | 'package'>('all');
  const [onlyDue, setOnlyDue] = useState(false);

  // Register Patient Modal
  const [regOpen, setRegOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDob, setRegDob] = useState('');
  const [regGender, setRegGender] = useState<Gender>('Female');
  const [regSpecialist, setRegSpecialist] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regAllergies, setRegAllergies] = useState('');
  const [regConsent] = useState(true);
  const [regNotes, setRegNotes] = useState('');
  const [regPhotoName, setRegPhotoName] = useState('');
  const [regPhotoDataUrl, setRegPhotoDataUrl] = useState('');
  const [regDate, setRegDate] = useState(getTodayIso());

  // Notes Modal (Notebook)
  const [notesPatient, setNotesPatient] = useState<Patient | null>(null);
  const [notesList, setNotesList] = useState<PatientNote[]>([]);
  const [showAddNoteForm, setShowAddNoteForm] = useState(false);
  const [noteDate, setNoteDate] = useState(getTodayIso());
  const [noteTitle, setNoteTitle] = useState('');
  const [newNoteText, setNewNoteText] = useState('');
  const [noteAttachPhotos, setNoteAttachPhotos] = useState<string[]>([]);
  const [previewNotePhoto, setPreviewNotePhoto] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // Quick Appointment Modal
  const [apptPatient, setApptPatient] = useState<Patient | null>(null);
  const [apptDate, setApptDate] = useState(getTodayIso());
  const [apptTime, setApptTime] = useState('14:00');
  const [apptProviderId, setApptProviderId] = useState('');
  const [apptTreatmentId, setApptTreatmentId] = useState('');
  const [apptReminderDate, setApptReminderDate] = useState('');
  const [apptNotes, setApptNotes] = useState('');

  // Receive Payment Modal
  const [payPatient, setPayPatient] = useState<Patient | null>(null);
  const [pendingInvoices, setPendingInvoices] = useState<PosTransaction[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings | null>(null);
  const payInvoiceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refreshSettings = () => {
      void services.settings.get().then(setClinicSettings);
    };
    refreshSettings();
    window.addEventListener('clinic-settings-updated', refreshSettings);
    return () => window.removeEventListener('clinic-settings-updated', refreshSettings);
  }, []);

  useEffect(() => {
    if (payPatient) {
      void services.settings.get().then(setClinicSettings);
    }
  }, [payPatient]);
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full');
  const [payAmountUsd, setPayAmountUsd] = useState('0');

  // Charge / Invoice Modal
  const [chargePatient, setChargePatient] = useState<Patient | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<PosTransaction | null>(null);

  // Patient Sessions Modal
  const [sessionsPatient, setSessionsPatient] = useState<Patient | null>(null);
  const [sessionsList, setSessionsList] = useState<PatientPackage[]>([]);
  const [expandedSessionPkgId, setExpandedSessionPkgId] = useState<string | null>(null);
  const [sessionDeductDates, setSessionDeductDates] = useState<Record<string, string>>({});

  // Share Modal
  const [shareTarget, setShareTarget] = useState<{
    patient: Patient;
    latestInvoice: PosTransaction | null;
  } | null>(null);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadData = useCallback(async () => {
    const [overview, staffList, catalogList] = await Promise.all([
      services.patients.listOverview(),
      services.staff.listActive(),
      services.catalog.listActive(),
    ]);
    setRows(overview);
    setStaff(staffList);
    setCatalog(catalogList);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const staffMap = useMemo(
    () => Object.fromEntries(staff.map((s) => [s.id, s])),
    [staff]
  );

  const nextPatientCode = useMemo(
    () => `P${String(rows.length + 1).padStart(4, '0')}`,
    [rows.length]
  );

  const packageCount = useMemo(
    () => rows.filter((r) => r.patient.isPackageMember).length,
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ patient, balanceDueUsd }) => {
      if (segment === 'package' && !patient.isPackageMember) return false;
      if (onlyDue && balanceDueUsd <= 0) return false;
      if (!q) return true;
      return (
        patient.name.toLowerCase().includes(q) ||
        patient.phone.toLowerCase().includes(q) ||
        patient.code.toLowerCase().includes(q) ||
        (patient.address ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, segment, onlyDue]);

  const handleRegisterPatient = async (e: FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) return;
    await services.patients.create({
      name: regName.trim(),
      phone: regPhone.trim() || '-',
      dateOfBirth: regDob || undefined,
      gender: regGender,
      assignedSpecialistId: regSpecialist || undefined,
      address: regAddress.trim() || undefined,
      allergies: regAllergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isPackageMember: false,
      consentSigned: regConsent,
      consentDate: regConsent ? regDate : undefined,
      createdAt: regDate || getTodayIso(),
      notes: regNotes.trim() || undefined,
      photoDataUrl: regPhotoDataUrl || undefined,
    });
    setRegOpen(false);
    setRegName('');
    setRegPhone('');
    setRegDob('');
    setRegSpecialist('');
    setRegAddress('');
    setRegAllergies('');
    setRegNotes('');
    setRegPhotoName('');
    setRegPhotoDataUrl('');
    await loadData();
    showToast('Patient registered successfully');
  };

  const openNotesModal = async (patient: Patient) => {
    setNotesPatient(patient);
    setShowAddNoteForm(false);
    setEditingNoteId(null);
    setNoteTitle('');
    setNewNoteText('');
    setNoteAttachPhotos([]);
    setNoteDate(getTodayIso());
    const notes = await services.patients.listNotes(patient.id);
    setNotesList(notes);
  };

  const handleSaveNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!notesPatient || !newNoteText.trim()) return;
    if (editingNoteId) {
      await services.patients.updateNote(editingNoteId, {
        title: noteTitle.trim() || undefined,
        content: newNoteText.trim(),
        date: noteDate,
        photos: noteAttachPhotos,
      });
    } else {
      await services.patients.addNote(
        notesPatient.id,
        newNoteText.trim(),
        user?.name ?? 'Staff',
        noteTitle.trim() || undefined,
        noteDate,
        undefined,
        noteAttachPhotos
      );
    }
    setNoteTitle('');
    setNewNoteText('');
    setNoteAttachPhotos([]);
    setEditingNoteId(null);
    setShowAddNoteForm(false);
    const updated = await services.patients.listNotes(notesPatient.id);
    setNotesList(updated);
    await loadData();
  };

  const openApptModal = (patient: Patient) => {
    setApptPatient(patient);
    setApptDate(getTodayIso());
    setApptTime('14:00');
    setApptProviderId(patient.assignedSpecialistId ?? '');
    setApptTreatmentId('');
    setApptReminderDate('');
    setApptNotes('');
  };

  const handleBookQuickAppt = async (e: FormEvent) => {
    e.preventDefault();
    if (!apptPatient) return;
    await services.appointments.create({
      patientId: apptPatient.id,
      patientName: apptPatient.name,
      patientPhone: apptPatient.phone,
      date: apptDate,
      time: apptTime,
      providerId: apptProviderId || undefined,
      treatmentId: apptTreatmentId || undefined,
      advanceReminderDate: apptReminderDate || undefined,
      status: 'booked',
      notes: apptNotes.trim() || undefined,
    });
    setApptPatient(null);
    showToast(`Appointment booked for ${apptPatient.name}`);
  };

  const openPayModal = async (patient: Patient, balanceDueUsd: number) => {
    if (balanceDueUsd <= 0) return;
    const bundle = await services.patients.getDetailBundle(patient.id);
    const unpaid = (bundle?.invoices ?? []).filter((inv) => inv.balanceDueUsd > 0);
    setPayPatient(patient);
    setPendingInvoices(unpaid);
    const first = unpaid[0];
    setSelectedInvId(first?.id ?? '');
    if (first?.requestedPartialUsd && first.requestedPartialUsd > 0) {
      setPayMode('partial');
      setPayAmountUsd(String(Math.min(first.balanceDueUsd, first.requestedPartialUsd)));
    } else {
      setPayMode('full');
      setPayAmountUsd(first ? String(first.balanceDueUsd) : '0');
    }
  };

  const selectedInvoice = useMemo(
    () => pendingInvoices.find((i) => i.id === selectedInvId) ?? null,
    [pendingInvoices, selectedInvId]
  );

  const handleGoToCheckout = async () => {
    if (!selectedInvoice) return;
    const partialAmt =
      payMode === 'partial'
        ? Math.min(selectedInvoice.balanceDueUsd, Math.max(0, Number(payAmountUsd) || 0))
        : undefined;
    await services.pos.setRequestedPartial(
      selectedInvoice.id,
      partialAmt && partialAmt > 0 ? partialAmt : undefined
    );
    const targetId = selectedInvoice.id;
    setPayPatient(null);
    navigate(`/checkout?invoice=${encodeURIComponent(targetId)}`);
  };

  const openShareModal = async (patient: Patient) => {
    const bundle = await services.patients.getDetailBundle(patient.id);
    const latestInvoice = bundle?.invoices[0] ?? null;
    setShareTarget({ patient, latestInvoice });
  };

  const openSessionsModal = async (patient: Patient) => {
    setSessionsPatient(patient);
    setExpandedSessionPkgId(null);
    const [bundle, latestStaff] = await Promise.all([
      services.patients.getDetailBundle(patient.id),
      services.staff.listActive(),
    ]);
    setStaff(latestStaff);
    setSessionsList(bundle?.packages ?? []);
  };

  const handleConfirmDeletePatient = async () => {
    if (!deleteTarget) return;
    await services.patients.remove(deleteTarget.id);
    const removedName = deleteTarget.name;
    setDeleteTarget(null);
    await loadData();
    showToast(`Deleted patient ${removedName}`);
  };

  return (
    <div className="patients-page">
      {toast && <div className="toast-banner">{toast}</div>}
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

      <div className="card">
        <div className="card-body">
          <div className="toolbar">
            <div className="toolbar-left">
              <div className="search-box">
                <Search size={15} />
                <input
                  type="text"
                  className="search-input"
                  placeholder={t('Search patients...')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="segmented" role="group" aria-label="Patient filter">
                <button
                  type="button"
                  className={`segmented-btn ${segment === 'all' ? 'active' : ''}`}
                  onClick={() => setSegment('all')}
                >
                  {t(`All (${rows.length})`)}
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${segment === 'package' ? 'active-pkg' : ''}`}
                  onClick={() => setSegment('package')}
                >
                  {t(`Package (${packageCount})`)}
                </button>
              </div>

              <button
                type="button"
                className={`btn ${onlyDue ? 'btn-due-active' : ''}`}
                onClick={() => setOnlyDue((v) => !v)}
              >
                <Filter size={14} />
                {t('Due Balance')}
              </button>
            </div>

            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                setRegDate(getTodayIso());
                setRegOpen(true);
              }}
            >
              <Plus size={15} />
              {t('Register Patient')}
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          {loading ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
              {t('Loading patients...')}
            </div>
          ) : filteredRows.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              <User size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
                {t('No patients found matching your search criteria')}
              </div>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Patient')}</th>
                  <th>{t('Contact')}</th>
                  <th>{t('Assigned Doctor(s)')}</th>
                  <th>{t('Date')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Quick Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map(({ patient, notesCount, balanceDueUsd }) => {
                  const specialist = patient.assignedSpecialistId
                    ? staffMap[patient.assignedSpecialistId]?.name
                    : undefined;
                  return (
                    <tr key={patient.id}>
                      <td>
                        <div className="patient-cell">
                          <div className="avatar-squircle" style={{ overflow: 'hidden' }}>
                            {patient.photoDataUrl ? (
                              <img
                                src={patient.photoDataUrl}
                                alt={patient.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            ) : (
                              <User size={18} />
                            )}
                          </div>
                          <div>
                            <div className="patient-name-row">
                              <button
                                type="button"
                                className="patient-link"
                                onClick={() => navigate(`/patient/${patient.id}`)}
                              >
                                {patient.name}
                              </button>
                              {patient.isPackageMember && (
                                <span className="badge badge-info" style={{ fontSize: 10, padding: '1px 6px' }}>
                                  Package
                                </span>
                              )}
                              <button
                                type="button"
                                className={`pin-inline-btn ${patient.pinned ? 'pinned' : ''}`}
                                onClick={async () => {
                                  await services.patients.togglePin(patient.id);
                                  await loadData();
                                }}
                                title={patient.pinned ? 'Unpin patient' : 'Pin patient'}
                              >
                                <Pin size={13} fill={patient.pinned ? 'currentColor' : 'none'} />
                              </button>
                            </div>
                            <div className="patient-meta-row">
                              <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                ID: {patient.code}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="mono" style={{ fontSize: 13 }}>
                          {formatPhone(patient.phone)}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-muted)',
                            maxWidth: 160,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {patient.address || '-'}
                        </div>
                      </td>

                      <td>
                        {specialist ? (
                          <span className="badge badge-info">{specialist}</span>
                        ) : (
                          <span style={{ fontSize: 12, fontStyle: 'italic', color: '#9ca3af' }}>
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        {formatDateDdMmYyyy(patient.createdAt)}
                      </td>

                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className="btn pill-notes"
                            onClick={() => openNotesModal(patient)}
                          >
                            <BookOpen size={13} />
                            {t('Notes')}
                            {notesCount > 0 && (
                              <span className="pill-notes-count">{notesCount}</span>
                            )}
                          </button>

                          <button
                            type="button"
                            className="btn pill-appt"
                            onClick={() => openApptModal(patient)}
                          >
                            <Calendar size={13} />
                            {t('Appt')}
                          </button>

                          <button
                            type="button"
                            className={`btn ${
                              balanceDueUsd > 0 ? 'pill-bal-due' : 'pill-bal-zero'
                            }`}
                            onClick={() => void openPayModal(patient, balanceDueUsd)}
                          >
                            <CreditCard size={13} />
                            {t('Bal:')} {formatUsd(balanceDueUsd)}
                          </button>

                          <button
                            type="button"
                            className="btn pill-charge"
                            onClick={() => setChargePatient(patient)}
                          >
                            <DollarSign size={13} />
                            {t('Charge')}
                          </button>

                          <button
                            type="button"
                            className="btn pill-inv"
                            onClick={() => void openSessionsModal(patient)}
                          >
                            <Layers size={13} />
                            {t('Sessions')}
                          </button>

                          <button
                            type="button"
                            className="btn pill-inv"
                            onClick={() => navigate(`/patient/${patient.id}?tab=invoices`)}
                          >
                            <WrapText size={13} />
                            {t('Inv History')}
                          </button>

                          <button
                            type="button"
                            className="btn pill-share"
                            onClick={() => void openShareModal(patient)}
                          >
                            <Send size={13} />
                            {t('Share')}
                          </button>

                          <span className="actions-divider" />

                          <button
                            type="button"
                            className="btn btn-icon-circle blue"
                            onClick={() => navigate(`/patient/${patient.id}`)}
                            title="View Details"
                          >
                            <Eye size={15} />
                          </button>

                          <button
                            type="button"
                            className="btn btn-icon-circle red"
                            onClick={() => setDeleteTarget(patient)}
                            title="Delete Patient"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Register New Patient Modal */}
      <Modal
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register New Patient"
        subtitle="Create a new patient profile in the directory"
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRegOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="reg-patient-form" className="btn btn-lapeau-gradient">
              Register Patient
            </button>
          </>
        }
      >
        <form id="reg-patient-form" className="form-grid-2" onSubmit={handleRegisterPatient}>
          <div className="form-group">
            <label>Patient ID</label>
            <input className="input mono" value={nextPatientCode} readOnly />
          </div>

          <div className="form-group">
            <label htmlFor="reg-name">Full Name *</label>
            <input
              id="reg-name"
              className="input"
              required
              placeholder="Enter full name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Date of Birth</label>
            <DatePicker
              value={regDob}
              onChange={(val) => setRegDob(val)}
              placeholder="dd/mm/yyyy"
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-phone">Phone Number</label>
            <input
              id="reg-phone"
              className="input"
              placeholder="Enter phone number"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-gender">Gender</label>
            <select
              id="reg-gender"
              className="select"
              value={regGender}
              onChange={(e) => setRegGender(e.target.value as Gender)}
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-doc">Assigned Specialist</label>
            <select
              id="reg-doc"
              className="select"
              value={regSpecialist}
              onChange={(e) => setRegSpecialist(e.target.value)}
            >
              <option value="">Select Doctor (Optional)</option>
              {staff
                .filter((s) => s.role === 'doctor' || s.role === 'nurse' || s.role === 'therapist')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-addr">Address</label>
            <input
              id="reg-addr"
              className="input"
              placeholder="Type or select address"
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Registration Date *</label>
            <DatePicker value={regDate} onChange={setRegDate} />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="reg-allergies">Allergies (comma separated)</label>
            <input
              id="reg-allergies"
              className="input"
              placeholder="e.g. Lidocaine, Sulfonamides"
              value={regAllergies}
              onChange={(e) => setRegAllergies(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="reg-notes">Medical History / Notes</label>
            <textarea
              id="reg-notes"
              className="textarea"
              rows={3}
              placeholder="Enter detailed medical history, allergies, or past treatments..."
              value={regNotes}
              onChange={(e) => setRegNotes(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Profile Photo</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {regPhotoDataUrl && (
                <img
                  src={regPhotoDataUrl}
                  alt="Profile preview"
                  style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border-color)' }}
                />
              )}
              <label
                style={{
                  flex: 1,
                  border: '2px dashed var(--border-color)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontSize: 12.5,
                  color: 'var(--text-muted)',
                }}
              >
                <ImagePlus size={14} />
                {regPhotoName || 'Upload Profile Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setRegPhotoName(file.name);
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setRegPhotoDataUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {regPhotoDataUrl && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setRegPhotoName('');
                    setRegPhotoDataUrl('');
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Patient Notebook Modal */}
      <Modal
        open={Boolean(notesPatient)}
        onClose={() => setNotesPatient(null)}
        title={notesPatient ? `Patient Notebook — ${notesPatient.name}` : 'Patient Notebook'}
        subtitle="Clinical follow-ups, reminders, and observations"
        size="md"
        footer={
          <button type="button" className="btn" onClick={() => setNotesPatient(null)}>
            Close
          </button>
        }
      >
        <button
          type="button"
          className="btn btn-lapeau-gradient"
          style={{ width: '100%', height: 42 }}
          onClick={() => {
            setEditingNoteId(null);
            setNoteTitle('');
            setNewNoteText('');
            setNoteDate(getTodayIso());
            setShowAddNoteForm((v) => !v);
          }}
        >
          <Plus size={15} />
          Add New Entry
        </button>

        {showAddNoteForm && (
          <form
            onSubmit={handleSaveNote}
            className="card"
            style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>
              {editingNoteId ? 'Edit Notebook Entry' : 'New Notebook Entry'}
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>Date *</label>
                <DatePicker value={noteDate} onChange={setNoteDate} />
              </div>
              <div className="form-group">
                <label>Title</label>
                <input
                  className="input"
                  placeholder="e.g., Follow-up required, Skin analysis"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes *</label>
              <textarea
                className="textarea"
                rows={3}
                required
                placeholder="Additional details, observations, or instructions..."
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Attachment (Optional)</label>
              <label
                style={{
                  border: '1.5px dashed var(--border-color)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontSize: 12.5,
                  color: 'var(--text-muted)',
                }}
              >
                <ImagePlus size={15} />
                {noteAttachPhotos.length > 0
                  ? `${noteAttachPhotos.length} photo(s) attached — click to add more`
                  : 'Click to upload image(s)'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    for (const file of files) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setNoteAttachPhotos((prev) => [...prev, reader.result as string]);
                        }
                      };
                      reader.readAsDataURL(file);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {noteAttachPhotos.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {noteAttachPhotos.map((src, idx) => (
                    <div key={idx} style={{ position: 'relative', width: 64, height: 64 }}>
                      <img
                        src={src}
                        alt={`Attachment ${idx + 1}`}
                        style={{
                          width: 64,
                          height: 64,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid var(--border-color)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setNoteAttachPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: 'none',
                          background: '#ef4444',
                          color: '#fff',
                          fontSize: 11,
                          cursor: 'pointer',
                          lineHeight: '18px',
                          padding: 0,
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setShowAddNoteForm(false);
                  setEditingNoteId(null);
                }}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-pink">
                Save
              </button>
            </div>
          </form>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong style={{ fontSize: 13 }}>History</strong>
          <span className="badge badge-purple">{notesList.length} Entries</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notesList.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              No notebook entries yet.
            </div>
          ) : (
            notesList.map((n) => (
              <div
                key={n.id}
                style={{
                  border: '1px solid var(--border-lapeau)',
                  borderRadius: 14,
                  padding: 14,
                  background: 'var(--bg-surface)',
                  opacity: n.done ? 0.72 : 1,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span className="badge badge-rose mono">
                    {formatDateDdMmYyyy(n.date)}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {n.authorName}
                  </span>
                </div>
                {n.title && (
                  <div className="serif" style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
                    {n.title}
                  </div>
                )}
                <div
                  style={{
                    fontSize: 13.5,
                    textDecoration: n.done ? 'line-through' : 'none',
                    marginBottom: 10,
                  }}
                >
                  {n.content}
                </div>
                {n.photos && n.photos.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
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
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${n.done ? '' : 'btn-emerald'}`}
                    onClick={async () => {
                      if (!notesPatient) return;
                      await services.patients.toggleNoteDone(n.id);
                      setNotesList(await services.patients.listNotes(notesPatient.id));
                    }}
                  >
                    <Check size={12} />
                    {n.done ? 'Done' : 'Mark Done'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setEditingNoteId(n.id);
                      setNoteDate(n.date);
                      setNoteTitle(n.title ?? '');
                      setNewNoteText(n.content);
                      setNoteAttachPhotos(n.photos ?? []);
                      setShowAddNoteForm(true);
                    }}
                  >
                    <Pen size={12} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-outline"
                    onClick={async () => {
                      if (!notesPatient) return;
                      await services.patients.deleteNote(n.id);
                      setNotesList(await services.patients.listNotes(notesPatient.id));
                      await loadData();
                    }}
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Schedule Appointment Modal (Name/Phone/Date/Time required; Doctor & Service optional per AGENTS.md) */}
      <Modal
        open={Boolean(apptPatient)}
        onClose={() => setApptPatient(null)}
        title="Schedule Appointment"
        subtitle={apptPatient ? `For ${apptPatient.name} (${apptPatient.phone})` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setApptPatient(null)}>
              Cancel
            </button>
            <button type="submit" form="quick-appt-form" className="btn btn-blue">
              Confirm Booking
            </button>
          </>
        }
      >
        <form
          id="quick-appt-form"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={handleBookQuickAppt}
        >
          <div className="form-group">
            <label htmlFor="qa-doc">Select Doctor (Optional)</label>
            <select
              id="qa-doc"
              className="select"
              value={apptProviderId}
              onChange={(e) => setApptProviderId(e.target.value)}
            >
              <option value="">-- Choose a Doctor --</option>
              {staff
                .filter((s) => s.role === 'doctor' || s.role === 'nurse' || s.role === 'therapist')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.specialty ? `(${s.specialty})` : ''}
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="qa-srv">Select Service (Optional)</label>
            <select
              id="qa-srv"
              className="select"
              value={apptTreatmentId}
              onChange={(e) => setApptTreatmentId(e.target.value)}
            >
              <option value="">-- Choose a Service --</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {formatUsd(c.priceUsd)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Date *</label>
              <DatePicker value={apptDate} onChange={setApptDate} />
            </div>
            <div className="form-group">
              <label htmlFor="qa-time">Time *</label>
              <select
                id="qa-time"
                className="select"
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
          </div>

          <div className="form-group">
            <label>Advance Reminder (Optional)</label>
            <DatePicker
              value={apptReminderDate}
              onChange={setApptReminderDate}
              placeholder="dd/mm/yyyy"
            />
          </div>

          <div className="form-group">
            <label htmlFor="qa-notes">Additional Notes</label>
            <textarea
              id="qa-notes"
              className="textarea"
              rows={2}
              placeholder="Any special requirements or symptoms..."
              value={apptNotes}
              onChange={(e) => setApptNotes(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Receive Payment Modal */}
      <Modal
        open={Boolean(payPatient)}
        onClose={() => setPayPatient(null)}
        title="Receive Payment"
        subtitle={payPatient ? `Patient: ${payPatient.name}` : undefined}
        size="md"
        footer={
          <>
            {selectedInvoice && (
              <button
                type="button"
                className="btn"
                style={{
                  marginRight: 'auto',
                  color: '#dc2626',
                  borderColor: '#fecaca',
                  background: '#fef2f2',
                }}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `Cancel invoice ${selectedInvoice.receiptNumber}? Any deducted stock will be refilled.`
                    )
                  ) {
                    return;
                  }
                  const num = selectedInvoice.receiptNumber;
                  await services.patients.deleteInvoice(selectedInvoice.id);
                  const remaining = pendingInvoices.filter(
                    (inv) => inv.id !== selectedInvoice.id
                  );
                  setPendingInvoices(remaining);
                  if (remaining.length > 0) {
                    setSelectedInvId(remaining[0].id);
                  } else {
                    setPayPatient(null);
                  }
                  await loadData();
                  showToast(`Cancelled ${num} & refilled stock`);
                }}
              >
                <Trash2 size={14} />
                {t('Cancel Invoice')}
              </button>
            )}
            <button
              type="button"
              className="btn"
              disabled={!selectedInvoice}
              onClick={() => window.print()}
            >
              <Printer size={14} />
              {t('Print')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!selectedInvoice}
              onClick={() =>
                void downloadInvoicePdf(
                  payInvoiceRef.current?.querySelector('.invoice-doc') as HTMLElement | null,
                  `Invoice_${selectedInvoice?.receiptNumber ?? 'receipt'}.pdf`
                )
              }
            >
              <FileText size={14} />
              {t('PDF')}
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={!selectedInvoice}
              onClick={() => void handleGoToCheckout()}
            >
              <CreditCard size={14} />
              {t('Checkout')}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {selectedInvoice && (
            <div
              ref={payInvoiceRef}
              style={{
                position: 'fixed',
                left: '-9999px',
                top: 0,
                width: '148mm',
                background: '#ffffff',
                pointerEvents: 'none',
              }}
            >
              <InvoiceDocument
                settings={clinicSettings}
                tx={selectedInvoice}
                currency="USD"
                patientPhone={payPatient?.phone}
                patientCode={payPatient?.code}
              />
            </div>
          )}
          <div
            style={{
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: 12,
              padding: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#1e40af', fontWeight: 600 }}>
                <span>Invoices: {selectedInvoice?.receiptNumber ?? 'None'}</span>
                {selectedInvoice && (
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    title="Edit Invoice"
                    style={{
                      width: 22,
                      height: 22,
                      padding: 0,
                      borderRadius: 6,
                      background: '#dbeafe',
                      borderColor: '#93c5fd',
                      color: '#1d4ed8',
                    }}
                    onClick={() => {
                      const pat = payPatient;
                      const inv = selectedInvoice;
                      setPayPatient(null);
                      setEditingInvoice(inv);
                      setChargePatient(pat);
                    }}
                  >
                    <Pen size={11} />
                  </button>
                )}
              </div>
              <div style={{ fontSize: 12, color: '#3b82f6' }}>
                {payMode === 'partial' && Number(payAmountUsd) > 0
                  ? t('Amount to Collect This Time')
                  : t('Remaining Balance Due')}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#1d4ed8' }}>
                {selectedInvoice
                  ? formatUsd(
                      payMode === 'partial' && Number(payAmountUsd) > 0
                        ? Math.min(selectedInvoice.balanceDueUsd, Number(payAmountUsd))
                        : selectedInvoice.balanceDueUsd
                    )
                  : '$0.00'}
              </div>
              {selectedInvoice && (
                <div className="mono" style={{ fontSize: 11.5, color: '#64748b' }}>
                  {formatKhr(
                    (payMode === 'partial' && Number(payAmountUsd) > 0
                      ? Math.min(selectedInvoice.balanceDueUsd, Number(payAmountUsd))
                      : selectedInvoice.balanceDueUsd) * DEFAULT_KHR_RATE
                  )}
                </div>
              )}
            </div>
          </div>

          {pendingInvoices.length > 1 && (
            <div className="form-group">
              <label htmlFor="rp-inv">Select Invoice</label>
              <select
                id="rp-inv"
                className="select"
                value={selectedInvId}
                onChange={(e) => {
                  setSelectedInvId(e.target.value);
                  const found = pendingInvoices.find((i) => i.id === e.target.value);
                  if (found) {
                    if (found.requestedPartialUsd && found.requestedPartialUsd > 0) {
                      setPayMode('partial');
                      setPayAmountUsd(
                        String(Math.min(found.balanceDueUsd, found.requestedPartialUsd))
                      );
                    } else {
                      setPayMode('full');
                      setPayAmountUsd(String(found.balanceDueUsd));
                    }
                  }
                }}
              >
                {pendingInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.receiptNumber} — Due {formatUsd(inv.balanceDueUsd)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Partial / Installment Toggle & Amount */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className={`btn ${payMode === 'partial' ? 'btn-blue' : ''}`}
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                if (payMode === 'partial') {
                  setPayMode('full');
                  if (selectedInvoice) setPayAmountUsd(String(selectedInvoice.balanceDueUsd));
                } else {
                  setPayMode('partial');
                  setPayAmountUsd(
                    selectedInvoice?.requestedPartialUsd
                      ? String(selectedInvoice.requestedPartialUsd)
                      : ''
                  );
                }
              }}
            >
              {payMode === 'partial'
                ? t('Partial / Installment (Active — Click to collect full balance)')
                : t('Partial / Installment')}
            </button>

            {payMode === 'partial' && (
              <div className="form-group">
                <label htmlFor="rp-amt">{t('Amount to Collect This Time ($)')}</label>
                <input
                  id="rp-amt"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedInvoice?.balanceDueUsd}
                  className="input mono"
                  placeholder={t('Enter amount front desk should collect...')}
                  value={payAmountUsd}
                  onChange={(e) => setPayAmountUsd(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Payment History */}
          {selectedInvoice && (
            <div
              className="card"
              style={{
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                background: 'var(--bg-surface-subtle)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12.5,
                  fontWeight: 700,
                }}
              >
                <span>{t('Payment History')}</span>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Total: {formatUsd(selectedInvoice.totalUsd)} · Paid:{' '}
                  {formatUsd(selectedInvoice.paidUsd)} · Remaining:{' '}
                  <span style={{ color: '#dc2626' }}>
                    {formatUsd(selectedInvoice.balanceDueUsd)}
                  </span>
                </span>
              </div>

              {selectedInvoice.payments.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  No payments recorded yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedInvoice.payments.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface)',
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {formatDateDdMmYyyy(
                            p.date ?? selectedInvoice.createdAt.slice(0, 10)
                          )}
                        </span>
                        <span className="badge badge-neutral" style={{ marginLeft: 8 }}>
                          {p.method.toUpperCase()}
                        </span>
                        {p.receivedBy && (
                          <span style={{ marginLeft: 8, color: 'var(--text-muted)' }}>
                            by {p.receivedBy}
                          </span>
                        )}
                      </div>
                      <strong className="mono" style={{ color: '#059669' }}>
                        {formatUsd(p.amountUsd)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Share Latest Invoice Modal */}
      <Modal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title="Share Latest Invoice"
        subtitle={shareTarget ? `Telegram delivery for ${shareTarget.patient.name}` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setShareTarget(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn pill-share"
              style={{ height: 36, padding: '0 16px' }}
              onClick={() => {
                const name = shareTarget?.patient.name ?? 'patient';
                setShareTarget(null);
                showToast(`Invoice summary shared to Telegram for ${name}`);
              }}
            >
              <Send size={14} />
              Send to Telegram
            </button>
          </>
        }
      >
        {shareTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Telegram Chat ID</div>
              <div className="mono" style={{ fontWeight: 700, marginTop: 2 }}>
                {shareTarget.patient.telegramChatId || 'Not linked (will send via clinic bot)'}
              </div>
            </div>
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Latest Invoice</div>
              {shareTarget.latestInvoice ? (
                <div style={{ marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
                  <span className="mono" style={{ fontWeight: 700 }}>
                    {shareTarget.latestInvoice.receiptNumber}
                  </span>
                  <span className="mono" style={{ fontWeight: 800, color: 'var(--action-blue)' }}>
                    {formatUsd(shareTarget.latestInvoice.totalUsd)}
                  </span>
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  No invoices yet for this patient.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Patient Sessions Modal */}
      <Modal
        open={Boolean(sessionsPatient)}
        onClose={() => setSessionsPatient(null)}
        title={sessionsPatient ? `Sessions — ${sessionsPatient.name}` : 'Sessions'}
        size="full"
        footer={
          <button type="button" className="btn" onClick={() => setSessionsPatient(null)}>
            {t('Close')}
          </button>
        }
      >
        {sessionsList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
            {t('No multi-session packages for this patient yet.')}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Package Name')}</th>
                  <th>{t('Service')}</th>
                  <th style={{ textAlign: 'center' }}>{t('Sessions Left')}</th>
                  <th>{t('Doctor')}</th>
                  <th>{t('Assistant')}</th>
                  <th style={{ minWidth: 155 }}>{t('Date')}</th>
                  <th style={{ textAlign: 'right' }}>{t('Action')}</th>
                </tr>
              </thead>
              <tbody>
                {sessionsList.map((pkg) => {
                  const history = pkg.deductionHistory ?? [];
                  const isExpanded = expandedSessionPkgId === pkg.id;
                  const arrowIdx = pkg.packageName.indexOf(' → ');
                  const pkgTitle = arrowIdx !== -1 ? pkg.packageName.slice(0, arrowIdx) : '—';
                  const srvTitle =
                    arrowIdx !== -1 ? pkg.packageName.slice(arrowIdx + 3) : pkg.packageName;
                  return (
                    <Fragment key={pkg.id}>
                      <tr>
                        <td style={{ fontWeight: 600 }}>{pkgTitle}</td>
                        <td style={{ fontWeight: 600 }}>{srvTitle}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`badge mono ${
                              pkg.remainingSessions > 0 ? 'badge-teal' : 'badge-neutral'
                            }`}
                          >
                            {pkg.remainingSessions} / {pkg.totalSessions}
                          </span>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{
                              height: 'auto',
                              padding: '5px 8px',
                              lineHeight: 1.35,
                              fontSize: 12.5,
                              minWidth: 135,
                            }}
                            value={pkg.doctorName ?? ''}
                            onChange={async (e) => {
                              const doctorName = e.target.value;
                              const updated = await services.patients.updatePackageStaff(pkg.id, {
                                doctorName,
                              });
                              setSessionsList((prev) =>
                                prev.map((p) => (p.id === pkg.id ? updated : p))
                              );
                            }}
                          >
                            <option value="">{t('-- Select Doctor --')}</option>
                            {staff.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                            {pkg.doctorName && !staff.some((s) => s.name === pkg.doctorName) && (
                              <option value={pkg.doctorName}>{pkg.doctorName}</option>
                            )}
                          </select>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{
                              height: 'auto',
                              padding: '5px 8px',
                              lineHeight: 1.35,
                              fontSize: 12.5,
                              minWidth: 135,
                            }}
                            value={pkg.assistantName ?? ''}
                            onChange={async (e) => {
                              const assistantName = e.target.value;
                              const updated = await services.patients.updatePackageStaff(pkg.id, {
                                assistantName,
                              });
                              setSessionsList((prev) =>
                                prev.map((p) => (p.id === pkg.id ? updated : p))
                              );
                            }}
                          >
                            <option value="">{t('-- Select Assistant --')}</option>
                            {staff.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                            {pkg.assistantName &&
                              !staff.some((s) => s.name === pkg.assistantName) && (
                                <option value={pkg.assistantName}>{pkg.assistantName}</option>
                              )}
                          </select>
                        </td>
                        <td>
                          <div style={{ width: 148 }}>
                            <DatePicker
                              value={sessionDeductDates[pkg.id] ?? getTodayIso()}
                              onChange={(val) =>
                                setSessionDeductDates((prev) => ({
                                  ...prev,
                                  [pkg.id]: val,
                                }))
                              }
                            />
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isExpanded ? 'btn-blue-outline' : ''}`}
                              onClick={() =>
                                setExpandedSessionPkgId((prev) =>
                                  prev === pkg.id ? null : pkg.id
                                )
                              }
                              title="View session usage history"
                            >
                              <History size={12} />
                              {t(`History${history.length > 0 ? ` (${history.length})` : ''}`)}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled={pkg.remainingSessions >= pkg.totalSessions}
                              title="Add 1 session back (undo wrong deduction)"
                              onClick={async () => {
                                await services.patients.restorePackageSession(pkg.id, 1);
                                if (sessionsPatient) {
                                  const bundle = await services.patients.getDetailBundle(
                                    sessionsPatient.id
                                  );
                                  setSessionsList(bundle?.packages ?? []);
                                }
                                showToast(`Restored +1 session to ${srvTitle}`);
                              }}
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-blue"
                              disabled={pkg.remainingSessions <= 0}
                              onClick={async () => {
                                const deductDate = sessionDeductDates[pkg.id] ?? getTodayIso();
                                await services.patients.deductPackageSession(pkg.id, 1, {
                                  deductedBy: user?.name,
                                  doctorName: pkg.doctorName,
                                  assistantName: pkg.assistantName,
                                  date: deductDate,
                                });
                                if (sessionsPatient) {
                                  const bundle = await services.patients.getDetailBundle(
                                    sessionsPatient.id
                                  );
                                  setSessionsList(bundle?.packages ?? []);
                                }
                                showToast(
                                  `Deducted 1 session from ${srvTitle} (${formatDateDdMmYyyy(deductDate)})`
                                );
                              }}
                            >
                              {t('-1 Deduct')}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td
                            colSpan={7}
                            style={{
                              background: 'var(--bg-surface-subtle)',
                              padding: '10px 14px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: 'var(--text-muted)',
                                marginBottom: 6,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                              }}
                            >
                              {t('Visit & Deduction History')}
                            </div>
                            {history.length === 0 ? (
                              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                                {t('No sessions deducted yet.')}
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {history.map((log) => (
                                  <div
                                    key={log.id}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: 8,
                                      fontSize: 12.5,
                                      padding: '5px 8px',
                                      borderRadius: 6,
                                      background: 'var(--bg-surface)',
                                      border: '1px solid var(--border-color)',
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                      <span className="mono" style={{ fontWeight: 600 }}>
                                        {formatDateDdMmYyyy(log.date)} · {log.time}
                                      </span>
                                      {log.doctorName && (
                                        <span className="badge badge-neutral">
                                          Doctor: {log.doctorName}
                                        </span>
                                      )}
                                      {log.assistantName && (
                                        <span className="badge badge-neutral">
                                          Assistant: {log.assistantName}
                                        </span>
                                      )}
                                      {log.deductedBy && (
                                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                                          by {log.deductedBy}
                                        </span>
                                      )}
                                    </div>
                                    <div className="mono" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                      <span style={{ color: '#dc2626', fontWeight: 600 }}>
                                        -{log.sessionsDeducted}
                                      </span>
                                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                                        ({log.remainingAfter} / {pkg.totalSessions} left)
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Delete Patient Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Patient"
        subtitle="This action removes the patient from the directory"
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={handleConfirmDeletePatient}>
              <Trash2 size={14} />
              Delete Patient
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5 }}>
          Are you sure you want to delete <strong>{deleteTarget?.name}</strong> (
          <span className="mono">{deleteTarget?.code}</span>)?
        </p>
      </Modal>

      <ChargeInvoiceModal
        open={Boolean(chargePatient)}
        onClose={() => {
          setChargePatient(null);
          setEditingInvoice(null);
        }}
        patient={chargePatient}
        editingInvoice={editingInvoice}
        staff={staff}
        catalog={catalog}
        receivedByName={user?.name ?? 'Staff'}
        onSaved={(msg) => {
          void loadData();
          showToast(msg);
        }}
      />
    </div>
  );
}
