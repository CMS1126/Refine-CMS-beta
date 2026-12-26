import { Lock, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { DEMO_ACCOUNTS, useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import './LoginPage.css';

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState(DEMO_ACCOUNTS[0].email);
  const [password, setPassword] = useState(DEMO_ACCOUNTS[0].password);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error ?? 'Sign in failed.');
    } else {
      setError(null);
    }
  };

  const handleQuickFill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className="login-page">
      <button
        type="button"
        className="btn btn-icon login-theme-btn"
        onClick={toggleTheme}
        aria-label={
          theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
        }
        title={
          theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
        }
      >
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <div className="login-card">
        <div className="login-header">
          <div className="login-brand-mark">R</div>
          <div>
            <h1 className="login-title">Refine Clinic CMS</h1>
            <p className="login-subtitle">Bangkok · Internal Staff Sign In</p>
          </div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {error && <div className="login-error">{error}</div>}

          <div className="form-field">
            <label className="form-label" htmlFor="login-email">
              Staff Email
            </label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@refineclinic.th"
              required
              autoComplete="username"
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="btn btn-primary login-submit">
            <Lock size={14} />
            Sign In
          </button>
        </form>

        <div className="demo-box">
          <div className="demo-box-title">
            Demo Credentials (Click to fill)
          </div>
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              className="demo-account-btn"
              onClick={() => handleQuickFill(acc.email, acc.password)}
            >
              <div>
                <span className="demo-account-role">
                  {acc.user.roleLabel} · {acc.user.name}
                </span>
                <span className="demo-account-cred mono">
                  {acc.email} / {acc.password}
                </span>
              </div>
              <span className="demo-use-pill">Use</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
