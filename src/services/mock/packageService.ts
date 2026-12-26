import type { PatientPackage } from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import { mockPatientPackages } from './seed';

export const mockPackageService = {
  async listAll(): Promise<PatientPackage[]> {
    return [...mockPatientPackages].map((p) => ({ ...p }));
  },

  async create(
    input: Omit<PatientPackage, 'id' | 'purchasedAt'>
  ): Promise<PatientPackage> {
    const pkg: PatientPackage = {
      ...input,
      id: `pkg-${Date.now()}`,
      purchasedAt: getTodayIso(),
    };
    mockPatientPackages.unshift(pkg);
    return { ...pkg };
  },

  async deductSession(packageId: string): Promise<PatientPackage> {
    const target = mockPatientPackages.find((p) => p.id === packageId);
    if (!target) throw new Error(`Package ${packageId} not found`);
    if (target.remainingSessions > 0) {
      target.remainingSessions -= 1;
    }
    return { ...target };
  },
};
