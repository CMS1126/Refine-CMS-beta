import { mockAppointmentService } from './mock/appointmentService';
import { mockDashboardService } from './mock/dashboardService';
import {
  mockCatalogService,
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
  staff: mockStaffService,
  catalog: mockCatalogService,
};
