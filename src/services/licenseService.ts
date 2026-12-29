/// <reference types="vite/client" />
import { neon } from '@neondatabase/serverless';

const NEON_URL = import.meta.env.VITE_NEON_DATABASE_URL as string | undefined;
const sql = NEON_URL ? neon(NEON_URL) : null;

export interface DomainLicenseRecord {
  domain: string;
  client_name: string | null;
  status: 'active' | 'suspended';
  validity_days: number | null;
  starts_at: string;
  expires_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface DomainLicenseStatus {
  allowed: boolean;
  domain: string;
  reason?: 'expired' | 'unlicensed' | 'suspended';
  expiresAt?: string | null;
  clientName?: string | null;
}

export function getCurrentDomain(): string {
  if (typeof window === 'undefined') return 'localhost';
  return window.location.hostname.toLowerCase();
}

async function ensureDomainLicenseTable(): Promise<void> {
  if (!sql) return;
  await sql`
    CREATE TABLE IF NOT EXISTS domain_licenses (
      domain TEXT PRIMARY KEY,
      client_name TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      validity_days INT,
      starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  // Ensure local dev domains and primary Hostinger domain are seeded if missing
  await sql`
    INSERT INTO domain_licenses (domain, client_name, status, validity_days, expires_at)
    VALUES
      ('localhost', 'Local Development', 'active', NULL, NULL),
      ('127.0.0.1', 'Local Development', 'active', NULL, NULL),
      ('vocal-lightpink-anteater-31.hostingersite.com', 'Refine Aesthetics', 'active', 360, NOW() + INTERVAL '360 days')
    ON CONFLICT (domain) DO NOTHING
  `;
}

export async function checkDomainLicense(): Promise<DomainLicenseStatus> {
  const domain = getCurrentDomain();

  if (!sql) {
    return { allowed: true, domain };
  }

  try {
    await ensureDomainLicenseTable();
    const rows = (await sql`
      SELECT domain, client_name, status, validity_days, starts_at, expires_at, notes, created_at
      FROM domain_licenses
      WHERE LOWER(domain) = ${domain}
    `) as DomainLicenseRecord[];

    const row = rows[0];
    if (!row) {
      return { allowed: false, domain, reason: 'unlicensed' };
    }
    if (row.status !== 'active') {
      return {
        allowed: false,
        domain,
        reason: 'suspended',
        clientName: row.client_name,
        expiresAt: row.expires_at,
      };
    }
    if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
      return {
        allowed: false,
        domain,
        reason: 'expired',
        clientName: row.client_name,
        expiresAt: row.expires_at,
      };
    }

    return {
      allowed: true,
      domain,
      clientName: row.client_name,
      expiresAt: row.expires_at,
    };
  } catch {
    // Allow access if Neon is temporarily unreachable
    return { allowed: true, domain };
  }
}

export async function listDomainLicenses(): Promise<DomainLicenseRecord[]> {
  if (!sql) return [];
  await ensureDomainLicenseTable();
  return (await sql`
    SELECT domain, client_name, status, validity_days, starts_at, expires_at, notes, created_at
    FROM domain_licenses
    ORDER BY created_at DESC
  `) as DomainLicenseRecord[];
}

export async function upsertDomainLicense(input: {
  domain: string;
  clientName?: string;
  validityDays: number | null;
  status?: 'active' | 'suspended';
  notes?: string;
}): Promise<DomainLicenseRecord | null> {
  if (!sql) return null;
  await ensureDomainLicenseTable();
  const cleanDomain = input.domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
  if (!cleanDomain) return null;

  const days = input.validityDays && input.validityDays > 0 ? Math.round(input.validityDays) : null;
  const startsAt = new Date().toISOString();
  const expiresAt = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
  const status = input.status ?? 'active';

  const rows = (await sql`
    INSERT INTO domain_licenses (domain, client_name, status, validity_days, starts_at, expires_at, notes)
    VALUES (
      ${cleanDomain},
      ${input.clientName?.trim() || null},
      ${status},
      ${days},
      ${startsAt}::timestamptz,
      ${expiresAt}::timestamptz,
      ${input.notes?.trim() || null}
    )
    ON CONFLICT (domain) DO UPDATE SET
      client_name = EXCLUDED.client_name,
      status = EXCLUDED.status,
      validity_days = EXCLUDED.validity_days,
      starts_at = EXCLUDED.starts_at,
      expires_at = EXCLUDED.expires_at,
      notes = EXCLUDED.notes
    RETURNING domain, client_name, status, validity_days, starts_at, expires_at, notes, created_at
  `) as DomainLicenseRecord[];
  return rows[0] ?? null;
}

export async function setDomainLicenseStatus(
  domain: string,
  status: 'active' | 'suspended'
): Promise<void> {
  if (!sql) return;
  await sql`
    UPDATE domain_licenses
    SET status = ${status}
    WHERE LOWER(domain) = ${domain.toLowerCase()}
  `;
}

export async function deleteDomainLicense(domain: string): Promise<void> {
  if (!sql) return;
  await sql`
    DELETE FROM domain_licenses
    WHERE LOWER(domain) = ${domain.toLowerCase()}
  `;
}
