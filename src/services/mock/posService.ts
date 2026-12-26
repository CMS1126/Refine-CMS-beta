import type { PosTransaction } from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import type { CreateCheckoutInput, IPosService } from '../types';
import { mockTransactions } from './seed';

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
    const seq = String(mockTransactions.length + 1).padStart(3, '0');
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
      payments: input.payments,
      commissionStaffId: input.commissionStaffId,
      commissionUsd: input.commissionUsd,
      receivedBy: input.receivedBy,
      invoiceTime: input.invoiceTime,
      createdAt: createdIso,
    };
    mockTransactions.unshift(tx);
    return { ...tx };
  },
};
