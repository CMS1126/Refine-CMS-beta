import type { ClinicSettings, ServiceItem, StaffMember, StaffRole } from '../../types/clinic';
import type { ICatalogService, IStaffService } from '../types';
import { mockCatalog, mockSettings, mockStaff } from './seed';

export const mockStaffService: IStaffService & {
  create(input: {
    name: string;
    specialty?: string;
    phone: string;
    email?: string;
    role: StaffRole;
    commissionRate: number;
  }): Promise<StaffMember>;
  updatePermissions(staffId: string, permissions: Record<string, boolean>): Promise<StaffMember>;
} = {
  async listActive(): Promise<StaffMember[]> {
    return mockStaff.filter((s) => s.active).map((s) => ({ ...s }));
  },

  async create(input) {
    const member: StaffMember = {
      id: `stf-${Date.now()}`,
      name: input.name,
      specialty: input.specialty,
      phone: input.phone,
      email: input.email,
      role: input.role,
      hasLoginAccount: true,
      commissionRate: input.commissionRate,
      active: true,
    };
    mockStaff.push(member);
    return { ...member };
  },

  async updatePermissions(staffId, permissions) {
    const target = mockStaff.find((s) => s.id === staffId);
    if (!target) throw new Error(`Staff ${staffId} not found`);
    target.permissions = { ...permissions };
    return { ...target };
  },
};

export const mockCatalogService: ICatalogService = {
  async listActive(): Promise<ServiceItem[]> {
    return mockCatalog.filter((c) => c.active).map((c) => ({ ...c }));
  },
};

export const mockSettingsService = {
  async get(): Promise<ClinicSettings> {
    return {
      ...mockSettings,
      uiVisibility: { ...mockSettings.uiVisibility },
    };
  },
  async save(next: ClinicSettings): Promise<ClinicSettings> {
    Object.assign(mockSettings, {
      ...next,
      uiVisibility: { ...next.uiVisibility },
    });
    return this.get();
  },
};
