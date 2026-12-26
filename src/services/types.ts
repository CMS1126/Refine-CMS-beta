import type {
  Appointment,
  AppointmentStatus,
  DashboardSummary,
  FollowUpItem,
  InventoryItem,
  Patient,
  PosTransaction,
  ServiceItem,
  StaffMember,
} from '../types/clinic';

export interface IDashboardService {
  getSummary(): Promise<DashboardSummary>;
  getTodayAppointments(): Promise<Appointment[]>;
  getLowStockItems(): Promise<InventoryItem[]>;
  getDueFollowUps(): Promise<FollowUpItem[]>;
  markFollowUpCompleted(id: string): Promise<void>;
}

export interface IAppointmentService {
  listByDate(dateIso: string): Promise<Appointment[]>;
  updateStatus(id: string, status: AppointmentStatus): Promise<Appointment>;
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
  listAll(): Promise<Patient[]>;
}

export interface IPosService {
  listTodayTransactions(): Promise<PosTransaction[]>;
}
