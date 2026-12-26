import type { CurrencyCode } from '../utils/format';

export type StaffRole = 'front_desk' | 'therapist' | 'doctor' | 'manager';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  specialty?: string;
  commissionRate: number;
  active: boolean;
}

export type Gender = 'Female' | 'Male' | 'Other';

export interface PatientNote {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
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

export type ServiceCategory = 'treatment' | 'package' | 'product';

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  priceUsd: number;
  durationMinutes?: number;
  linkedInventoryId?: string;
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

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCostUsd: number;
  retailPriceUsd?: number;
  expiryDate?: string; // YYYY-MM-DD
}

export type PaymentMethod = 'cash' | 'aba' | 'acleda' | 'wing' | 'card' | 'transfer';

export interface PaymentSplit {
  method: PaymentMethod;
  amountUsd: number;
}

export interface PosLineItem {
  serviceId: string;
  name: string;
  category: ServiceCategory;
  quantity: number;
  unitPriceUsd: number;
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
  totalUsd: number;
  paidUsd: number;
  balanceDueUsd: number;
  payments: PaymentSplit[];
  commissionStaffId?: string;
  commissionUsd?: number;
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
