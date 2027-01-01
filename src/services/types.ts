import type {
  Appointment,
  AppointmentStatus,
  ClinicalRecord,
  DashboardSummary,
  DepositRecord,
  FollowUpItem,
  InventoryItem,
  MedicalHistoryRecord,
  Patient,
  PatientDocument,
  PatientNote,
  PatientPackage,
  PaymentMethod,
  PaymentSplit,
  PosLineItem,
  PosTransaction,
  Prescription,
  ServiceItem,
  StaffMember,
  TreatmentRecord,
} from '../types/clinic';
import type { CurrencyCode } from '../utils/format';

export interface PatientOverviewRow {
  patient: Patient;
  notesCount: number;
  balanceDueUsd: number;
  originalTotalUsd: number;
}

export interface PatientDetailBundle {
  patient: Patient;
  notes: PatientNote[];
  treatments: TreatmentRecord[];
  clinicalRecords: ClinicalRecord[];
  invoices: PosTransaction[];
  deposits: DepositRecord[];
  prescriptions: Prescription[];
  appointments: Appointment[];
  documents: PatientDocument[];
  packages: PatientPackage[];
  balanceDueUsd: number;
  originalTotalUsd: number;
}

export interface IDashboardService {
  getSummary(): Promise<DashboardSummary>;
  getTodayAppointments(): Promise<Appointment[]>;
  getLowStockItems(): Promise<InventoryItem[]>;
  getDueFollowUps(): Promise<FollowUpItem[]>;
  markFollowUpCompleted(id: string): Promise<void>;
}

export interface IAppointmentService {
  listAll(): Promise<Appointment[]>;
  listByDate(dateIso: string): Promise<Appointment[]>;
  create(input: Omit<Appointment, 'id'>): Promise<Appointment>;
  updateStatus(id: string, status: AppointmentStatus): Promise<Appointment>;
  reschedule(id: string, newDate: string, newTime?: string): Promise<Appointment>;
  updateNotes(id: string, notes: string): Promise<Appointment>;
  remove(id: string): Promise<void>;
}

export interface IStaffService {
  listActive(): Promise<StaffMember[]>;
}

export interface ICatalogService {
  listActive(): Promise<ServiceItem[]>;
}

export interface IInventoryService {
  listAll(): Promise<InventoryItem[]>;
  listLowStock(): Promise<InventoryItem[]>;
}

export interface IPatientService {
  listOverview(): Promise<PatientOverviewRow[]>;
  getDetailBundle(patientId: string): Promise<PatientDetailBundle | null>;
  create(
    input: Omit<Patient, 'id' | 'code' | 'createdAt'> & { createdAt?: string }
  ): Promise<Patient>;
  update(patientId: string, patch: Partial<Patient>): Promise<Patient>;
  togglePin(patientId: string): Promise<Patient>;
  remove(patientId: string): Promise<void>;
  listNotes(patientId: string): Promise<PatientNote[]>;
  addNote(
    patientId: string,
    content: string,
    authorName: string,
    title?: string,
    date?: string,
    medicalHistory?: MedicalHistoryRecord,
    photos?: string[]
  ): Promise<PatientNote>;
  updateNote(
    noteId: string,
    patch: { title?: string; content: string; date?: string; medicalHistory?: MedicalHistoryRecord; photos?: string[] }
  ): Promise<PatientNote>;
  toggleNoteDone(noteId: string): Promise<void>;
  deleteNote(noteId: string): Promise<void>;
  addTreatment(
    input: Omit<TreatmentRecord, 'id'>
  ): Promise<TreatmentRecord>;
  deleteTreatment(treatmentId: string): Promise<void>;
  deleteInvoice(invoiceId: string): Promise<void>;
  addClinicalRecord(
    input: Omit<ClinicalRecord, 'id'>
  ): Promise<ClinicalRecord>;
  deleteClinicalRecord(recordId: string): Promise<void>;
  addPrescription(input: Omit<Prescription, 'id'>): Promise<Prescription>;
  addDeposit(input: Omit<DepositRecord, 'id'>): Promise<DepositRecord>;
  addDocument(input: Omit<PatientDocument, 'id'>): Promise<PatientDocument>;
  receivePayment(
    invoiceId: string,
    amountUsd: number,
    method: PaymentMethod,
    meta?: { receivedBy?: string; date?: string }
  ): Promise<PosTransaction>;
  updatePackageStaff(
    packageId: string,
    patch: { doctorName?: string; assistantName?: string }
  ): Promise<PatientPackage>;
  deductPackageSession(
    packageId: string,
    count?: number,
    meta?: { deductedBy?: string; doctorName?: string; assistantName?: string; date?: string }
  ): Promise<PatientPackage>;
  restorePackageSession(
    packageId: string,
    count?: number
  ): Promise<PatientPackage>;
}

export interface CreateCheckoutInput {
  patientId?: string;
  patientName: string;
  currency: CurrencyCode;
  items: PosLineItem[];
  subtotalUsd: number;
  discountUsd: number;
  taxUsd?: number;
  totalUsd: number;
  requestedPartialUsd?: number;
  payments: PaymentSplit[];
  commissionStaffId?: string;
  commissionUsd?: number;
  receivedBy?: string;
  invoiceDate?: string;
  invoiceTime?: string;
}

export interface IPosService {
  listAll(): Promise<PosTransaction[]>;
  listTodayTransactions(): Promise<PosTransaction[]>;
  createCheckout(input: CreateCheckoutInput): Promise<PosTransaction>;
  updateInvoice(invoiceId: string, input: CreateCheckoutInput): Promise<PosTransaction>;
  setRequestedPartial(invoiceId: string, amountUsd?: number): Promise<PosTransaction>;
}
