import type {
  ClinicalRecord,
  DepositRecord,
  MedicalHistoryRecord,
  Patient,
  PatientDocument,
  PatientNote,
  PatientPackage,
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
import { deductInventoryForTransaction } from './posService';
import {
  mockAppointments,
  mockClinicalRecords,
  mockDeposits,
  mockDocuments,
  mockInventory,
  mockPatientNotes,
  mockPatientPackages,
  mockPatients,
  mockPrescriptions,
  mockStockUsageLogs,
  mockTransactions,
  mockTreatmentHistory,
} from './seed';
import { saveMockList, STORAGE_KEYS } from './storage';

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
    input: Omit<Patient, 'id' | 'code' | 'createdAt'> & { createdAt?: string }
  ): Promise<Patient> {
    const maxCodeNum = mockPatients.reduce((max, p) => {
      const n = Number(p.code.replace(/\D/g, '')) || 0;
      return n > max ? n : max;
    }, 0);
    const created: Patient = {
      ...input,
      id: nextId('pat'),
      code: `P${String(maxCodeNum + 1).padStart(4, '0')}`,
      createdAt: input.createdAt || getTodayIso(),
    };
    mockPatients.unshift(created);
    saveMockList(STORAGE_KEYS.patients, mockPatients);
    return { ...created };
  },

  async update(patientId: string, patch: Partial<Patient>): Promise<Patient> {
    const target = mockPatients.find((p) => p.id === patientId);
    if (!target) throw new Error(`Patient ${patientId} not found`);
    Object.assign(target, patch);
    saveMockList(STORAGE_KEYS.patients, mockPatients);

    if (patch.name) {
      let txUpdated = false;
      for (const tx of mockTransactions) {
        if (tx.patientId === patientId && tx.patientName !== target.name) {
          tx.patientName = target.name;
          txUpdated = true;
        }
      }
      if (txUpdated) saveMockList(STORAGE_KEYS.transactions, mockTransactions);

      let aptUpdated = false;
      for (const apt of mockAppointments) {
        if (apt.patientId === patientId && apt.patientName !== target.name) {
          apt.patientName = target.name;
          aptUpdated = true;
        }
      }
      if (aptUpdated) saveMockList(STORAGE_KEYS.appointments, mockAppointments);
    }

    return { ...target };
  },

  async togglePin(patientId: string): Promise<Patient> {
    const target = mockPatients.find((p) => p.id === patientId);
    if (!target) throw new Error(`Patient ${patientId} not found`);
    target.pinned = !target.pinned;
    saveMockList(STORAGE_KEYS.patients, mockPatients);
    return { ...target };
  },

  async remove(patientId: string): Promise<void> {
    const idx = mockPatients.findIndex((p) => p.id === patientId);
    if (idx !== -1) {
      mockPatients.splice(idx, 1);
      saveMockList(STORAGE_KEYS.patients, mockPatients);
    }
    // Cancel any unpaid pending invoices for this patient (refills deducted stock)
    const unpaidIds = mockTransactions
      .filter((t) => t.patientId === patientId && t.paidUsd <= 0)
      .map((t) => t.id);
    for (const invId of unpaidIds) {
      await this.deleteInvoice(invId);
    }
    // Clean up associated patient records
    const prune = <T extends { patientId?: string }>(arr: T[], key: string) => {
      let removed = false;
      for (let i = arr.length - 1; i >= 0; i -= 1) {
        if (arr[i].patientId === patientId) {
          arr.splice(i, 1);
          removed = true;
        }
      }
      if (removed) saveMockList(key, arr);
    };
    prune(mockPatientNotes, STORAGE_KEYS.notes);
    prune(mockClinicalRecords, STORAGE_KEYS.clinicalRecords);
    prune(mockPatientPackages, STORAGE_KEYS.packages);
    prune(mockAppointments, STORAGE_KEYS.appointments);
    prune(mockPrescriptions, STORAGE_KEYS.prescriptions);
    prune(mockDocuments, STORAGE_KEYS.documents);
    prune(mockTreatmentHistory, STORAGE_KEYS.treatments);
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
    date?: string,
    medicalHistory?: MedicalHistoryRecord,
    photos?: string[]
  ): Promise<PatientNote> {
    const note: PatientNote = {
      id: nextId('pn'),
      patientId,
      date: date ?? getTodayIso(),
      title,
      content,
      authorName,
      done: false,
      medicalHistory,
      photos: photos && photos.length > 0 ? photos : undefined,
    };
    mockPatientNotes.unshift(note);
    saveMockList(STORAGE_KEYS.notes, mockPatientNotes);
    return { ...note };
  },

  async updateNote(
    noteId: string,
    patch: { title?: string; content: string; date?: string; medicalHistory?: MedicalHistoryRecord; photos?: string[] }
  ): Promise<PatientNote> {
    const target = mockPatientNotes.find((n) => n.id === noteId);
    if (!target) throw new Error(`Note ${noteId} not found`);
    target.content = patch.content;
    if (patch.title !== undefined) target.title = patch.title;
    if (patch.date) target.date = patch.date;
    if (patch.medicalHistory !== undefined) target.medicalHistory = patch.medicalHistory;
    if (patch.photos !== undefined) target.photos = patch.photos.length > 0 ? patch.photos : undefined;
    saveMockList(STORAGE_KEYS.notes, mockPatientNotes);
    return { ...target };
  },

  async toggleNoteDone(noteId: string): Promise<void> {
    const target = mockPatientNotes.find((n) => n.id === noteId);
    if (target) {
      target.done = !target.done;
      saveMockList(STORAGE_KEYS.notes, mockPatientNotes);
    }
  },

  async deleteNote(noteId: string): Promise<void> {
    const idx = mockPatientNotes.findIndex((n) => n.id === noteId);
    if (idx !== -1) {
      mockPatientNotes.splice(idx, 1);
      saveMockList(STORAGE_KEYS.notes, mockPatientNotes);
    }
  },

  async addTreatment(
    input: Omit<TreatmentRecord, 'id'>
  ): Promise<TreatmentRecord> {
    const rec: TreatmentRecord = { ...input, id: nextId('tr') };
    mockTreatmentHistory.unshift(rec);
    saveMockList(STORAGE_KEYS.treatments, mockTreatmentHistory);
    return { ...rec };
  },

  async deleteTreatment(treatmentId: string): Promise<void> {
    const idx = mockTreatmentHistory.findIndex((t) => t.id === treatmentId);
    if (idx !== -1) {
      mockTreatmentHistory.splice(idx, 1);
      saveMockList(STORAGE_KEYS.treatments, mockTreatmentHistory);
    }
  },

  async deleteInvoice(invoiceId: string): Promise<void> {
    const idx = mockTransactions.findIndex((t) => t.id === invoiceId);
    const deletedTx = idx !== -1 ? mockTransactions[idx] : undefined;
    if (idx !== -1) {
      mockTransactions.splice(idx, 1);
      saveMockList(STORAGE_KEYS.transactions, mockTransactions);
    }
    let removedPkg = false;
    const txDate = deletedTx?.createdAt.slice(0, 10);
    for (let i = mockPatientPackages.length - 1; i >= 0; i -= 1) {
      const pkg = mockPatientPackages[i];
      const matchesById = pkg.invoiceId === invoiceId;
      const matchesLegacy =
        !pkg.invoiceId &&
        deletedTx?.patientId &&
        pkg.patientId === deletedTx.patientId &&
        pkg.purchasedAt === txDate &&
        deletedTx.items.some(
          (it) =>
            it.sessions &&
            it.sessions === pkg.totalSessions &&
            pkg.packageName.startsWith(it.name)
        );
      if (matchesById || matchesLegacy) {
        mockPatientPackages.splice(i, 1);
        removedPkg = true;
      }
    }
    if (removedPkg) {
      saveMockList(STORAGE_KEYS.packages, mockPatientPackages);
    }

    if (deletedTx?.receiptNumber) {
      let invRefilled = false;
      let logsRemoved = false;
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      for (let i = mockStockUsageLogs.length - 1; i >= 0; i -= 1) {
        const log = mockStockUsageLogs[i];
        if (log.invoiceNumber !== deletedTx.receiptNumber) continue;
        const inv = mockInventory.find((item) => item.id === log.inventoryId);
        if (inv && log.qtyUsed > 0) {
          inv.stockQty += log.qtyUsed;
          if (log.batchNumber) {
            const firstBatchName = log.batchNumber.split(',')[0].replace(/\s*\(\d+\)$/, '').trim();
            const existingBatch = inv.batches?.find((b) => b.batchNumber === firstBatchName);
            if (existingBatch) {
              existingBatch.qtyRemaining += log.qtyUsed;
            } else {
              inv.batches = [
                {
                  id: `bat-refill-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                  batchNumber: firstBatchName,
                  qtyRemaining: log.qtyUsed,
                  unitCostUsd: inv.unitCostUsd,
                  expiryDate: inv.expiryDate,
                  receivedAt: nowStr,
                },
                ...(inv.batches ?? []),
              ];
            }
          }
          inv.stockHistory = [
            {
              id: `sh-refill-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              dateTime: nowStr,
              qtyAdded: log.qtyUsed,
              batchNumber: log.batchNumber,
              notes: `Refilled from cancelled invoice ${deletedTx.receiptNumber}`,
            },
            ...(inv.stockHistory ?? []),
          ];
          invRefilled = true;
        }
        mockStockUsageLogs.splice(i, 1);
        logsRemoved = true;
      }
      if (invRefilled) {
        saveMockList(STORAGE_KEYS.inventory, mockInventory);
      }
      if (logsRemoved) {
        saveMockList(STORAGE_KEYS.stockUsage, mockStockUsageLogs);
      }
    }
  },

  async addClinicalRecord(
    input: Omit<ClinicalRecord, 'id'>
  ): Promise<ClinicalRecord> {
    const rec: ClinicalRecord = { ...input, id: nextId('cr') };
    mockClinicalRecords.unshift(rec);
    saveMockList(STORAGE_KEYS.clinicalRecords, mockClinicalRecords);
    return { ...rec };
  },

  async deleteClinicalRecord(recordId: string): Promise<void> {
    const idx = mockClinicalRecords.findIndex((r) => r.id === recordId);
    if (idx !== -1) {
      mockClinicalRecords.splice(idx, 1);
      saveMockList(STORAGE_KEYS.clinicalRecords, mockClinicalRecords);
    }
  },

  async addPrescription(
    input: Omit<Prescription, 'id'>
  ): Promise<Prescription> {
    const rx: Prescription = { ...input, id: nextId('rx') };
    mockPrescriptions.unshift(rx);
    saveMockList(STORAGE_KEYS.prescriptions, mockPrescriptions);
    return { ...rx };
  },

  async addDeposit(input: Omit<DepositRecord, 'id'>): Promise<DepositRecord> {
    const dep: DepositRecord = { ...input, id: nextId('dep') };
    mockDeposits.unshift(dep);
    saveMockList(STORAGE_KEYS.deposits, mockDeposits);
    return { ...dep };
  },

  async addDocument(
    input: Omit<PatientDocument, 'id'>
  ): Promise<PatientDocument> {
    const doc: PatientDocument = { ...input, id: nextId('doc') };
    mockDocuments.unshift(doc);
    saveMockList(STORAGE_KEYS.documents, mockDocuments);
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
    if (inv.requestedPartialUsd !== undefined) {
      const remPartial = Math.max(0, Number((inv.requestedPartialUsd - applied).toFixed(2)));
      inv.requestedPartialUsd = remPartial > 0 ? remPartial : undefined;
    }
    if (meta?.receivedBy) inv.receivedBy = meta.receivedBy;
    inv.payments.push({
      method,
      amountUsd: applied,
      date: meta?.date ?? getTodayIso(),
      receivedBy: meta?.receivedBy,
    });
    saveMockList(STORAGE_KEYS.transactions, mockTransactions);
    deductInventoryForTransaction(inv, meta?.receivedBy);
    return { ...inv };
  },

  async updatePackageStaff(
    packageId: string,
    patch: { doctorName?: string; assistantName?: string }
  ): Promise<PatientPackage> {
    const pkg = mockPatientPackages.find((p) => p.id === packageId);
    if (!pkg) throw new Error(`Package ${packageId} not found`);
    if ('doctorName' in patch) pkg.doctorName = patch.doctorName || undefined;
    if ('assistantName' in patch) pkg.assistantName = patch.assistantName || undefined;
    saveMockList(STORAGE_KEYS.packages, mockPatientPackages);
    return {
      ...pkg,
      deductionHistory: pkg.deductionHistory ? [...pkg.deductionHistory] : undefined,
    };
  },

  async deductPackageSession(
    packageId: string,
    count = 1,
    meta?: { deductedBy?: string; doctorName?: string; assistantName?: string; date?: string }
  ): Promise<PatientPackage> {
    const pkg = mockPatientPackages.find((p) => p.id === packageId);
    if (!pkg) throw new Error(`Package ${packageId} not found`);
    const actualDeducted = Math.min(pkg.remainingSessions, Math.max(0, count));
    if (actualDeducted > 0) {
      pkg.remainingSessions = Math.max(0, pkg.remainingSessions - actualDeducted);
      const now = new Date();
      const timeHm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const deductDate = meta?.date || getTodayIso();
      const dedId = nextId('ded');
      const doctor = meta?.doctorName ?? pkg.doctorName;
      const assistant = meta?.assistantName ?? pkg.assistantName;

      pkg.deductionHistory = [
        {
          id: dedId,
          date: deductDate,
          time: timeHm,
          sessionsDeducted: actualDeducted,
          remainingAfter: pkg.remainingSessions,
          deductedBy: meta?.deductedBy,
          doctorName: doctor,
          assistantName: assistant,
        },
        ...(pkg.deductionHistory ?? []),
      ];
      saveMockList(STORAGE_KEYS.packages, mockPatientPackages);

      // Sync deduction to patient's Treatment History
      const arrowIdx = pkg.packageName.indexOf(' → ');
      const pkgTitle = arrowIdx !== -1 ? pkg.packageName.slice(0, arrowIdx) : undefined;
      const srvTitle = arrowIdx !== -1 ? pkg.packageName.slice(arrowIdx + 3) : pkg.packageName;
      const noteParts: string[] = [];
      if (pkgTitle) noteParts.push(`Package: ${pkgTitle}`);
      if (assistant) noteParts.push(`Assistant: ${assistant}`);
      mockTreatmentHistory.unshift({
        id: `tr-${dedId}`,
        patientId: pkg.patientId,
        date: deductDate,
        treatmentName: srvTitle,
        providerName: doctor ?? meta?.deductedBy ?? 'Clinic Staff',
        quantity: actualDeducted,
        unitPriceUsd: 0,
        discountUsd: 0,
        totalUsd: 0,
        notes: noteParts.length > 0 ? noteParts.join(' · ') : undefined,
      });
      saveMockList(STORAGE_KEYS.treatments, mockTreatmentHistory);
    }
    return {
      ...pkg,
      deductionHistory: pkg.deductionHistory ? [...pkg.deductionHistory] : undefined,
    };
  },

  async restorePackageSession(
    packageId: string,
    count = 1
  ): Promise<PatientPackage> {
    const pkg = mockPatientPackages.find((p) => p.id === packageId);
    if (!pkg) throw new Error(`Package ${packageId} not found`);
    const maxCanRestore = Math.max(0, pkg.totalSessions - pkg.remainingSessions);
    const actualRestored = Math.min(maxCanRestore, Math.max(0, count));
    if (actualRestored > 0) {
      pkg.remainingSessions = Math.min(pkg.totalSessions, pkg.remainingSessions + actualRestored);
      if (pkg.deductionHistory && pkg.deductionHistory.length > 0) {
        const latest = pkg.deductionHistory[0];
        if (latest.sessionsDeducted <= actualRestored) {
          pkg.deductionHistory.shift();
          const trIdx = mockTreatmentHistory.findIndex((tr) => tr.id === `tr-${latest.id}`);
          if (trIdx !== -1) {
            mockTreatmentHistory.splice(trIdx, 1);
            saveMockList(STORAGE_KEYS.treatments, mockTreatmentHistory);
          }
        } else {
          latest.sessionsDeducted -= actualRestored;
          latest.remainingAfter = pkg.remainingSessions;
        }
      }
      saveMockList(STORAGE_KEYS.packages, mockPatientPackages);
    }
    return {
      ...pkg,
      deductionHistory: pkg.deductionHistory ? [...pkg.deductionHistory] : undefined,
    };
  },
};
