import type { ClinicSettings, ServiceItem, StaffMember, StaffRole } from '../../types/clinic';
import type { ICatalogService, IStaffService } from '../types';
import { mockCatalog, mockSettings, mockStaff } from './seed';
import { saveMockList, STORAGE_KEYS, uid } from './storage';

export const mockStaffService: IStaffService & {
  create(input: {
    name: string;
    specialty?: string;
    phone: string;
    email?: string;
    password?: string;
    role: StaffRole;
    commissionRate: number;
  }): Promise<StaffMember>;
  update(
    staffId: string,
    patch: {
      name: string;
      specialty?: string;
      phone: string;
      email?: string;
      password?: string;
      role: StaffRole;
      commissionRate: number;
    }
  ): Promise<StaffMember>;
  updatePermissions(staffId: string, permissions: Record<string, boolean>): Promise<StaffMember>;
  remove(staffId: string): Promise<void>;
} = {
  async listActive(): Promise<StaffMember[]> {
    return mockStaff.filter((s) => s.active).map((s) => ({ ...s }));
  },

  async create(input) {
    const member: StaffMember = {
      id: uid('stf'),
      name: input.name,
      specialty: input.specialty,
      phone: input.phone,
      email: input.email,
      password: input.password,
      role: input.role,
      hasLoginAccount: Boolean(input.password),
      commissionRate: input.commissionRate,
      active: true,
    };
    mockStaff.push(member);
    saveMockList(STORAGE_KEYS.staff, mockStaff);
    return { ...member };
  },

  async update(staffId, patch) {
    const target = mockStaff.find((s) => s.id === staffId);
    if (!target) throw new Error(`Staff ${staffId} not found`);
    target.name = patch.name;
    target.specialty = patch.specialty;
    target.phone = patch.phone;
    target.email = patch.email;
    if (patch.password) {
      target.password = patch.password;
      target.hasLoginAccount = true;
    }
    target.role = patch.role;
    target.commissionRate = patch.commissionRate;
    saveMockList(STORAGE_KEYS.staff, mockStaff);
    return { ...target };
  },

  async updatePermissions(staffId, permissions) {
    const target = mockStaff.find((s) => s.id === staffId);
    if (!target) throw new Error(`Staff ${staffId} not found`);
    target.permissions = { ...permissions };
    saveMockList(STORAGE_KEYS.staff, mockStaff);
    return { ...target };
  },

  async remove(staffId) {
    const idx = mockStaff.findIndex((s) => s.id === staffId);
    if (idx !== -1) {
      mockStaff.splice(idx, 1);
      saveMockList(STORAGE_KEYS.staff, mockStaff);
    }
  },
};

export const mockCatalogService: ICatalogService = {
  async listActive(): Promise<ServiceItem[]> {
    return mockCatalog.filter((c) => c.active).map((c) => ({ ...c }));
  },
};

export const mockSettingsService = {
  async get(): Promise<ClinicSettings> {
    try {
      const raw = localStorage.getItem('refine_clinic_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ClinicSettings>;
        Object.assign(mockSettings, parsed, {
          uiVisibility: { ...mockSettings.uiVisibility, ...(parsed.uiVisibility ?? {}) },
        });
      }
    } catch {
      // Ignore storage errors
    }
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
    try {
      localStorage.setItem('refine_clinic_settings_v1', JSON.stringify(mockSettings));
      window.dispatchEvent(new Event('clinic-settings-updated'));
    } catch {
      // Ignore storage errors
    }
    return this.get();
  },
};
