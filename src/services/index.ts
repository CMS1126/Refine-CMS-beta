import { mockAppointmentService } from './mock/appointmentService';
import { mockDashboardService } from './mock/dashboardService';
import { mockInventoryService } from './mock/inventoryService';
import { mockPackageService } from './mock/packageService';
import { mockPatientService } from './mock/patientService';
import { mockPosService } from './mock/posService';
import { mockReportService } from './mock/reportService';
import {
  mockCatalogService,
  mockSettingsService,
  mockStaffService,
} from './mock/staffAndCatalogService';

/**
 * Service registry.
 * To connect Supabase later, replace these mock implementations with
 * Supabase-backed implementations matching the interfaces in ./types.ts.
 */
export const services = {
  dashboard: mockDashboardService,
  appointments: mockAppointmentService,
  patients: mockPatientService,
  pos: mockPosService,
  packages: mockPackageService,
  inventory: mockInventoryService,
  reports: mockReportService,
  staff: mockStaffService,
  catalog: mockCatalogService,
  settings: mockSettingsService,
};
