import type { Appointment, AppointmentStatus } from '../../types/clinic';
import type { IAppointmentService } from '../types';
import { mockAppointments } from './seed';
import { saveMockList, STORAGE_KEYS } from './storage';

export const mockAppointmentService: IAppointmentService = {
  async listAll(): Promise<Appointment[]> {
    return [...mockAppointments]
      .sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        return d !== 0 ? d : a.time.localeCompare(b.time);
      })
      .map((a) => ({ ...a }));
  },

  async listByDate(dateIso: string): Promise<Appointment[]> {
    return mockAppointments
      .filter((a) => a.date === dateIso)
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((a) => ({ ...a }));
  },

  async create(input: Omit<Appointment, 'id'>): Promise<Appointment> {
    const created: Appointment = {
      ...input,
      id: `apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    mockAppointments.push(created);
    saveMockList(STORAGE_KEYS.appointments, mockAppointments);
    window.dispatchEvent(new Event('appointments-updated'));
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
    saveMockList(STORAGE_KEYS.appointments, mockAppointments);
    window.dispatchEvent(new Event('appointments-updated'));
    return { ...target };
  },

  async reschedule(
    id: string,
    newDate: string,
    newTime?: string
  ): Promise<Appointment> {
    const target = mockAppointments.find((a) => a.id === id);
    if (!target) {
      throw new Error(`Appointment ${id} not found`);
    }
    target.date = newDate;
    if (newTime) target.time = newTime;
    target.status = 'rescheduled';
    target.rescheduledTo = newDate;
    saveMockList(STORAGE_KEYS.appointments, mockAppointments);
    window.dispatchEvent(new Event('appointments-updated'));
    return { ...target };
  },

  async updateNotes(id: string, notes: string): Promise<Appointment> {
    const target = mockAppointments.find((a) => a.id === id);
    if (!target) {
      throw new Error(`Appointment ${id} not found`);
    }
    target.notes = notes.trim() || undefined;
    saveMockList(STORAGE_KEYS.appointments, mockAppointments);
    window.dispatchEvent(new Event('appointments-updated'));
    return { ...target };
  },

  async remove(id: string): Promise<void> {
    const idx = mockAppointments.findIndex((a) => a.id === id);
    if (idx !== -1) {
      mockAppointments.splice(idx, 1);
      saveMockList(STORAGE_KEYS.appointments, mockAppointments);
      window.dispatchEvent(new Event('appointments-updated'));
    }
  },
};
