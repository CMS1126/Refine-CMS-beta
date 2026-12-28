/// <reference types="vite/client" />
import { neon } from '@neondatabase/serverless';
import { idbGetAll, idbSet } from '../../utils/idbStorage';

export const STORAGE_KEYS = {
  patients: 'refine_mock_patients_v1',
  transactions: 'refine_mock_transactions_v1',
  notes: 'refine_mock_notes_v1',
  clinicalRecords: 'refine_mock_clinical_records_v1',
  staff: 'refine_mock_staff_v1',
  packages: 'refine_mock_packages_v1',
  catalog: 'refine_mock_catalog_v2',
  inventory: 'refine_mock_inventory_v1',
  stockUsage: 'refine_mock_stock_usage_v1',
  appointments: 'refine_mock_appointments_v1',
  prescriptions: 'refine_mock_prescriptions_v1',
  deposits: 'refine_mock_deposits_v1',
  documents: 'refine_mock_documents_v1',
  treatments: 'refine_mock_treatments_v1',
} as const;

const NEON_URL = import.meta.env.VITE_NEON_DATABASE_URL as string | undefined;
const sql = NEON_URL ? neon(NEON_URL) : null;
const memoryStore = new Map<string, unknown>();

function setLocalItem(key: string, value: unknown): void {
  memoryStore.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Exceeded ~5MB localStorage quota (e.g. original-quality photos); memoryStore + IndexedDB + Neon hold it
  }
}

export function loadMockList<T>(key: string, fallback: T[]): T[] {
  if (memoryStore.has(key)) {
    const val = memoryStore.get(key);
    if (Array.isArray(val)) return val as T[];
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export async function initFileSync(): Promise<void> {
  // Hydrate from IndexedDB first (supports large original-quality images)
  const idbData = await idbGetAll();
  for (const [key, value] of Object.entries(idbData)) {
    if (value !== null && value !== undefined) {
      setLocalItem(key, value);
    }
  }

  if (sql) {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS clinic_kv (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      const rows = await sql`SELECT key, value FROM clinic_kv`;
      for (const row of rows as Array<{ key: string; value: unknown }>) {
        if (row.key && row.value !== null && row.value !== undefined) {
          setLocalItem(row.key, row.value);
          void idbSet(row.key, row.value);
        }
      }
      return;
    } catch {
      // Fallback to local file sync if Neon is unreachable
    }
  }
  try {
    const res = await fetch('/api/clinic-data');
    if (!res.ok) return;
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return;
    for (const [key, value] of Object.entries(data)) {
      if (value !== null && value !== undefined) {
        setLocalItem(key, value);
        void idbSet(key, value);
      }
    }
  } catch {
    // Ignore when running without Vite dev server
  }
}

export function saveMockValue(key: string, value: unknown): void {
  setLocalItem(key, value);
  void idbSet(key, value);
  if (sql) {
    void sql`
      INSERT INTO clinic_kv (key, value, updated_at)
      VALUES (${key}, ${JSON.stringify(value)}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = NOW()
    `.catch(() => {
      // Ignore Neon network errors
    });
  }
  try {
    void fetch('/api/clinic-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, items: value }),
    });
  } catch {
    // Ignore network errors
  }
}

export function saveMockList<T>(key: string, items: T[]): void {
  saveMockValue(key, items);
}

let _uidSeq = 0;
export function uid(prefix: string): string {
  _uidSeq += 1;
  return `${prefix}-${Date.now()}-${_uidSeq}`;
}
