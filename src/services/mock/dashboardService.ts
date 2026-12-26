import type {
  Appointment,
  DashboardSummary,
  FollowUpItem,
  InventoryItem,
} from '../../types/clinic';
import { getTodayBangkokIso } from '../../utils/format';
import type { IDashboardService } from '../types';
import {
  mockAppointments,
  mockFollowUps,
  mockInventory,
  mockTransactions,
} from './seed';

export const mockDashboardService: IDashboardService = {
  async getSummary(): Promise<DashboardSummary> {
    const today = getTodayBangkokIso();
    const todaysAppointments = mockAppointments.filter((a) => a.date === today);
    const activePatients = todaysAppointments.filter(
      (a) => a.status === 'checked_in' || a.status === 'in_treatment'
    );
    const todaysTx = mockTransactions.filter((t) =>
      t.createdAt.startsWith(today)
    );
    const revenueTodayThb = todaysTx.reduce((sum, t) => sum + t.totalThb, 0);
    const lowStock = mockInventory.filter((i) => i.stockQty <= i.reorderLevel);
    const dueFollowUps = mockFollowUps.filter((f) => !f.completed);

    return {
      todayDate: today,
      appointmentsTodayCount: todaysAppointments.length,
      checkedInOrInTreatmentCount: activePatients.length,
      revenueTodayThb,
      transactionsTodayCount: todaysTx.length,
      lowStockCount: lowStock.length,
      followUpsDueCount: dueFollowUps.length,
    };
  },

  async getTodayAppointments(): Promise<Appointment[]> {
    const today = getTodayBangkokIso();
    return mockAppointments
      .filter((a) => a.date === today)
      .sort((a, b) => a.time.localeCompare(b.time));
  },

  async getLowStockItems(): Promise<InventoryItem[]> {
    return mockInventory
      .filter((item) => item.stockQty <= item.reorderLevel)
      .sort((a, b) => a.stockQty - b.stockQty);
  },

  async getDueFollowUps(): Promise<FollowUpItem[]> {
    return mockFollowUps.filter((f) => !f.completed);
  },

  async markFollowUpCompleted(id: string): Promise<void> {
    const target = mockFollowUps.find((f) => f.id === id);
    if (target) {
      target.completed = true;
    }
  },
};
