import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Modal } from './Modal';

const UNHIDE_PASSWORD = 'unhide';

export function usePagePrivacyLock(storageKey: string, persist = true) {
  const [hidden, setHidden] = useState<boolean>(() => {
    if (!persist) return true;
    try {
      return localStorage.getItem(storageKey) !== '0';
    } catch {
      return true;
    }
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const lock = () => {
    setHidden(true);
    if (persist) {
      try {
        localStorage.setItem(storageKey, '1');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const openUnhideModal = () => {
    setPassword('');
    setError('');
    setModalOpen(true);
  };

  const closeUnhideModal = () => {
    setModalOpen(false);
    setPassword('');
    setError('');
  };

  const submitUnhide = (e: FormEvent) => {
    e.preventDefault();
    if (password === UNHIDE_PASSWORD) {
      setHidden(false);
      if (persist) {
        try {
          localStorage.setItem(storageKey, '0');
        } catch {
          // Ignore storage errors
        }
      }
      closeUnhideModal();
    } else {
      setError('Incorrect password');
    }
  };

  return {
    hidden,
    modalOpen,
    password,
    error,
    setPassword,
    lock,
    openUnhideModal,
    closeUnhideModal,
    submitUnhide,
  };
}

interface PagePrivacyHiddenViewProps {
  title: string;
  lockState: ReturnType<typeof usePagePrivacyLock>;
}

export function UnhidePasswordModal({
  lockState,
  formId = 'page-unhide-form',
}: {
  lockState: ReturnType<typeof usePagePrivacyLock>;
  formId?: string;
}) {
  const { t } = useLanguage();
  return (
    <Modal
      open={lockState.modalOpen}
      onClose={lockState.closeUnhideModal}
      title={t('Enter Password to Unhide')}
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={lockState.closeUnhideModal}>
            {t('Cancel')}
          </button>
          <button type="submit" form={formId} className="btn btn-blue">
            <Lock size={14} />
            {t('Unhide')}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={lockState.submitUnhide} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="form-group">
          <label>{t('Password')}</label>
          <input
            type="password"
            className="input"
            autoFocus
            placeholder={t('Enter password...')}
            value={lockState.password}
            onChange={(e) => lockState.setPassword(e.target.value)}
          />
        </div>
        {lockState.error && (
          <div style={{ color: '#dc2626', fontSize: 12.5, fontWeight: 600 }}>
            {t(lockState.error)}
          </div>
        )}
      </form>
    </Modal>
  );
}

export function PagePrivacyHiddenView({ title, lockState }: PagePrivacyHiddenViewProps) {
  const { t } = useLanguage();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div
          className="card-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '72px 24px',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'var(--bg-surface-subtle)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <EyeOff size={26} />
          </div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t(title)}</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 380 }}>
            {t('Information on this page is hidden. Click Unhide and enter the password to view.')}
          </p>
          <button
            type="button"
            className="btn btn-blue"
            style={{ marginTop: 8 }}
            onClick={lockState.openUnhideModal}
          >
            <Eye size={15} />
            {t('Unhide')}
          </button>
        </div>
      </div>

      <UnhidePasswordModal lockState={lockState} />
    </div>
  );
}
