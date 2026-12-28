import type {
  Appointment,
  ClinicSettings,
  ClinicalRecord,
  DepositRecord,
  FollowUpItem,
  InventoryItem,
  Patient,
  PatientDocument,
  PatientNote,
  PatientPackage,
  PosTransaction,
  Prescription,
  ServiceItem,
  StaffMember,
  StockUsageLog,
  TreatmentRecord,
} from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import { FULL_MOCK_CATALOG, FULL_MOCK_INVENTORY } from './catalogData';
import { loadMockList, STORAGE_KEYS } from './storage';

const TODAY = getTodayIso();

export const mockSettings: ClinicSettings = {
  clinicName: 'Refine Aesthetics',
  phone: '099 777 619 / 096 777 6190',
  address: 'House 2P-029, Preah Sisowath Quay, Sangkat Srah Chak, Khan Daun Penh, Phnom Penh',
  defaultCommissionRate: 10,
  invoicePrefix: 'INV-',
  invoiceSequenceStart: 1001,
  businessHours: 'Daily 10:00 – 20:00',
  holidays: 'Khmer New Year (Apr 14-16), Pchum Ben',
  uiVisibility: {
    appointments: true,
    chargeBill: true,
    documents: true,
    patientRecord: true,
    prescription: true,
    receivePayment: true,
    treatmentList: true,
    invoiceHistory: true,
    deposits: true,
    notes: true,
  },
};

export const mockStaff: StaffMember[] = loadMockList<StaffMember>(STORAGE_KEYS.staff, [
  {
    id: 'stf-1',
    name: 'Dr. Nattapong S.',
    role: 'doctor',
    specialty: 'Plastic Surgeon & Injectables',
    phone: '098 767 476',
    email: 'nattapong@refineaesthetics.com',
    hasLoginAccount: true,
    commissionRate: 0.15,
    active: true,
  },
  {
    id: 'stf-2',
    name: 'Dr. Pimchanok K.',
    role: 'doctor',
    specialty: 'Dermatologist & Lifting',
    phone: '089 441 220',
    email: 'pimchanok@refineaesthetics.com',
    hasLoginAccount: true,
    commissionRate: 0.15,
    active: true,
  },
  {
    id: 'stf-3',
    name: 'Khun Ploy W.',
    role: 'nurse',
    specialty: 'Spa & Facial Therapist',
    phone: '092 553 118',
    email: 'ploy@refineaesthetics.com',
    hasLoginAccount: true,
    commissionRate: 0.08,
    active: true,
  },
  {
    id: 'stf-4',
    name: 'Khun Mint T.',
    role: 'receptionist',
    specialty: 'Receptionist',
    phone: '081 220 994',
    hasLoginAccount: true,
    commissionRate: 0.02,
    active: true,
  },
  {
    id: 'stf-5',
    name: 'Khun Fern R.',
    role: 'admin',
    specialty: 'Clinic Manager',
    phone: '085 900 311',
    email: 'fern@refineaesthetics.com',
    hasLoginAccount: true,
    commissionRate: 0,
    active: true,
  },
]);

export const mockCatalog: ServiceItem[] = loadMockList<ServiceItem>(
  STORAGE_KEYS.catalog,
  [...FULL_MOCK_CATALOG]
);

export const mockPatients: Patient[] = loadMockList<Patient>(STORAGE_KEYS.patients, []);

export const mockPatientNotes: PatientNote[] = loadMockList<PatientNote>(STORAGE_KEYS.notes, [
  {
    id: 'pn-1',
    patientId: 'pat-1',
    date: TODAY,
    content: 'Completed Pico Laser session 2/5. Mild erythema, applied soothing gel.',
    authorName: 'Dr. Nattapong S.',
    done: true,
  },
  {
    id: 'pn-2',
    patientId: 'pat-1',
    date: TODAY,
    content: 'Schedule 7-day post-laser skin check call.',
    authorName: 'Khun Mint T.',
    done: false,
  },
  {
    id: 'pn-3',
    patientId: 'pat-3',
    date: '2026-12-20',
    content: 'Collect signed consent form prior to Ultraformer III treatment.',
    authorName: 'Khun Mint T.',
    done: false,
  },
]);

export const mockTreatmentHistory: TreatmentRecord[] = loadMockList<TreatmentRecord>(STORAGE_KEYS.treatments, [
  {
    id: 'tr-1',
    patientId: 'pat-1',
    appointmentId: 'apt-1',
    invoiceNumber: 'INV-20261226-001',
    date: TODAY,
    treatmentName: 'Pico Laser Brightening',
    providerName: 'Dr. Nattapong S.',
    quantity: 1,
    unitPriceUsd: 130,
    discountUsd: 0,
    totalUsd: 130,
    notes: 'Full face toning pass, 1064nm.',
  },
  {
    id: 'tr-2',
    patientId: 'pat-2',
    appointmentId: 'apt-2',
    invoiceNumber: 'INV-20261226-002',
    date: TODAY,
    treatmentName: 'Botox Forehead & Glabella (50U)',
    providerName: 'Dr. Nattapong S.',
    quantity: 1,
    unitPriceUsd: 250,
    discountUsd: 15,
    totalUsd: 235,
  },
]);

export const mockClinicalRecords: ClinicalRecord[] = loadMockList<ClinicalRecord>(STORAGE_KEYS.clinicalRecords, [
  {
    id: 'cr-1',
    patientId: 'pat-1',
    date: TODAY,
    doctorName: 'Dr. Nattapong S.',
    diagnosis: 'Post-inflammatory hyperpigmentation (cheeks)',
    treatment: 'Pico Laser Brightening 1064nm + Barrier Repair Serum',
    costUsd: 172,
    notes: 'Advise SPF 50+ daily and avoid direct sun for 7 days.',
  },
]);

export const mockPrescriptions: Prescription[] = loadMockList<Prescription>(STORAGE_KEYS.prescriptions, [
  {
    id: 'rx-1',
    patientId: 'pat-1',
    date: TODAY,
    doctorName: 'Dr. Nattapong S.',
    items: [
      {
        medicineName: 'Gentle Barrier Repair Serum',
        morning: 1,
        afternoon: 0,
        night: 1,
        days: 14,
        totalQty: 28,
      },
      {
        medicineName: 'Tranexamic Acid 250mg',
        morning: 1,
        afternoon: 0,
        night: 1,
        days: 10,
        totalQty: 20,
      },
    ],
    instructions: 'Apply serum after cleansing; take oral medication after meals.',
  },
]);

export const mockDeposits: DepositRecord[] = loadMockList<DepositRecord>(STORAGE_KEYS.deposits, [
  {
    id: 'dep-1',
    patientId: 'pat-1',
    date: '2026-11-15',
    amountUsd: 150,
    method: 'aba',
    note: 'Prepaid credit for laser follow-ups',
  },
]);

export const mockDocuments: PatientDocument[] = loadMockList<PatientDocument>(STORAGE_KEYS.documents, [
  {
    id: 'doc-1',
    patientId: 'pat-1',
    fileName: 'Signed_Consent_Form_P0001.pdf',
    fileType: 'application/pdf',
    sizeLabel: '420 KB',
    uploadedAt: '2026-10-12',
  },
]);

export const mockPatientPackages: PatientPackage[] = loadMockList<PatientPackage>(STORAGE_KEYS.packages, [
  {
    id: 'pkg-1',
    patientId: 'pat-1',
    packageName: 'Pico Laser Brightening (5 Sessions)',
    totalSessions: 5,
    remainingSessions: 3,
    purchasePriceUsd: 550,
    purchasedAt: '2026-10-12',
    expiresAt: '2027-10-12',
  },
  {
    id: 'pkg-2',
    patientId: 'pat-3',
    packageName: 'HydraGlow Facial (4 Sessions)',
    totalSessions: 4,
    remainingSessions: 4,
    purchasePriceUsd: 280,
    purchasedAt: '2026-12-01',
    expiresAt: '2027-12-01',
  },
]);

export const mockAppointments: Appointment[] = loadMockList<Appointment>(STORAGE_KEYS.appointments, [
  {
    id: 'apt-1',
    patientId: 'pat-1',
    patientName: 'Kanyawee Srisai',
    patientPhone: '081-452-8810',
    date: TODAY,
    time: '10:30',
    durationMinutes: 45,
    providerId: 'stf-1',
    treatmentId: 'srv-1',
    status: 'completed',
  },
  {
    id: 'apt-2',
    patientId: 'pat-2',
    patientName: 'Thanawat Charoen',
    patientPhone: '089-773-2104',
    date: TODAY,
    time: '11:30',
    durationMinutes: 30,
    providerId: 'stf-1',
    treatmentId: 'srv-2',
    status: 'in_treatment',
  },
  {
    id: 'apt-3',
    patientId: 'pat-3',
    patientName: 'Siriporn Rattanakul',
    patientPhone: '092-310-5591',
    date: TODAY,
    time: '13:00',
    durationMinutes: 60,
    providerId: 'stf-2',
    treatmentId: 'srv-3',
    status: 'checked_in',
    notes: 'Collect consent form before procedure.',
  },
  {
    id: 'apt-4',
    patientId: 'pat-4',
    patientName: 'Chatchai Wongsuwan',
    patientPhone: '086-990-1432',
    date: TODAY,
    time: '15:00',
    durationMinutes: 60,
    providerId: 'stf-3',
    treatmentId: 'srv-4',
    status: 'confirmed',
  },
  {
    id: 'apt-5',
    patientName: 'Nicha Sukhum',
    patientPhone: '095-612-3048',
    date: TODAY,
    time: '17:30',
    durationMinutes: 40,
    providerId: 'stf-2',
    treatmentId: 'srv-5',
    status: 'booked',
  },
]);

export const mockInventory: InventoryItem[] = loadMockList<InventoryItem>(
  STORAGE_KEYS.inventory,
  [...FULL_MOCK_INVENTORY]
);

export const mockStockUsageLogs: StockUsageLog[] = loadMockList<StockUsageLog>(
  STORAGE_KEYS.stockUsage,
  []
);

export const mockTransactions: PosTransaction[] = loadMockList<PosTransaction>(STORAGE_KEYS.transactions, [
  {
    id: 'tx-1',
    receiptNumber: 'INV-20261226-001',
    patientId: 'pat-1',
    patientName: 'Kanyawee Srisai',
    currency: 'USD',
    items: [
      {
        serviceId: 'srv-1',
        name: 'Pico Laser Brightening',
        category: 'treatment',
        quantity: 1,
        unitPriceUsd: 130,
      },
      {
        serviceId: 'srv-6',
        name: 'Gentle Barrier Repair Serum 30ml',
        category: 'product',
        quantity: 1,
        unitPriceUsd: 42,
      },
    ],
    subtotalUsd: 172,
    discountUsd: 0,
    totalUsd: 172,
    paidUsd: 172,
    balanceDueUsd: 0,
    payments: [{ method: 'aba', amountUsd: 172 }],
    commissionStaffId: 'stf-1',
    commissionUsd: 19.5,
    createdAt: `${TODAY}T11:20:00+07:00`,
  },
  {
    id: 'tx-2',
    receiptNumber: 'INV-20261226-002',
    patientId: 'pat-2',
    patientName: 'Thanawat Charoen',
    currency: 'USD',
    items: [
      {
        serviceId: 'srv-2',
        name: 'Botox Forehead & Glabella (50U)',
        category: 'treatment',
        quantity: 1,
        unitPriceUsd: 250,
      },
    ],
    subtotalUsd: 250,
    discountUsd: 15,
    totalUsd: 235,
    paidUsd: 235,
    balanceDueUsd: 0,
    payments: [{ method: 'card', amountUsd: 235 }],
    commissionStaffId: 'stf-1',
    commissionUsd: 35.25,
    createdAt: `${TODAY}T12:05:00+07:00`,
  },
  {
    id: 'tx-3',
    receiptNumber: 'INV-20261220-003',
    patientId: 'pat-3',
    patientName: 'Siriporn Rattanakul',
    currency: 'USD',
    items: [
      {
        serviceId: 'srv-3',
        name: 'Ultraformer III Full Face (400 lines)',
        category: 'treatment',
        quantity: 1,
        unitPriceUsd: 420,
      },
    ],
    subtotalUsd: 420,
    discountUsd: 0,
    totalUsd: 420,
    paidUsd: 200,
    balanceDueUsd: 220,
    payments: [{ method: 'cash', amountUsd: 200 }],
    commissionStaffId: 'stf-2',
    commissionUsd: 63,
    createdAt: '2026-12-20T14:30:00+07:00',
  },
]);

export const mockFollowUps: FollowUpItem[] = [
  {
    id: 'fu-1',
    patientId: 'pat-1',
    patientName: 'Kanyawee Srisai',
    patientPhone: '081-452-8810',
    dueDate: TODAY,
    reason: '7-day post-Pico Laser skin check',
    completed: false,
  },
  {
    id: 'fu-2',
    patientId: 'pat-4',
    patientName: 'Chatchai Wongsuwan',
    patientPhone: '086-990-1432',
    dueDate: TODAY,
    reason: '2-week Botox touch-up assessment',
    completed: false,
  },
  {
    id: 'fu-3',
    patientId: 'pat-2',
    patientName: 'Thanawat Charoen',
    patientPhone: '089-773-2104',
    dueDate: TODAY,
    reason: 'Confirm next HIFU session booking',
    completed: false,
  },
];
