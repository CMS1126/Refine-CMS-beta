import type {
  BundledInventoryEntry,
  PackageDeductionLog,
  PosTransaction,
} from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import type { CreateCheckoutInput, IPosService } from '../types';
import { deductFromBatches } from './inventoryService';
import {
  mockCatalog,
  mockInventory,
  mockPatientPackages,
  mockStockUsageLogs,
  mockTransactions,
} from './seed';
import { saveMockList, STORAGE_KEYS } from './storage';

function recordInventoryDeduction(
  inventoryId: string,
  qty: number,
  meta: {
    sourceType: 'direct_pos' | 'service_bundle';
    sourceName: string;
    invoiceNumber: string;
    patientName: string;
    date: string;
    time: string;
    staffName?: string;
  }
) {
  const inv = mockInventory.find((i) => i.id === inventoryId);
  if (!inv || qty <= 0) return;
  const batchUsed = deductFromBatches(inv, qty);
  mockStockUsageLogs.unshift({
    id: `use-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    date: meta.date,
    time: meta.time,
    inventoryId: inv.id,
    sku: inv.sku,
    itemName: inv.name,
    batchNumber: batchUsed,
    qtyUsed: qty,
    remainingAfter: inv.stockQty,
    sourceType: meta.sourceType,
    sourceName: meta.sourceName,
    invoiceNumber: meta.invoiceNumber,
    patientName: meta.patientName,
    staffName: meta.staffName,
  });
}

function bundleQtyForSessions(b: BundledInventoryEntry, sessions?: number): number {
  const sess = Math.max(1, Math.round(sessions || 1));
  const custom = b.qtyBySessions?.[sess];
  if (custom !== undefined && Number.isFinite(custom) && custom >= 0) return custom;
  return b.qty * sess;
}

export function deductInventoryForTransaction(
  tx: PosTransaction,
  staffName?: string
): boolean {
  const txDate = tx.createdAt ? tx.createdAt.slice(0, 10) : getTodayIso();
  const txTime =
    tx.invoiceTime ??
    `${String(new Date().getHours()).padStart(2, '0')}:${String(
      new Date().getMinutes()
    ).padStart(2, '0')}`;
  let invChanged = false;

  const hasDeduction = (inventoryId: string) =>
    mockStockUsageLogs.some(
      (l) => l.invoiceNumber === tx.receiptNumber && l.inventoryId === inventoryId
    );

  for (const item of tx.items) {
    // 1. Direct POS inventory sale
    if (item.category === 'product') {
      const directInv = mockInventory.find((i) => i.id === item.serviceId);
      if (directInv && !hasDeduction(directInv.id)) {
        recordInventoryDeduction(directInv.id, item.quantity, {
          sourceType: 'direct_pos',
          sourceName: 'POS Sale',
          invoiceNumber: tx.receiptNumber,
          patientName: tx.patientName,
          date: txDate,
          time: txTime,
          staffName: staffName ?? tx.receivedBy,
        });
        invChanged = true;
      }
    }

    // 2. Service bundle inventory deduction
    const srv = mockCatalog.find((s) => s.id === item.serviceId);
    if (srv) {
      const targetSess = Math.max(1, Math.round(item.purchasedSessions ?? item.sessions ?? 1));
      const matchedTier = srv.sessionTiers?.find((t) => t.sessions === targetSess);
      const tierHasCustom =
        matchedTier &&
        ((matchedTier.bundledInventory?.length ?? 0) > 0 ||
          (matchedTier.bundledServices?.length ?? 0) > 0);

      const invBundles: BundledInventoryEntry[] = tierHasCustom
        ? matchedTier.bundledInventory ?? []
        : srv.bundledInventory && srv.bundledInventory.length > 0
          ? srv.bundledInventory
          : (srv.bundledInventoryIds ?? []).map((id) => ({ inventoryId: id, qty: 1 }));
      for (const b of invBundles) {
        if (!hasDeduction(b.inventoryId)) {
          const qtyToDeduct = tierHasCustom
            ? b.qty * item.quantity
            : bundleQtyForSessions(b, item.purchasedSessions ?? item.sessions) * item.quantity;
          recordInventoryDeduction(
            b.inventoryId,
            qtyToDeduct,
            {
            sourceType: 'service_bundle',
            sourceName: srv.name,
            invoiceNumber: tx.receiptNumber,
            patientName: tx.patientName,
            date: txDate,
            time: txTime,
            staffName: staffName ?? tx.receivedBy,
          });
          invChanged = true;
        }
      }

      const srvBundles = tierHasCustom
        ? matchedTier.bundledServices ?? []
        : srv.bundledServices && srv.bundledServices.length > 0
          ? srv.bundledServices
          : (srv.bundledServiceIds ?? []).map((id) => ({ serviceId: id, sessions: 1 }));
      for (const sb of srvBundles) {
        const subSrv = mockCatalog.find((c) => c.id === sb.serviceId);
        if (!subSrv) continue;
        const subMatchedTier = subSrv.sessionTiers?.find((t) => t.sessions === sb.sessions);
        const subTierHasCustom =
          subMatchedTier && (subMatchedTier.bundledInventory?.length ?? 0) > 0;
        const subInvBundles: BundledInventoryEntry[] = subTierHasCustom
          ? subMatchedTier.bundledInventory ?? []
          : subSrv.bundledInventory && subSrv.bundledInventory.length > 0
            ? subSrv.bundledInventory
            : (subSrv.bundledInventoryIds ?? []).map((id) => ({ inventoryId: id, qty: 1 }));
        for (const sib of subInvBundles) {
          if (!hasDeduction(sib.inventoryId)) {
            const subQtyToDeduct = subTierHasCustom
              ? sib.qty * item.quantity
              : bundleQtyForSessions(sib, sb.sessions) * item.quantity;
            recordInventoryDeduction(
              sib.inventoryId,
              subQtyToDeduct,
              {
              sourceType: 'service_bundle',
              sourceName: `${srv.name} → ${subSrv.name}`,
              invoiceNumber: tx.receiptNumber,
              patientName: tx.patientName,
              date: txDate,
              time: txTime,
              staffName: staffName ?? tx.receivedBy,
            });
            invChanged = true;
          }
        }
      }
    }
  }

  if (invChanged) {
    saveMockList(STORAGE_KEYS.inventory, mockInventory);
    saveMockList(STORAGE_KEYS.stockUsage, mockStockUsageLogs);
  }
  return invChanged;
}

export const mockPosService: IPosService = {
  async listAll(): Promise<PosTransaction[]> {
    return [...mockTransactions]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((t) => ({ ...t }));
  },

  async listTodayTransactions(): Promise<PosTransaction[]> {
    const today = getTodayIso();
    return mockTransactions
      .filter((t) => t.createdAt.startsWith(today))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((t) => ({ ...t }));
  },

  async createCheckout(input: CreateCheckoutInput): Promise<PosTransaction> {
    const datePart = (input.invoiceDate ?? getTodayIso()).replace(/-/g, '');
    const prefix = `INV-${datePart}-`;
    let maxSeq = 0;
    for (const existing of mockTransactions) {
      if (existing.receiptNumber.startsWith(prefix)) {
        const num = Number(existing.receiptNumber.slice(prefix.length));
        if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
      }
    }
    const seq = String(maxSeq + 1).padStart(3, '0');
    const paidUsd = input.payments.reduce((s, p) => s + p.amountUsd, 0);
    const balanceDueUsd = Math.max(0, Number((input.totalUsd - paidUsd).toFixed(2)));
    const createdIso = input.invoiceDate
      ? `${input.invoiceDate}T${input.invoiceTime ?? '12:00'}:00+07:00`
      : new Date().toISOString();

    const tx: PosTransaction = {
      id: `tx-${Date.now()}`,
      receiptNumber: `INV-${datePart}-${seq}`,
      patientId: input.patientId,
      patientName: input.patientName,
      currency: input.currency,
      items: input.items,
      subtotalUsd: input.subtotalUsd,
      discountUsd: input.discountUsd,
      taxUsd: input.taxUsd,
      totalUsd: input.totalUsd,
      paidUsd,
      balanceDueUsd,
      requestedPartialUsd: input.requestedPartialUsd,
      payments: input.payments,
      commissionStaffId: input.commissionStaffId,
      commissionUsd: input.commissionUsd,
      receivedBy: input.receivedBy,
      invoiceTime: input.invoiceTime,
      createdAt: createdIso,
    };
    mockTransactions.unshift(tx);
    saveMockList(STORAGE_KEYS.transactions, mockTransactions);

    const txDate = input.invoiceDate ?? getTodayIso();
    let pkgChanged = false;

    deductInventoryForTransaction(tx, input.receivedBy);

    for (const item of input.items) {
      // Bundled session tracking
      const srv = mockCatalog.find((s) => s.id === item.serviceId);
      if (srv) {
        const targetSess = Math.max(1, Math.round(item.purchasedSessions ?? item.sessions ?? 1));
        const matchedTier = srv.sessionTiers?.find((t) => t.sessions === targetSess);
        const tierHasCustom =
          matchedTier &&
          ((matchedTier.bundledServices?.length ?? 0) > 0 ||
            (matchedTier.bundledInventory?.length ?? 0) > 0);
        const srvBundles = tierHasCustom
          ? matchedTier.bundledServices ?? []
          : srv.bundledServices && srv.bundledServices.length > 0
            ? srv.bundledServices
            : (srv.bundledServiceIds ?? []).map((id) => ({ serviceId: id, sessions: 1 }));

        if (input.patientId && srvBundles.length > 0) {
          for (const sb of srvBundles) {
            const subSrv = mockCatalog.find((c) => c.id === sb.serviceId);
            if (!subSrv) continue;
            const totalSubSess = sb.sessions * item.quantity;
            mockPatientPackages.unshift({
              id: `pkg-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              patientId: input.patientId,
              invoiceId: tx.id,
              packageName: `${srv.name} → ${subSrv.name}`,
              totalSessions: totalSubSess,
              remainingSessions: totalSubSess,
              purchasePriceUsd: 0,
              purchasedAt: txDate,
            });
            pkgChanged = true;
          }
        } else if (input.patientId && item.sessions && item.sessions > 1) {
          const totalSess = item.sessions;
          mockPatientPackages.unshift({
            id: `pkg-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            patientId: input.patientId,
            invoiceId: tx.id,
            packageName: item.name,
            totalSessions: totalSess,
            remainingSessions: totalSess,
            purchasePriceUsd: Math.max(
              0,
              item.unitPriceUsd * item.quantity - (item.itemDiscountUsd ?? 0)
            ),
            purchasedAt: txDate,
          });
          pkgChanged = true;
        }
      } else if (input.patientId && item.sessions && item.sessions > 1) {
        const totalSess = item.sessions;
        mockPatientPackages.unshift({
          id: `pkg-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          patientId: input.patientId,
          invoiceId: tx.id,
          packageName: item.name,
          totalSessions: totalSess,
          remainingSessions: totalSess,
          purchasePriceUsd: Math.max(
            0,
            item.unitPriceUsd * item.quantity - (item.itemDiscountUsd ?? 0)
          ),
          purchasedAt: txDate,
        });
        pkgChanged = true;
      }
    }

    if (pkgChanged) {
      saveMockList(STORAGE_KEYS.packages, mockPatientPackages);
    }

    return { ...tx };
  },

  async updateInvoice(
    invoiceId: string,
    input: CreateCheckoutInput
  ): Promise<PosTransaction> {
    const tx = mockTransactions.find((t) => t.id === invoiceId);
    if (!tx) throw new Error(`Invoice ${invoiceId} not found`);

    tx.currency = input.currency;
    tx.items = input.items;
    tx.subtotalUsd = input.subtotalUsd;
    tx.discountUsd = input.discountUsd;
    tx.taxUsd = input.taxUsd;
    tx.totalUsd = input.totalUsd;
    tx.requestedPartialUsd = input.requestedPartialUsd;
    tx.commissionStaffId = input.commissionStaffId;
    tx.commissionUsd = input.commissionUsd;
    if (input.invoiceTime) tx.invoiceTime = input.invoiceTime;
    if (input.invoiceDate) {
      tx.createdAt = `${input.invoiceDate}T${input.invoiceTime ?? '12:00'}:00+07:00`;
    }
    if (input.payments.length > 0) {
      tx.payments = [...tx.payments, ...input.payments];
      tx.paidUsd = tx.payments.reduce((s, p) => s + p.amountUsd, 0);
      if (input.receivedBy) tx.receivedBy = input.receivedBy;
    }
    tx.balanceDueUsd = Math.max(0, Number((tx.totalUsd - tx.paidUsd).toFixed(2)));
    saveMockList(STORAGE_KEYS.transactions, mockTransactions);

    deductInventoryForTransaction(tx, input.receivedBy);

    if (tx.patientId) {
      const usedByName = new Map<string, number>();
      const historyByName = new Map<string, PackageDeductionLog[]>();
      const staffByName = new Map<string, { doctorName?: string; assistantName?: string }>();
      for (let i = mockPatientPackages.length - 1; i >= 0; i -= 1) {
        const pkg = mockPatientPackages[i];
        if (pkg.invoiceId === tx.id) {
          usedByName.set(
            pkg.packageName,
            Math.max(0, pkg.totalSessions - pkg.remainingSessions)
          );
          if (pkg.deductionHistory && pkg.deductionHistory.length > 0) {
            historyByName.set(pkg.packageName, pkg.deductionHistory);
          }
          if (pkg.doctorName || pkg.assistantName) {
            staffByName.set(pkg.packageName, {
              doctorName: pkg.doctorName,
              assistantName: pkg.assistantName,
            });
          }
          mockPatientPackages.splice(i, 1);
        }
      }

      for (const item of input.items) {
        if (item.sessions && item.sessions > 1) {
          const totalSess = item.sessions;
          const used = usedByName.get(item.name) ?? 0;
          const prevStaff = staffByName.get(item.name);
          mockPatientPackages.unshift({
            id: `pkg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            patientId: tx.patientId,
            invoiceId: tx.id,
            packageName: item.name,
            totalSessions: totalSess,
            remainingSessions: Math.max(0, totalSess - used),
            purchasePriceUsd: Math.max(
              0,
              item.unitPriceUsd * item.quantity - (item.itemDiscountUsd ?? 0)
            ),
            purchasedAt: input.invoiceDate ?? tx.createdAt.slice(0, 10),
            doctorName: prevStaff?.doctorName,
            assistantName: prevStaff?.assistantName,
            deductionHistory: historyByName.get(item.name),
          });
        }
      }
      saveMockList(STORAGE_KEYS.packages, mockPatientPackages);
    }

    return { ...tx };
  },

  async setRequestedPartial(
    invoiceId: string,
    amountUsd?: number
  ): Promise<PosTransaction> {
    const tx = mockTransactions.find((t) => t.id === invoiceId);
    if (!tx) throw new Error(`Invoice ${invoiceId} not found`);
    tx.requestedPartialUsd =
      amountUsd && amountUsd > 0
        ? Math.min(tx.balanceDueUsd, Number(amountUsd.toFixed(2)))
        : undefined;
    saveMockList(STORAGE_KEYS.transactions, mockTransactions);
    return { ...tx };
  },
};
