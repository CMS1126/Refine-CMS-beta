import type { CurrencyCode } from '../utils/format';

export type StaffRole = 'front_desk' | 'therapist' | 'doctor' | 'manager' | 'nurse' | 'receptionist' | 'admin';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  specialty?: string;
  phone?: string;
  email?: string;
  password?: string;
  hasLoginAccount?: boolean;
  commissionRate: number;
  active: boolean;
  permissions?: Record<string, boolean>;
}

export type Gender = 'Female' | 'Male' | 'Other';

export interface MedicalHistoryRecord {
  photos?: string[]; // data URLs of patient photos
  chiefComplaint: string;
  historyOfPresentIllness: string;
  pastMedicalHistory: string;
  familyHistory: string;
  diagnosis: string;
  treatmentPlans: string;
}

export interface PatientNote {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  title?: string;
  content: string;
  authorName: string;
  done: boolean;
  photos?: string[];
  medicalHistory?: MedicalHistoryRecord;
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
  photoDataUrl?: string;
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
  | 'rescheduled'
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
  rescheduledTo?: string;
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
  sessions?: number;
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

export interface ServiceSessionTier {
  sessions: number;
  priceUsd: number;
  /** Package contents specific to this session option */
  bundledServices?: BundledServiceEntry[];
  bundledInventory?: BundledInventoryEntry[];
}

export type DiscountSchemeType =
  | 'percent'
  | 'fixed_usd'
  | 'promo_price'
  | 'bonus_sessions';

export interface BonusRewardItem {
  id: string;
  kind: 'service' | 'inventory';
  itemId: string;
  itemName: string;
  qty: number;
}

export interface BonusTierRule {
  id: string;
  buySessions: number;
  rewards: BonusRewardItem[];
}

export interface ServiceDiscount {
  active: boolean;
  scheme: DiscountSchemeType;
  title?: string;
  /** Value for percent (0-100), fixed_usd ($ off), or promo_price (target $) */
  value: number;
  /** For bonus_sessions: minimum sessions bought to trigger free bonus sessions */
  buySessions?: number;
  /** For bonus_sessions: number of free bonus sessions added */
  bonusSessions?: number;
  /** Optional free service/package ID if bonus is a different service */
  bonusServiceId?: string;
  bonusServiceName?: string;
  /** Multiple free rewards (services or inventory items) when buying >= buySessions */
  bonusRewards?: BonusRewardItem[];
  /** Multi-tier Buy X Free Y rules (e.g. Buy 1 Free 1, Buy 2 Free 3, Buy 3 Free 5) */
  bonusRules?: BonusTierRule[];
  /** Empty / undefined means applies to all session tiers; otherwise specific session counts */
  applicableSessions?: number[];
  /** Ongoing if false/omitted; date-bounded if true */
  hasDateRange?: boolean;
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface BundledServiceEntry {
  serviceId: string;
  sessions: number;
}

export interface BundledInventoryEntry {
  inventoryId: string;
  qty: number;
  /** Optional custom deduction per session-tier, e.g. { 3: 3, 5: 5 } */
  qtyBySessions?: Record<number, number>;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  priceUsd: number;
  sessionTiers?: ServiceSessionTier[];
  durationMinutes?: number;
  description?: string;
  linkedInventoryId?: string;
  discount?: ServiceDiscount;
  /** Per-session-tier independent discounts keyed by session count (1, 3, 5, 10...) */
  tierDiscounts?: Record<number, ServiceDiscount>;
  discountTitle?: string;
  discountStart?: string;
  discountEnd?: string;
  discountPercent?: number;
  bundledServices?: BundledServiceEntry[];
  bundledInventory?: BundledInventoryEntry[];
  bundledServiceIds?: string[];
  bundledInventoryIds?: string[];
  active: boolean;
}

export interface PackageDeductionLog {
  id: string;
  date: string; // YYYY-MM-DD (displayed dd/mm/yyyy)
  time: string; // HH:mm
  sessionsDeducted: number;
  remainingAfter: number;
  deductedBy?: string;
  doctorName?: string;
  assistantName?: string;
}

export interface PatientPackage {
  id: string;
  patientId: string;
  invoiceId?: string;
  packageName: string;
  totalSessions: number;
  remainingSessions: number;
  purchasePriceUsd: number;
  purchasedAt: string; // YYYY-MM-DD
  expiresAt?: string; // YYYY-MM-DD
  doctorName?: string;
  assistantName?: string;
  deductionHistory?: PackageDeductionLog[];
}

export interface StockBatch {
  id: string;
  batchNumber: string;
  qtyRemaining: number;
  unitCostUsd?: number;
  expiryDate?: string;
  receivedAt: string; // YYYY-MM-DD HH:mm
}

export interface StockHistoryEntry {
  id: string;
  dateTime: string;
  qtyAdded: number;
  unitCostUsd?: number;
  batchNumber?: string;
  newExpiry?: string;
  notes?: string;
}

export interface StockUsageLog {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  inventoryId: string;
  sku: string;
  itemName: string;
  batchNumber?: string;
  qtyUsed: number;
  remainingAfter: number;
  sourceType: 'direct_pos' | 'service_bundle' | 'manual';
  sourceName: string;
  invoiceNumber?: string;
  patientName?: string;
  staffName?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  brandName?: string;
  category?: string;
  subcategory?: string;
  packageSize?: string;
  unit: string;
  packUnit?: string;
  unitsPerBox?: number;
  stockQty: number;
  reorderLevel: number;
  unitCostUsd: number;
  retailPriceUsd?: number;
  supplier?: string;
  supplierContact?: string;
  expiryDate?: string; // YYYY-MM-DD
  imageDataUrl?: string;
  discount?: ServiceDiscount;
  seasonalDiscountPercent?: number;
  seasonalDiscountStart?: string;
  seasonalDiscountEnd?: string;
  batches?: StockBatch[];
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
  sessions?: number;
  /** Session tier purchased (excluding bonus sessions) */
  purchasedSessions?: number;
  unitPriceUsd: number;
  itemDiscountUsd?: number;
  commissionUsd?: number;
  note?: string;
  bonusRewards?: BonusRewardItem[];
  promoTitle?: string;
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
  requestedPartialUsd?: number;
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
  logoHeightPx?: number;
  invoiceTemplateDataUrl?: string;
  invoiceTemplateName?: string;
  invoiceDesign?: {
    headerTitle?: string;
    headerSubtitle?: string;
    accentColor?: string;
    metaBoxBgColor?: string;
    footerNote?: string;
    footerSubNote?: string;
    showClinicPhone?: boolean;
    showClinicAddress?: boolean;
    theme?: 'classic' | 'modern' | 'minimal' | 'elegant';
    fontFamily?: 'sans' | 'serif' | 'mono';
    icon?: 'none' | 'sparkles' | 'heart' | 'shield' | 'star' | 'stethoscope';
    invoiceLogoDataUrl?: string;
    invoiceLogoHeightPx?: number;
    templateStyle?: 'refine-classic' | 'luxe-editorial' | 'modern-medspa' | 'minimal-clinical' | 'botanical-atelier';
    metaFields?: {
      showTime?: boolean;
      showPatient?: boolean;
      showPatientId?: boolean;
      showDoctor?: boolean;
      showStatus?: boolean;
      showPayment?: boolean;
      invoiceNoLabel?: string;
      dateLabel?: string;
      timeLabel?: string;
      patientLabel?: string;
      patientIdLabel?: string;
      doctorLabel?: string;
      statusLabel?: string;
      paymentLabel?: string;
    };
  };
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
