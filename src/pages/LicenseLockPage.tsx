import { AlertTriangle, Globe, ShieldAlert } from 'lucide-react';
import type { DomainLicenseStatus } from '../services/licenseService';
import './LoginPage.css';

interface LicenseLockPageProps {
  status: DomainLicenseStatus;
}

export function LicenseLockPage({ status }: LicenseLockPageProps) {
  const isExpired = status.reason === 'expired';
  const isSuspended = status.reason === 'suspended';

  const title = isExpired
    ? 'License Expired'
    : isSuspended
    ? 'License Suspended'
    : 'Domain Not Licensed';

  const message = isExpired
    ? 'Your license is expired. Please contact the developer to renew your subscription.'
    : isSuspended
    ? 'Access for this domain has been suspended. Please contact the developer.'
    : 'This domain is not authorized to run this application. Please contact the developer.';

  return (
    <div className="login-page">
      <div className="login-orb login-orb-1" />
      <div className="login-orb login-orb-2" />
      <div className="login-card" style={{ maxWidth: 460, textAlign: 'center' }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
          }}
        >
          {isExpired ? <AlertTriangle size={28} /> : <ShieldAlert size={28} />}
        </div>

        <h1 style={{ fontSize: 22, margin: '0 0 8px', color: '#dc2626' }}>{title}</h1>
        <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          {message}
        </p>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--bg-surface-subtle)',
            border: '1px solid var(--border-color)',
            fontSize: 12.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Globe size={13} /> Domain
            </span>
            <strong className="mono">{status.domain}</strong>
          </div>
          {status.clientName && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Client</span>
              <strong>{status.clientName}</strong>
            </div>
          )}
          {status.expiresAt && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Expired On</span>
              <strong className="mono" style={{ color: '#dc2626' }}>
                {new Date(status.expiresAt).toLocaleDateString()}
              </strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
