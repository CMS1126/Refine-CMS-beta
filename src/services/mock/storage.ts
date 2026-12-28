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

export function loadMockList<T>(key: string, fallback: T[]): T[] {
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
  try {
    const res = await fetch('/api/clinic-data');
    if (!res.ok) return;
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return;
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
  } catch {
    // Ignore when running without Vite dev server
  }
}

export function saveMockList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
  try {
    void fetch('/api/clinic-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, items }),
    });
  } catch {
    // Ignore network errors
  }
}

let _uidSeq = 0;
export function uid(prefix: string): string {
  _uidSeq += 1;
  return `${prefix}-${Date.now()}-${_uidSeq}`;
}
