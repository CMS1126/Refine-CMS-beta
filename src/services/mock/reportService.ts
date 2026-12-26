import { getTodayIso } from '../../utils/format';
import {
  mockAppointments,
  mockPatientPackages,
  mockStaff,
  mockTransactions,
} from './seed';

export interface ReportsSnapshot {
  todayRevenueUsd: number;
  monthlyRevenueUsd: number;
  totalPaidUsd: number;
  totalOutstandingUsd: number;
  totalCommissionUsd: number;
  netProfitUsd: number;
  topTreatments: Array<{ name: string; count: number; revenueUsd: number }>;
  staffPerformance: Array<{
    staffId: string;
    name: string;
    role: string;
    appointmentsCount: number;
    revenueUsd: number;
    commissionUsd: number;
  }>;
  packageLiabilityUsd: number;
  outstandingSessions: number;
}

export const mockReportService = {
  async getSnapshot(): Promise<ReportsSnapshot> {
    const today = getTodayIso();
    const monthPrefix = today.slice(0, 7);

    const todayTx = mockTransactions.filter((t) =>
      t.createdAt.startsWith(today)
    );
    const monthTx = mockTransactions.filter((t) =>
      t.createdAt.startsWith(monthPrefix)
    );

    const todayRevenueUsd = todayTx.reduce((s, t) => s + t.paidUsd, 0);
    const monthlyRevenueUsd = monthTx.reduce((s, t) => s + t.totalUsd, 0);
    const totalPaidUsd = mockTransactions.reduce((s, t) => s + t.paidUsd, 0);
    const totalOutstandingUsd = mockTransactions.reduce(
      (s, t) => s + t.balanceDueUsd,
      0
    );
    const totalCommissionUsd = mockTransactions.reduce(
      (s, t) => s + (t.commissionUsd ?? 0),
      0
    );
    const netProfitUsd = Math.max(0, totalPaidUsd - totalCommissionUsd);

    const treatmentMap: Record<string, { count: number; revenueUsd: number }> =
      {};
    for (const tx of mockTransactions) {
      for (const item of tx.items) {
        if (!treatmentMap[item.name]) {
          treatmentMap[item.name] = { count: 0, revenueUsd: 0 };
        }
        treatmentMap[item.name].count += item.quantity;
        treatmentMap[item.name].revenueUsd += item.unitPriceUsd * item.quantity;
      }
    }
    const topTreatments = Object.entries(treatmentMap)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.revenueUsd - a.revenueUsd);

    const staffPerformance = mockStaff
      .filter((s) => s.role === 'doctor' || s.role === 'therapist')
      .map((s) => {
        const appts = mockAppointments.filter((a) => a.providerId === s.id);
        const txs = mockTransactions.filter((t) => t.commissionStaffId === s.id);
        const rev = txs.reduce((sum, t) => sum + t.totalUsd, 0);
        const comm = txs.reduce((sum, t) => sum + (t.commissionUsd ?? 0), 0);
        return {
          staffId: s.id,
          name: s.name,
          role: s.role,
          appointmentsCount: appts.length,
          revenueUsd: rev,
          commissionUsd: comm,
        };
      });

    const packageLiabilityUsd = mockPatientPackages.reduce((sum, pk) => {
      const perSession =
        pk.totalSessions > 0 ? pk.purchasePriceUsd / pk.totalSessions : 0;
      return sum + perSession * pk.remainingSessions;
    }, 0);

    const outstandingSessions = mockPatientPackages.reduce(
      (sum, pk) => sum + pk.remainingSessions,
      0
    );

    return {
      todayRevenueUsd,
      monthlyRevenueUsd,
      totalPaidUsd,
      totalOutstandingUsd,
      totalCommissionUsd,
      netProfitUsd,
      topTreatments,
      staffPerformance,
      packageLiabilityUsd: Number(packageLiabilityUsd.toFixed(2)),
      outstandingSessions,
    };
  },
};
