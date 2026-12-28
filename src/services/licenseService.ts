/// <reference types="vite/client" />
import { neon } from '@neondatabase/serverless';

const NEON_URL = import.meta.env.VITE_NEON_DATABASE_URL as string | undefined;
const sql = NEON_URL ? neon(NEON_URL) : null;

const LICENSE_CODE_KEY = 'refine_license_code_v1';
const DEVICE_ID_KEY = 'refine_device_id_v1';
const DEFAULT_SEED_CODE = 'REFINE-2026-BETA-0001';

export interface ActivationStatus {
  activated: boolean;
  code?: string;
  clinicName?: string;
  expiresAt?: string | null;
  durationDays?: number | null;
  reason?: string;
}

export interface LicenseRecord {
  code: string;
  clinic_name: string | null;
  status: string;
  max_devices: number;
  activated_devices: string[];
  duration_days: number | null;
  activated_at: string | null;
  expires_at: string | null;
  created_at: string;
}

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

async function ensureLicenseTable(): Promise<void> {
  if (!sql) return;
  await sql`
    CREATE TABLE IF NOT EXISTS license_keys (
      code TEXT PRIMARY KEY,
      clinic_name TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      max_devices INT NOT NULL DEFAULT 2,
      activated_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
      duration_days INT,
      activated_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE license_keys ADD COLUMN IF NOT EXISTS duration_days INT`;
  await sql`ALTER TABLE license_keys ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ`;
  await sql`
    INSERT INTO license_keys (code, clinic_name, status, max_devices, duration_days)
    VALUES (${DEFAULT_SEED_CODE}, 'Refine Aesthetics', 'active', 5, 365)
    ON CONFLICT (code) DO NOTHING
  `;
}

export async function checkActivation(): Promise<ActivationStatus> {
  const savedCode = localStorage.getItem(LICENSE_CODE_KEY);
  if (!savedCode) {
    return { activated: false };
  }

  if (!sql) {
    return { activated: savedCode === DEFAULT_SEED_CODE, code: savedCode };
  }

  try {
    await ensureLicenseTable();
    const rows = (await sql`
      SELECT code, clinic_name, status, max_devices, activated_devices, duration_days, activated_at, expires_at
      FROM license_keys
      WHERE code = ${savedCode}
    `) as LicenseRow[];

    const row = rows[0];
    if (!row) {
      localStorage.removeItem(LICENSE_CODE_KEY);
      return { activated: false, reason: 'License key not found.' };
    }
    if (row.status !== 'active') {
      localStorage.removeItem(LICENSE_CODE_KEY);
      return { activated: false, reason: 'This license key has been revoked.' };
    }
    if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
      localStorage.removeItem(LICENSE_CODE_KEY);
      return { activated: false, reason: 'This license key has expired.' };
    }

    return {
      activated: true,
      code: row.code,
      clinicName: row.clinic_name ?? undefined,
      expiresAt: row.expires_at,
      durationDays: row.duration_days,
    };
  } catch {
    return { activated: true, code: savedCode };
  }
}

type LicenseRow = Omit<LicenseRecord, 'created_at'>;

export async function activateLicenseCode(
  rawCode: string
): Promise<{ ok: boolean; error?: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, error: 'Please enter an activation code.' };
  }

  if (!sql) {
    if (code === DEFAULT_SEED_CODE) {
      localStorage.setItem(LICENSE_CODE_KEY, code);
      return { ok: true };
    }
    return { ok: false, error: 'Invalid activation code.' };
  }

  try {
    await ensureLicenseTable();
    const rows = (await sql`
      SELECT code, clinic_name, status, max_devices, activated_devices, duration_days, activated_at, expires_at
      FROM license_keys
      WHERE code = ${code}
    `) as LicenseRow[];

    const row = rows[0];
    if (!row) {
      return { ok: false, error: 'Invalid activation code.' };
    }
    if (row.status !== 'active') {
      return { ok: false, error: 'This activation code has been revoked.' };
    }
    if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
      return { ok: false, error: 'This activation code has expired.' };
    }

    const deviceId = getDeviceId();
    const devices = Array.isArray(row.activated_devices) ? row.activated_devices : [];
    const needsDeviceUpdate = !devices.includes(deviceId);
    if (needsDeviceUpdate && devices.length >= row.max_devices) {
      return {
        ok: false,
        error: `Device limit reached (${row.max_devices} max devices for this key).`,
      };
    }

    const updatedDevices = needsDeviceUpdate ? [...devices, deviceId] : devices;
    const nowIso = new Date().toISOString();
    const computedExpiresAt =
      !row.activated_at && !row.expires_at && row.duration_days && row.duration_days > 0
        ? new Date(Date.now() + row.duration_days * 86400000).toISOString()
        : row.expires_at;

    if (needsDeviceUpdate || !row.activated_at) {
      await sql`
        UPDATE license_keys
        SET
          activated_devices = ${JSON.stringify(updatedDevices)}::jsonb,
          activated_at = COALESCE(activated_at, ${nowIso}::timestamptz),
          expires_at = COALESCE(expires_at, ${computedExpiresAt}::timestamptz)
        WHERE code = ${code}
      `;
    }

    localStorage.setItem(LICENSE_CODE_KEY, code);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach license server. Check your internet connection.' };
  }
}

export async function listLicenses(): Promise<LicenseRecord[]> {
  if (!sql) return [];
  await ensureLicenseTable();
  return (await sql`
    SELECT code, clinic_name, status, max_devices, activated_devices, duration_days, activated_at, expires_at, created_at
    FROM license_keys
    ORDER BY created_at DESC
  `) as LicenseRecord[];
}

export async function createLicense(input: {
  clinicName: string;
  durationDays: number | null;
  maxDevices: number;
}): Promise<LicenseRecord | null> {
  if (!sql) return null;
  await ensureLicenseTable();
  const rand = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  const code = `REFINE-${rand()}-${rand()}-${rand()}`;
  const rows = (await sql`
    INSERT INTO license_keys (code, clinic_name, status, max_devices, duration_days)
    VALUES (${code}, ${input.clinicName.trim() || 'Clinic'}, 'active', ${Math.max(1, input.maxDevices)}, ${input.durationDays && input.durationDays > 0 ? input.durationDays : null})
    RETURNING code, clinic_name, status, max_devices, activated_devices, duration_days, activated_at, expires_at, created_at
  `) as LicenseRecord[];
  return rows[0] ?? null;
}

export async function toggleLicenseStatus(code: string, nextStatus: 'active' | 'revoked'): Promise<void> {
  if (!sql) return;
  await sql`
    UPDATE license_keys
    SET status = ${nextStatus}
    WHERE code = ${code}
  `;
}
