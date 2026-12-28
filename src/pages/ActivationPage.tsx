import { KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { activateLicenseCode } from '../services/licenseService';
import './LoginPage.css';

interface ActivationPageProps {
  initialReason?: string;
  onActivated: () => void;
}

export function ActivationPage({ initialReason, onActivated }: ActivationPageProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(initialReason ?? '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await activateLicenseCode(code);
    setLoading(false);
    if (res.ok) {
      onActivated();
    } else {
      setError(res.error ?? 'Activation failed.');
    }
  };

  return (
    <div className="login-page">
      <div className="login-orb login-orb-1" />
      <div className="login-orb login-orb-2" />
      <div className="login-card" style={{ maxWidth: 420 }}>
        <div className="login-brand">
          <div className="brand-mark">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, margin: 0 }}>Activate Software</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              Enter your clinic license key to unlock access
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 20 }}>
          <div className="form-group">
            <label htmlFor="activation-code">Activation Code</label>
            <div style={{ position: 'relative' }}>
              <KeyRound
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="activation-code"
                className="input mono"
                style={{ paddingLeft: 36, textTransform: 'uppercase', letterSpacing: 1 }}
                placeholder="REFINE-XXXX-XXXX-XXXX"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoFocus
                required
              />
            </div>
          </div>

          {error && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? 'Verifying...' : 'Activate & Unlock'}
          </button>
        </form>
      </div>
    </div>
  );
}
