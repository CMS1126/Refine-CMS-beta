import type { CurrencyCode } from '../utils/format';

export type StaffRole = 'front_desk' | 'therapist' | 'doctor' | 'manager' | 'nurse' | 'receptionist' | 'admin';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  specialty?: string;
  phone?: string;
  email?: string;
  hasLoginAccount?: boolean;
  commissionRate: number;
  active: boolean;
  permissions?: Record<string, boolean>;
}

export type Gender = 'Female' | 'Male' | 'Other';

export interface PatientNote {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  title?: string;
  content: string;
  authorName: string;
  done: boolean;
}

export interface ClinicalRecord {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  doctorName: string;
  diagnosis: string;
  treatment: string;
  costUsd: number;
  notes?: string;
}

export interface PrescriptionItem {
  medicineName: string;
  morning: number;
  afternoon: number;
  night: number;
  days: number;
  totalQty: number;
}

export interface Prescription {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  doctorName: string;
  items: PrescriptionItem[];
  instructions?: string;
}

export interface DepositRecord {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  amountUsd: number;
  method: PaymentMethod;
  note?: string;
}

export interface PatientDocument {
  id: string;
  patientId: string;
  fileName: string;
  fileType: string;
  sizeLabel: string;
  uploadedAt: string; // YYYY-MM-DD
}

export interface Patient {
  id: string;
  code: string; // e.g. P0001
  /** Single name field — no first/last split */
  name: string;
  phone: string;
  email?: string;
  telegramChatId?: string;
  gender?: Gender;
  dateOfBirth?: string; // YYYY-MM-DD (displayed dd/mm/yyyy)
  address?: string;
  assignedSpecialistId?: string;
  isPackageMember?: boolean;
  pinned?: boolean;
  allergies: string[];
  consentSigned: boolean;
  consentDate?: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string; // YYYY-MM-DD
}

export type AppointmentStatus =
  | 'booked'
  | 'confirmed'
  | 'checked_in'
  | 'in_treatment'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  patientId?: string;
  /** Required */
  patientName: string;
  /** Required */
  patientPhone: string;
  /** Required — internal YYYY-MM-DD, displayed as dd/mm/yyyy */
  date: string;
  /** Required — HH:mm within 10:00–20:00 */
  time: string;
  durationMinutes?: number;
  providerId?: string;
  treatmentId?: string;
  status: AppointmentStatus;
  notes?: string;
  advanceReminderDate?: string;
}

export interface TreatmentRecord {
  id: string;
  patientId: string;
  appointmentId?: string;
  invoiceNumber?: string;
  date: string; // YYYY-MM-DD
  treatmentName: string;
  providerName: string;
  quantity: number;
  unitPriceUsd: number;
  discountUsd: number;
  totalUsd: number;
  notes?: string;
  packageRedemptionId?: string;
}

export type ServiceCategory =
  | 'treatment'
  | 'package'
  | 'product'
  | 'biostimulator'
  | 'botox'
  | 'filler'
  | 'hair'
  | 'iv therapy'
  | 'laser'
  | 'lipo injection'
  | 'other'
  | 'prp'
  | 'skinbooster'
  | 'spa'
  | 'thread'
  | 'tirzepatide'
  | string;

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  priceUsd: number;
  durationMinutes?: number;
  description?: string;
  linkedInventoryId?: string;
  discountTitle?: string;
  discountStart?: string;
  discountEnd?: string;
  discountPercent?: number;
  bundledServiceIds?: string[];
  bundledInventoryIds?: string[];
  active: boolean;
}

export interface PatientPackage {
  id: string;
  patientId: string;
  packageName: string;
  totalSessions: number;
  remainingSessions: number;
  purchasePriceUsd: number;
  purchasedAt: string; // YYYY-MM-DD
  expiresAt?: string; // YYYY-MM-DD
}

export interface StockHistoryEntry {
  id: string;
  dateTime: string;
  qtyAdded: number;
  newExpiry?: string;
  notes?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category?: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCostUsd: number;
  retailPriceUsd?: number;
  supplier?: string;
  expiryDate?: string; // YYYY-MM-DD
  seasonalDiscountPercent?: number;
  seasonalDiscountStart?: string;
  seasonalDiscountEnd?: string;
  stockHistory?: StockHistoryEntry[];
}

export type PaymentMethod = 'cash' | 'aba' | 'acleda' | 'wing' | 'card' | 'transfer' | 'other';

export interface PaymentSplit {
  method: PaymentMethod;
  amountUsd: number;
  date?: string;
  receivedBy?: string;
}

export interface PosLineItem {
  serviceId: string;
  name: string;
  category: ServiceCategory;
  quantity: number;
  unitPriceUsd: number;
  itemDiscountUsd?: number;
  commissionUsd?: number;
  note?: string;
}

export interface PosTransaction {
  id: string;
  receiptNumber: string;
  patientId?: string;
  patientName: string;
  currency: CurrencyCode;
  items: PosLineItem[];
  subtotalUsd: number;
  discountUsd: number;
  taxUsd?: number;
  totalUsd: number;
  paidUsd: number;
  balanceDueUsd: number;
  payments: PaymentSplit[];
  commissionStaffId?: string;
  commissionUsd?: number;
  receivedBy?: string;
  invoiceTime?: string;
  createdAt: string; // ISO string
}

export interface FollowUpItem {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  dueDate: string; // YYYY-MM-DD
  reason: string;
  completed: boolean;
}

export interface DashboardSummary {
  todayDate: string; // YYYY-MM-DD
  appointmentsTodayCount: number;
  checkedInOrInTreatmentCount: number;
  revenueTodayUsd: number;
  transactionsTodayCount: number;
  lowStockCount: number;
  followUpsDueCount: number;
}

export interface ClinicSettings {
  clinicName: string;
  phone: string;
  address: string;
  logoDataUrl?: string;
  defaultCommissionRate: number;
  invoicePrefix: string;
  invoiceSequenceStart: number;
  businessHours: string;
  holidays: string;
  uiVisibility: {
    appointments: boolean;
    chargeBill: boolean;
    documents: boolean;
    patientRecord: boolean;
    prescription: boolean;
    receivePayment: boolean;
    treatmentList: boolean;
    invoiceHistory: boolean;
    deposits: boolean;
    notes: boolean;
  };
}
