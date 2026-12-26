import {
  CalendarPlus,
  Check,
  CreditCard,
  Eye,
  FileText,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { services } from '../services';
import type { PatientOverviewRow } from '../services/types';
import type {
  Gender,
  Patient,
  PatientNote,
  PaymentMethod,
  PosTransaction,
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

  const [rows, setRows] = useState<PatientOverviewRow[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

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
  const [regTelegram, setRegTelegram] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regAllergies, setRegAllergies] = useState('');
  const [regPackage, setRegPackage] = useState(false);
  const [regConsent, setRegConsent] = useState(true);
  const [regNotes, setRegNotes] = useState('');

  // Notes Modal
  const [notesPatient, setNotesPatient] = useState<Patient | null>(null);
  const [notesList, setNotesList] = useState<PatientNote[]>([]);
  const [newNoteText, setNewNoteText] = useState('');

  // Quick Appointment Modal
  const [apptPatient, setApptPatient] = useState<Patient | null>(null);
  const [apptDate, setApptDate] = useState(getTodayIso());
  const [apptTime, setApptTime] = useState('14:00');
  const [apptProviderId, setApptProviderId] = useState('');
  const [apptTreatmentId, setApptTreatmentId] = useState('');
  const [apptNotes, setApptNotes] = useState('');

  // Receive Payment Modal
  const [payPatient, setPayPatient] = useState<Patient | null>(null);
  const [pendingInvoices, setPendingInvoices] = useState<PosTransaction[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full');
  const [payAmountUsd, setPayAmountUsd] = useState('0');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');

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

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ patient, balanceDueUsd }) => {
      if (segment === 'package' && !patient.isPackageMember) return false;
      if (onlyDue && balanceDueUsd <= 0) return false;
      if (!q) return true;
      return (
        patient.name.toLowerCase().includes(q) ||
        patient.phone.toLowerCase().includes(q) ||
        patient.code.toLowerCase().includes(q)
      );
    });
  }, [rows, search, segment, onlyDue]);

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regPhone.trim()) return;
    await services.patients.create({
      name: regName.trim(),
      phone: regPhone.trim(),
      dateOfBirth: regDob || undefined,
      gender: regGender,
      assignedSpecialistId: regSpecialist || undefined,
      telegramChatId: regTelegram.trim() || undefined,
      address: regAddress.trim() || undefined,
      allergies: regAllergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isPackageMember: regPackage,
      consentSigned: regConsent,
      consentDate: regConsent ? getTodayIso() : undefined,
      notes: regNotes.trim() || undefined,
    });
    setRegOpen(false);
    setRegName('');
    setRegPhone('');
    setRegDob('');
    setRegTelegram('');
    setRegAddress('');
    setRegAllergies('');
    setRegPackage(false);
    setRegNotes('');
    await loadData();
  };

  const openNotesModal = async (patient: Patient) => {
    setNotesPatient(patient);
    const list = await services.patients.listNotes(patient.id);
    setNotesList(list);
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!notesPatient || !newNoteText.trim()) return;
    await services.patients.addNote(
      notesPatient.id,
      newNoteText.trim(),
      user?.name ?? 'Staff'
    );
    setNewNoteText('');
    setNotesList(await services.patients.listNotes(notesPatient.id));
    await loadData();
  };

  const openApptModal = (patient: Patient) => {
    setApptPatient(patient);
    setApptDate(getTodayIso());
    setApptTime('14:00');
    setApptProviderId(patient.assignedSpecialistId ?? '');
    setApptTreatmentId('');
    setApptNotes('');
  };

  const handleSaveAppt = async (e: FormEvent) => {
    e.preventDefault();
    if (!apptPatient || !apptDate || !apptTime) return;
    await services.appointments.create({
      patientId: apptPatient.id,
      patientName: apptPatient.name,
      patientPhone: apptPatient.phone,
      date: apptDate,
      time: apptTime,
      providerId: apptProviderId || undefined,
      treatmentId: apptTreatmentId || undefined,
      status: 'booked',
      notes: apptNotes.trim() || undefined,
    });
    setApptPatient(null);
  };

  const openPayModal = async (patient: Patient) => {
    const bundle = await services.patients.getDetailBundle(patient.id);
    const due = bundle?.invoices.filter((i) => i.balanceDueUsd > 0) ?? [];
    setPayPatient(patient);
    setPendingInvoices(due);
    if (due.length > 0) {
      setSelectedInvId(due[0].id);
      setPayMode('full');
      setPayAmountUsd(String(due[0].balanceDueUsd));
    }
  };

  const handleReceivePayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInvId) return;
    const amt = Number(payAmountUsd);
    if (Number.isNaN(amt) || amt <= 0) return;
    await services.patients.receivePayment(selectedInvId, amt, payMethod);
    setPayPatient(null);
    await loadData();
  };

  return (
    <div className="patients-page">
      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-left">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="search-input"
              placeholder="Search patients by name, phone, or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="segmented" role="group" aria-label="Patient type filter">
            <button
              type="button"
              className={`segmented-btn ${segment === 'all' ? 'active' : ''}`}
              onClick={() => setSegment('all')}
            >
              All ({rows.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${segment === 'package' ? 'active' : ''}`}
              onClick={() => setSegment('package')}
            >
              Package
            </button>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${onlyDue ? 'btn-due-active' : ''}`}
            onClick={() => setOnlyDue((v) => !v)}
          >
            Due Balance
          </button>
        </div>

        <button
          type="button"
          className="btn btn-blue"
          onClick={() => setRegOpen(true)}
        >
          <Plus size={15} />
          Register Patient
        </button>
      </div>

      {/* Patient Directory Table */}
      <div className="card">
        {loading ? (
          <div className="card-body">Loading patients…</div>
        ) : filteredRows.length === 0 ? (
          <div className="card-body" style={{ color: 'var(--text-muted)' }}>
            No matching patients found.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Contact</th>
                  <th>Assigned Specialist</th>
                  <th>Registered</th>
                  <th>Quick Actions</th>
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
                        <button
                          type="button"
                          className="patient-link"
                          onClick={() => navigate(`/patient/${patient.id}`)}
                        >
                          {patient.name}
                        </button>
                        <div className="patient-meta-row">
                          <span className="badge badge-neutral mono">
                            {patient.code}
                          </span>
                          {patient.isPackageMember && (
                            <span className="badge badge-teal">Package</span>
                          )}
                          {patient.allergies.length > 0 && (
                            <span className="badge badge-danger">
                              Allergy: {patient.allergies[0]}
                            </span>
                          )}
                          {!patient.consentSigned && (
                            <span className="badge badge-warning">
                              No Consent
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="mono">{formatPhone(patient.phone)}</div>
                        {patient.telegramChatId && (
                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--text-muted)',
                            }}
                          >
                            TG: {patient.telegramChatId}
                          </div>
                        )}
                      </td>

                      <td>{specialist ?? 'Unassigned'}</td>

                      <td className="mono">
                        {formatDateDdMmYyyy(patient.createdAt)}
                      </td>

                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className={`btn btn-icon btn-sm pin-btn ${
                              patient.pinned ? 'pinned' : ''
                            }`}
                            onClick={async () => {
                              await services.patients.togglePin(patient.id);
                              await loadData();
                            }}
                            title={patient.pinned ? 'Unpin' : 'Pin to top'}
                          >
                            <Pin size={13} />
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => openNotesModal(patient)}
                          >
                            <FileText size={13} />
                            Notes ({notesCount})
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => openApptModal(patient)}
                          >
                            <CalendarPlus size={13} />
                            Appt
                          </button>

                          <button
                            type="button"
                            className={`btn btn-sm ${
                              balanceDueUsd > 0 ? 'btn-danger' : ''
                            }`}
                            onClick={() => openPayModal(patient)}
                          >
                            <CreditCard size={13} />
                            Bal: {formatUsd(balanceDueUsd)}
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-blue"
                            onClick={() => navigate(`/invoices?charge=${patient.id}`)}
                          >
                            Charge
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => navigate(`/patient/${patient.id}?tab=invoices`)}
                          >
                            Inv History
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => navigate(`/patient/${patient.id}`)}
                          >
                            <Eye size={13} />
                            View Details
                          </button>

                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            onClick={async () => {
                              await services.patients.remove(patient.id);
                              await loadData();
                            }}
                            title="Delete patient"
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

      {/* Register New Patient Modal */}
      <Modal
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register New Patient"
        subtitle="Single Name field · Dates in dd/mm/yyyy"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setRegOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" form="reg-form" className="btn btn-blue">
              Save Patient
            </button>
          </>
        }
      >
        <form id="reg-form" onSubmit={handleRegisterSubmit}>
          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                className="input"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Nattida Srisai"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-phone">Phone Number *</label>
              <input
                id="reg-phone"
                className="input"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-dob">Date of Birth</label>
              <DatePicker
                id="reg-dob"
                value={regDob}
                onChange={setRegDob}
                placeholder="dd/mm/yyyy"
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
              <label htmlFor="reg-spec">Assigned Specialist</label>
              <select
                id="reg-spec"
                className="select"
                value={regSpecialist}
                onChange={(e) => setRegSpecialist(e.target.value)}
              >
                <option value="">Unassigned</option>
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
              <label htmlFor="reg-tg">Telegram Chat ID</label>
              <input
                id="reg-tg"
                className="input"
                value={regTelegram}
                onChange={(e) => setRegTelegram(e.target.value)}
                placeholder="@username or chat ID"
              />
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="reg-address">Address</label>
              <input
                id="reg-address"
                className="input"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="District / Street"
              />
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="reg-allergies">Allergies (comma-separated)</label>
              <input
                id="reg-allergies"
                className="input"
                value={regAllergies}
                onChange={(e) => setRegAllergies(e.target.value)}
                placeholder="e.g. Lidocaine, Sulfonamides"
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={regPackage}
                onChange={(e) => setRegPackage(e.target.checked)}
              />
              Package Member
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={regConsent}
                onChange={(e) => setRegConsent(e.target.checked)}
              />
              Consent Form Signed
            </label>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="reg-notes">Medical History / Notes</label>
              <textarea
                id="reg-notes"
                className="textarea"
                rows={2}
                value={regNotes}
                onChange={(e) => setRegNotes(e.target.value)}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Patient Notebook Modal */}
      <Modal
        open={Boolean(notesPatient)}
        onClose={() => setNotesPatient(null)}
        title={`Patient Notebook · ${notesPatient?.name ?? ''}`}
        subtitle={notesPatient?.code}
        size="md"
      >
        <form
          onSubmit={handleAddNote}
          style={{ display: 'flex', gap: 8, alignItems: 'center' }}
        >
          <input
            className="input"
            placeholder="Add clinical or front-desk note…"
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-blue">
            Add Entry
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {notesList.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              No notes recorded yet.
            </div>
          ) : (
            notesList.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      textDecoration: n.done ? 'line-through' : 'none',
                    }}
                  >
                    {n.content}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      marginTop: 3,
                    }}
                  >
                    <span className="mono">{formatDateDdMmYyyy(n.date)}</span> ·{' '}
                    {n.authorName}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${n.done ? 'btn-primary' : ''}`}
                    onClick={async () => {
                      if (!notesPatient) return;
                      await services.patients.toggleNoteDone(n.id);
                      setNotesList(
                        await services.patients.listNotes(notesPatient.id)
                      );
                    }}
                  >
                    <Check size={12} />
                    {n.done ? 'Done' : 'Mark Done'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    onClick={async () => {
                      if (!notesPatient) return;
                      await services.patients.deleteNote(n.id);
                      setNotesList(
                        await services.patients.listNotes(notesPatient.id)
                      );
                      await loadData();
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Quick Schedule Appointment Modal */}
      <Modal
        open={Boolean(apptPatient)}
        onClose={() => setApptPatient(null)}
        title={`Schedule Appointment · ${apptPatient?.name ?? ''}`}
        subtitle="Required: Name, Phone, Date, Time (10:00–20:00)"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setApptPatient(null)}
            >
              Cancel
            </button>
            <button type="submit" form="quick-appt-form" className="btn btn-blue">
              Book Appointment
            </button>
          </>
        }
      >
        <form id="quick-appt-form" onSubmit={handleSaveAppt}>
          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="qa-date">Date *</label>
              <DatePicker
                id="qa-date"
                value={apptDate}
                onChange={setApptDate}
              />
            </div>

            <div className="form-group">
              <label htmlFor="qa-time">Time *</label>
              <select
                id="qa-time"
                className="select mono"
                value={apptTime}
                onChange={(e) => setApptTime(e.target.value)}
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="qa-prov">Provider (Optional)</label>
              <select
                id="qa-prov"
                className="select"
                value={apptProviderId}
                onChange={(e) => setApptProviderId(e.target.value)}
              >
                <option value="">Unassigned</option>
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
              <label htmlFor="qa-srv">Treatment (Optional)</label>
              <select
                id="qa-srv"
                className="select"
                value={apptTreatmentId}
                onChange={(e) => setApptTreatmentId(e.target.value)}
              >
                <option value="">Select later</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatUsd(c.priceUsd)})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="qa-notes">Notes (Optional)</label>
              <textarea
                id="qa-notes"
                className="textarea"
                rows={2}
                value={apptNotes}
                onChange={(e) => setApptNotes(e.target.value)}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Receive Payment Modal */}
      <Modal
        open={Boolean(payPatient)}
        onClose={() => setPayPatient(null)}
        title={`Receive Payment · ${payPatient?.name ?? ''}`}
        size="sm"
        footer={
          pendingInvoices.length > 0 ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setPayPatient(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="receive-pay-form"
                className="btn btn-blue"
              >
                Confirm Payment
              </button>
            </>
          ) : undefined
        }
      >
        {pendingInvoices.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            No pending balance due for this patient.
          </div>
        ) : (
          <form
            id="receive-pay-form"
            onSubmit={handleReceivePayment}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div className="form-group">
              <label htmlFor="pay-inv">Pending Invoice</label>
              <select
                id="pay-inv"
                className="select mono"
                value={selectedInvId}
                onChange={(e) => {
                  const next = pendingInvoices.find(
                    (i) => i.id === e.target.value
                  );
                  setSelectedInvId(e.target.value);
                  if (next) setPayAmountUsd(String(next.balanceDueUsd));
                }}
              >
                {pendingInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.receiptNumber} · Due {formatUsd(inv.balanceDueUsd)}
                  </option>
                ))}
              </select>
            </div>

            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${payMode === 'full' ? 'active' : ''}`}
                onClick={() => {
                  setPayMode('full');
                  const inv = pendingInvoices.find(
                    (i) => i.id === selectedInvId
                  );
                  if (inv) setPayAmountUsd(String(inv.balanceDueUsd));
                }}
              >
                Pay Full
              </button>
              <button
                type="button"
                className={`segmented-btn ${
                  payMode === 'partial' ? 'active' : ''
                }`}
                onClick={() => setPayMode('partial')}
              >
                Partial / Installment
              </button>
            </div>

            <div className="form-group">
              <label htmlFor="pay-amt">
                Amount (USD) ·{' '}
                <span className="mono">
                  {formatKhr(Number(payAmountUsd || 0) * DEFAULT_KHR_RATE)}
                </span>
              </label>
              <input
                id="pay-amt"
                type="number"
                step="0.01"
                min="0.01"
                className="input mono"
                value={payAmountUsd}
                readOnly={payMode === 'full'}
                onChange={(e) => setPayAmountUsd(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="pay-method">Payment Method</label>
              <select
                id="pay-method"
                className="select"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              >
                <option value="cash">Cash</option>
                <option value="aba">ABA Transfer</option>
                <option value="acleda">ACLEDA</option>
                <option value="wing">Wing</option>
                <option value="card">Card</option>
              </select>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
