import {
  Download,
  Eye,
  History,
  Save,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { ClinicSettings, Gender } from '../types/clinic';
import { parseSpreadsheetFile, pickField } from '../utils/excelImport';
import { StaffPage } from './StaffPage';

const VISIBILITY_ITEMS: Array<{
  key: keyof ClinicSettings['uiVisibility'];
  label: string;
}> = [
  { key: 'appointments', label: 'Appointments' },
  { key: 'chargeBill', label: 'Charge/Bill' },
  { key: 'documents', label: 'Documents' },
  { key: 'patientRecord', label: 'Patient Record' },
  { key: 'prescription', label: 'Prescription' },
  { key: 'receivePayment', label: 'Receive Payment' },
  { key: 'treatmentList', label: 'Treatment List' },
  { key: 'invoiceHistory', label: 'Invoice History' },
  { key: 'deposits', label: 'Deposits' },
  { key: 'notes', label: 'Notes' },
];

export function SettingsPage({ initialTab }: { initialTab?: 'general' | 'staff' } = {}) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: 'general' | 'staff' =
    searchParams.get('tab') === 'staff' || initialTab === 'staff' ? 'staff' : 'general';
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [patientCount, setPatientCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    Promise.all([services.settings.get(), services.patients.listOverview()]).then(
      ([cfg, patients]) => {
        setSettings(cfg);
        setPatientCount(patients.length);
      }
    );
  }, []);

  if (!settings) {
    return (
      <div className="card">
        <div className="card-body">Loading system settings…</div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await services.settings.save(settings);
    showToast('All settings saved');
  };

  const handleExportPatients = async () => {
    const rows = await services.patients.listOverview();
    const csv = [
      ['Code', 'Name', 'Phone', 'Gender', 'Address', 'Package', 'Created'],
      ...rows.map(({ patient }) => [
        patient.code,
        patient.name,
        patient.phone,
        patient.gender ?? '',
        patient.address ?? '',
        patient.isPackageMember ? 'Yes' : 'No',
        patient.createdAt,
      ]),
    ]
      .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Patients_List.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Patients exported successfully');
  };

  const setTab = (next: 'general' | 'staff') => {
    setSearchParams(next === 'staff' ? { tab: 'staff' } : {}, { replace: true });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 24 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{t('System Settings')}</h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            {t('Configure clinic parameters, visibility, and staff directory')}
          </p>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${activeTab === 'general' ? 'active' : ''}`}
            onClick={() => setTab('general')}
          >
            {t('System Settings')}
          </button>
          <button
            type="button"
            className={`segmented-btn ${activeTab === 'staff' ? 'active' : ''}`}
            onClick={() => setTab('staff')}
          >
            {t('Staff List')}
          </button>
        </div>
      </div>

      {activeTab === 'staff' ? (
        <StaffPage embedded />
      ) : (
        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >

      {/* Section 1: Quick Actions & Overview */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={16} style={{ color: '#f59e0b' }} />
            <h3 className="card-title">{t('Quick Actions & Overview')}</h3>
          </div>
        </div>
        <div className="card-body">
          <div className="form-grid-2">
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'rgba(239, 246, 255, 0.7)',
                border: '1px solid #dbeafe',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9999,
                  background: '#dbeafe',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={20} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#2563eb' }}>
                  {t('TOTAL CUSTOMERS')}
                </div>
                <div className="mono" style={{ fontSize: 28, fontWeight: 800, color: '#1e3a8a' }}>
                  {patientCount}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/reports?tab=invoices')}
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'rgba(238, 242, 255, 0.7)',
                border: '1px solid #e0e7ff',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9999,
                  background: '#e0e7ff',
                  color: '#4f46e5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <History size={20} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#3730a3' }}>
                  {t('INV HISTORY')}
                </div>
                <div style={{ fontSize: 13, color: '#4f46e5', fontWeight: 600 }}>
                  {t('View all clinic invoices')}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Section 2: Clinic Information */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Clinic Information')}</h3>
        </div>
        <div className="card-body">
          <div className="form-grid-2">
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('Clinic Logo')}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <label
                  style={{
                    width: 180,
                    height: 76,
                    border: '2px dashed var(--border-color)',
                    borderRadius: 12,
                    background: '#f9fafb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    overflow: 'hidden',
                  }}
                >
                  {settings.logoDataUrl ? (
                    <img
                      src={settings.logoDataUrl}
                      alt="Clinic Logo"
                      style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <span className="serif" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                      Refine Aesthetics
                    </span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setSettings({ ...settings, logoDataUrl: String(reader.result) });
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Upload a professional logo (PNG with transparent background recommended). Appears on printed invoices.
                </div>
              </div>
            </div>

            <div className="form-group">
              <label>{t('Clinic Name *')}</label>
              <input
                className="input"
                required
                value={settings.clinicName}
                onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>{t('Phone')}</label>
              <input
                className="input mono"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('Address')}</label>
              <input
                className="input"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Business Configuration */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Business Configuration')}</h3>
        </div>
        <div className="card-body">
          <div className="form-grid-2">
            <div className="form-group">
              <label>{t('Default Commission Rate (%)')}</label>
              <input
                type="number"
                step="0.1"
                className="input mono"
                value={settings.defaultCommissionRate}
                onChange={(e) =>
                  setSettings({ ...settings, defaultCommissionRate: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Invoice Prefix')}</label>
              <input
                className="input mono"
                placeholder="e.g. INV-"
                value={settings.invoicePrefix}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>{t('Invoice Sequence Start')}</label>
              <input
                type="number"
                className="input mono"
                value={settings.invoiceSequenceStart}
                onChange={(e) =>
                  setSettings({ ...settings, invoiceSequenceStart: Number(e.target.value) || 1 })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Currency Options')}</label>
              <input className="input mono" value="USD ($) · KHR (៛)" readOnly />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('Business Hours')}</label>
              <textarea
                className="textarea"
                rows={2}
                value={settings.businessHours}
                onChange={(e) => setSettings({ ...settings, businessHours: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('Holidays')}</label>
              <textarea
                className="textarea"
                rows={2}
                value={settings.holidays}
                onChange={(e) => setSettings({ ...settings, holidays: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: UI Visibility Settings */}
      <div className="card">
        <div className="card-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Eye size={16} />
              <h3 className="card-title">{t('UI Visibility Settings')}</h3>
            </div>
            <p className="card-subtitle">
              {t('Toggle which action buttons are visible on the Patient Details page.')}
            </p>
          </div>
        </div>
        <div className="card-body">
          <div className="form-grid-2">
            {VISIBILITY_ITEMS.map(({ key, label }) => {
              const checked = settings.uiVisibility[key];
              return (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <Eye size={14} style={{ color: '#3b82f6' }} />
                    {t(label)}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        uiVisibility: {
                          ...settings.uiVisibility,
                          [key]: e.target.checked,
                        },
                      })
                    }
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 5: Data Management */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Data Management')}</h3>
        </div>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => void handleExportPatients()}>
            <Download size={14} />
            {t('Export Patients')}
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            {t('Import Patients')}
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const rows = await parseSpreadsheetFile(file);
                let imported = 0;
                for (const r of rows) {
                  const name = pickField(r, ['Full Name', 'Name', 'Patient Name', 'patient_name', 'full_name']);
                  if (!name) continue;
                  const phone = pickField(r, ['Phone', 'Phone Number', 'phone', 'phone_number']) || '-';
                  const address = pickField(r, ['Address', 'address']);
                  const genderRaw = pickField(r, ['Gender', 'gender']).toLowerCase();
                  const gender: Gender =
                    genderRaw.startsWith('m') ? 'Male' : genderRaw.startsWith('o') ? 'Other' : 'Female';
                  await services.patients.create({
                    name,
                    phone,
                    address: address || undefined,
                    gender,
                    allergies: [],
                    consentSigned: true,
                  });
                  imported += 1;
                }
                setPatientCount((c) => c + imported);
                e.target.value = '';
                showToast(`Imported ${imported} patient(s) from ${file.name}`);
              }}
            />
          </label>
        </div>
      </div>

      {/* Sticky Save All Settings */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 16 }}>
        <button type="submit" className="btn btn-blue btn-lg" style={{ boxShadow: 'var(--shadow-md)' }}>
          <Save size={16} />
          {t('Save All Settings')}
        </button>
      </div>
        </form>
      )}
    </div>
  );
}
