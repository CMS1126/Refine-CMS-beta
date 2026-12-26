import type {
  ClinicalRecord,
  DepositRecord,
  Patient,
  PatientDocument,
  PatientNote,
  PaymentMethod,
  PosTransaction,
  Prescription,
  TreatmentRecord,
} from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import type {
  IPatientService,
  PatientDetailBundle,
  PatientOverviewRow,
} from '../types';
import {
  mockAppointments,
  mockClinicalRecords,
  mockDeposits,
  mockDocuments,
  mockPatientNotes,
  mockPatientPackages,
  mockPatients,
  mockPrescriptions,
  mockTransactions,
  mockTreatmentHistory,
} from './seed';

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export const mockPatientService: IPatientService = {
  async listOverview(): Promise<PatientOverviewRow[]> {
    return mockPatients
      .map((patient) => {
        const notesCount = mockPatientNotes.filter(
          (n) => n.patientId === patient.id
        ).length;
        const patientInvoices = mockTransactions.filter(
          (t) => t.patientId === patient.id
        );
        const balanceDueUsd = patientInvoices.reduce(
          (sum, t) => sum + t.balanceDueUsd,
          0
        );
        const originalTotalUsd = patientInvoices.reduce(
          (sum, t) => sum + t.totalUsd,
          0
        );
        return {
          patient: { ...patient },
          notesCount,
          balanceDueUsd,
          originalTotalUsd,
        };
      })
      .sort((a, b) => {
        if (Boolean(a.patient.pinned) !== Boolean(b.patient.pinned)) {
          return a.patient.pinned ? -1 : 1;
        }
        return b.patient.createdAt.localeCompare(a.patient.createdAt);
      });
  },

  async getDetailBundle(patientId: string): Promise<PatientDetailBundle | null> {
    const patient = mockPatients.find((p) => p.id === patientId);
    if (!patient) return null;

    const invoices = mockTransactions.filter((t) => t.patientId === patientId);
    const balanceDueUsd = invoices.reduce((s, t) => s + t.balanceDueUsd, 0);
    const originalTotalUsd = invoices.reduce((s, t) => s + t.totalUsd, 0);

    return {
      patient: { ...patient },
      notes: mockPatientNotes
        .filter((n) => n.patientId === patientId)
        .map((n) => ({ ...n })),
      treatments: mockTreatmentHistory
        .filter((t) => t.patientId === patientId)
        .map((t) => ({ ...t })),
      clinicalRecords: mockClinicalRecords
        .filter((c) => c.patientId === patientId)
        .map((c) => ({ ...c })),
      invoices: invoices.map((i) => ({ ...i })),
      deposits: mockDeposits
        .filter((d) => d.patientId === patientId)
        .map((d) => ({ ...d })),
      prescriptions: mockPrescriptions
        .filter((rx) => rx.patientId === patientId)
        .map((rx) => ({ ...rx })),
      appointments: mockAppointments
        .filter((a) => a.patientId === patientId)
        .map((a) => ({ ...a })),
      documents: mockDocuments
        .filter((d) => d.patientId === patientId)
        .map((d) => ({ ...d })),
      packages: mockPatientPackages
        .filter((pk) => pk.patientId === patientId)
        .map((pk) => ({ ...pk })),
      balanceDueUsd,
      originalTotalUsd,
    };
  },

  async create(
    input: Omit<Patient, 'id' | 'code' | 'createdAt'>
  ): Promise<Patient> {
    const nextNum = mockPatients.length + 1;
    const created: Patient = {
      ...input,
      id: nextId('pat'),
      code: `P${String(nextNum).padStart(4, '0')}`,
      createdAt: getTodayIso(),
    };
    mockPatients.unshift(created);
    return { ...created };
  },

  async update(patientId: string, patch: Partial<Patient>): Promise<Patient> {
    const target = mockPatients.find((p) => p.id === patientId);
    if (!target) throw new Error(`Patient ${patientId} not found`);
    Object.assign(target, patch);
    return { ...target };
  },

  async togglePin(patientId: string): Promise<Patient> {
    const target = mockPatients.find((p) => p.id === patientId);
    if (!target) throw new Error(`Patient ${patientId} not found`);
    target.pinned = !target.pinned;
    return { ...target };
  },

  async remove(patientId: string): Promise<void> {
    const idx = mockPatients.findIndex((p) => p.id === patientId);
    if (idx !== -1) mockPatients.splice(idx, 1);
  },

  async listNotes(patientId: string): Promise<PatientNote[]> {
    return mockPatientNotes
      .filter((n) => n.patientId === patientId)
      .map((n) => ({ ...n }));
  },

  async addNote(
    patientId: string,
    content: string,
    authorName: string,
    title?: string,
    date?: string
  ): Promise<PatientNote> {
    const note: PatientNote = {
      id: nextId('pn'),
      patientId,
      date: date ?? getTodayIso(),
      title,
      content,
      authorName,
      done: false,
    };
    mockPatientNotes.unshift(note);
    return { ...note };
  },

  async updateNote(
    noteId: string,
    patch: { title?: string; content: string; date?: string }
  ): Promise<PatientNote> {
    const target = mockPatientNotes.find((n) => n.id === noteId);
    if (!target) throw new Error(`Note ${noteId} not found`);
    target.content = patch.content;
    if (patch.title !== undefined) target.title = patch.title;
    if (patch.date) target.date = patch.date;
    return { ...target };
  },

  async toggleNoteDone(noteId: string): Promise<void> {
    const target = mockPatientNotes.find((n) => n.id === noteId);
    if (target) target.done = !target.done;
  },

  async deleteNote(noteId: string): Promise<void> {
    const idx = mockPatientNotes.findIndex((n) => n.id === noteId);
    if (idx !== -1) mockPatientNotes.splice(idx, 1);
  },

  async addTreatment(
    input: Omit<TreatmentRecord, 'id'>
  ): Promise<TreatmentRecord> {
    const rec: TreatmentRecord = { ...input, id: nextId('tr') };
    mockTreatmentHistory.unshift(rec);
    return { ...rec };
  },

  async deleteTreatment(treatmentId: string): Promise<void> {
    const idx = mockTreatmentHistory.findIndex((t) => t.id === treatmentId);
    if (idx !== -1) mockTreatmentHistory.splice(idx, 1);
  },

  async deleteInvoice(invoiceId: string): Promise<void> {
    const idx = mockTransactions.findIndex((t) => t.id === invoiceId);
    if (idx !== -1) mockTransactions.splice(idx, 1);
  },

  async addClinicalRecord(
    input: Omit<ClinicalRecord, 'id'>
  ): Promise<ClinicalRecord> {
    const rec: ClinicalRecord = { ...input, id: nextId('cr') };
    mockClinicalRecords.unshift(rec);
    return { ...rec };
  },

  async addPrescription(
    input: Omit<Prescription, 'id'>
  ): Promise<Prescription> {
    const rx: Prescription = { ...input, id: nextId('rx') };
    mockPrescriptions.unshift(rx);
    return { ...rx };
  },

  async addDeposit(input: Omit<DepositRecord, 'id'>): Promise<DepositRecord> {
    const dep: DepositRecord = { ...input, id: nextId('dep') };
    mockDeposits.unshift(dep);
    return { ...dep };
  },

  async addDocument(
    input: Omit<PatientDocument, 'id'>
  ): Promise<PatientDocument> {
    const doc: PatientDocument = { ...input, id: nextId('doc') };
    mockDocuments.unshift(doc);
    return { ...doc };
  },

  async receivePayment(
    invoiceId: string,
    amountUsd: number,
    method: PaymentMethod,
    meta?: { receivedBy?: string; date?: string }
  ): Promise<PosTransaction> {
    const inv = mockTransactions.find((t) => t.id === invoiceId);
    if (!inv) throw new Error(`Invoice ${invoiceId} not found`);
    const applied = Math.min(amountUsd, inv.balanceDueUsd);
    inv.paidUsd += applied;
    inv.balanceDueUsd = Math.max(0, inv.balanceDueUsd - applied);
    if (meta?.receivedBy) inv.receivedBy = meta.receivedBy;
    inv.payments.push({
      method,
      amountUsd: applied,
      date: meta?.date ?? getTodayIso(),
      receivedBy: meta?.receivedBy,
    });
    return { ...inv };
  },
};
