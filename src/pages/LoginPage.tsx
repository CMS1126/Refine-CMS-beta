import { Globe, Lock, Moon, Sparkles, Sun, User } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import './LoginPage.css';

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  return (
    <div className="login-page">
      <div className="login-orb login-orb-tl" aria-hidden="true" />
      <div className="login-orb login-orb-br" aria-hidden="true" />

      <div style={{ position: 'fixed', top: 18, right: 18, zIndex: 10, display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={toggleLang}
          title="Switch language"
        >
          <Globe size={14} />
          {lang === 'en' ? 'ខ្មែរ' : 'EN'}
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={toggleTheme}
          aria-label={
            theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')
          }
          title={
            theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')
          }
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      </div>

      <div className="login-card">
        <div className="login-banner" />
        <div className="login-brand-wrap">
          <div className="login-brand-badge">
            <span className="login-brand-mark">R</span>
            <Sparkles size={14} className="login-brand-sparkle" />
          </div>
          <h1 className="login-title">Refine Aesthetics</h1>
          <p className="login-subtitle">{t('Clinic Management System · Staff Sign In')}</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {error && <div className="login-error">{t(error)}</div>}

          <div className="form-field">
            <label className="form-label" htmlFor="login-email">
              {t('Account or Login Phone')}
            </label>
            <div className="login-input-wrap">
              <User size={15} className="login-input-icon" />
              <input
                id="login-email"
                type="text"
                className="form-input login-input-padded"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('Account or staff phone')}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="login-password">
              {t('Password')}
            </label>
            <div className="login-input-wrap">
              <Lock size={15} className="login-input-icon" />
              <input
                id="login-password"
                type="password"
                className="form-input login-input-padded"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary login-submit">
            {t('Sign In to Dashboard')}
          </button>
        </form>

        <div className="login-footer">
          <div>Refine Aesthetics Management System v1.3</div>
          <div>Designed by Krupeth.com</div>
        </div>
      </div>
    </div>
  );
}
