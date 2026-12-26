import type { Appointment, AppointmentStatus } from '../../types/clinic';
import type { IAppointmentService } from '../types';
import { mockAppointments } from './seed';

export const mockAppointmentService: IAppointmentService = {
  async listByDate(dateIso: string): Promise<Appointment[]> {
    return mockAppointments
      .filter((a) => a.date === dateIso)
      .sort((a, b) => a.time.localeCompare(b.time));
  },

  async create(input: Omit<Appointment, 'id'>): Promise<Appointment> {
    const created: Appointment = {
      ...input,
      id: `apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    mockAppointments.push(created);
    return { ...created };
  },

  async updateStatus(
    id: string,
    status: AppointmentStatus
  ): Promise<Appointment> {
    const target = mockAppointments.find((a) => a.id === id);
    if (!target) {
      throw new Error(`Appointment ${id} not found`);
    }
    target.status = status;
    return { ...target };
  },
};
