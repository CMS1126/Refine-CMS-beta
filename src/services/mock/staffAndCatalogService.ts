import type { ServiceItem, StaffMember } from '../../types/clinic';
import type { ICatalogService, IStaffService } from '../types';
import { mockCatalog, mockStaff } from './seed';

export const mockStaffService: IStaffService = {
  async listActive(): Promise<StaffMember[]> {
    return mockStaff.filter((s) => s.active);
  },
};

export const mockCatalogService: ICatalogService = {
  async listActive(): Promise<ServiceItem[]> {
    return mockCatalog.filter((c) => c.active);
  },
};
