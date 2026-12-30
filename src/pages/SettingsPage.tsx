import {
  Download,
  Eye,
  EyeOff,
  Globe,
  Paintbrush,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { InvoiceDocument } from '../components/invoice/InvoiceDocument';
import { Modal } from '../components/ui/Modal';
import { UnhidePasswordModal, usePagePrivacyLock } from '../components/ui/PagePrivacyLock';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import {
  deleteDomainLicense,
  getCurrentDomain,
  listDomainLicenses,
  setDomainLicenseStatus,
  upsertDomainLicense,
  type DomainLicenseRecord,
} from '../services/licenseService';
import type { ClinicSettings, Gender } from '../types/clinic';
import { parseSpreadsheetFile, pickField } from '../utils/excelImport';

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

export function SettingsPage() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [designerOpen, setDesignerOpen] = useState(false);
  const designerExportRef = useRef<HTMLDivElement | null>(null);
  const [domainLicenses, setDomainLicenses] = useState<DomainLicenseRecord[]>([]);
  const [domInput, setDomInput] = useState('');
  const [domClient, setDomClient] = useState('');
  const [domDays, setDomDays] = useState('360');
  const licenseLock = usePagePrivacyLock('refine_privacy_hide_domain_license', false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    services.settings.get().then((cfg) => {
      setSettings(cfg);
    });
    void listDomainLicenses().then(setDomainLicenses).catch(() => {});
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
            {t('Configure clinic parameters, visibility, and invoice design')}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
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
                        const updated = { ...settings, logoDataUrl: String(reader.result) };
                        setSettings(updated);
                        void services.settings.save(updated);
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Upload a professional logo (PNG with transparent background recommended). Appears on sidebar &amp; printed invoices.
                  </div>
                  {settings.logoDataUrl && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Logo Size:
                      </span>
                      <input
                        type="range"
                        min={36}
                        max={140}
                        step={2}
                        value={settings.logoHeightPx ?? 72}
                        onChange={(e) => {
                          const next = { ...settings, logoHeightPx: Number(e.target.value) };
                          setSettings(next);
                          void services.settings.save(next);
                        }}
                        style={{ width: 160, accentColor: '#5c6927', cursor: 'pointer' }}
                      />
                      <span className="mono" style={{ fontSize: 12, fontWeight: 700, minWidth: 42 }}>
                        {settings.logoHeightPx ?? 72}px
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                        onClick={() => {
                          const next = { ...settings, logoHeightPx: 72 };
                          setSettings(next);
                          void services.settings.save(next);
                        }}
                      >
                        Reset
                      </button>
                    </div>
                  )}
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

      {/* Invoice / Receipt Template */}
      <div className="card">
        <div className="card-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Upload size={16} />
              <h3 className="card-title">{t('Invoice / Receipt Template')}</h3>
            </div>
            <p className="card-subtitle">
              {t('Upload a custom letterhead or invoice template image (PNG, JPG, WEBP, SVG) to use when printing receipts.')}
            </p>
          </div>
        </div>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
              <Upload size={14} />
              {t('Upload Invoice Template')}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setSettings({
                        ...settings,
                        invoiceTemplateDataUrl: reader.result,
                        invoiceTemplateName: file.name,
                      });
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {settings.invoiceTemplateDataUrl && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  setSettings({
                    ...settings,
                    invoiceTemplateDataUrl: undefined,
                    invoiceTemplateName: undefined,
                  })
                }
              >
                {t('Remove Template')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDesignerOpen(true)}
            >
              <Paintbrush size={14} />
              {t('Customize Invoice')}
            </button>
            {settings.invoiceTemplateName && (
              <span className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {settings.invoiceTemplateName}
              </span>
            )}
          </div>
          {settings.invoiceTemplateDataUrl && (
            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                padding: 12,
                background: '#fff',
                maxWidth: 460,
              }}
            >
              <img
                src={settings.invoiceTemplateDataUrl}
                alt="Invoice Template Preview"
                style={{ width: '100%', maxHeight: 200, objectFit: 'contain', display: 'block' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Invoice Designer Modal */}
      <Modal
        open={designerOpen}
        onClose={() => setDesignerOpen(false)}
        title={t('Invoice Designer')}
        size="xl"
        footer={
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDesignerOpen(false)}
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                await services.settings.save(settings);
                setDesignerOpen(false);
                showToast('Invoice design saved');
              }}
            >
              <Save size={14} />
              {t('Apply & Save')}
            </button>
          </div>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label>{t('Invoice Logo')}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  {t('Upload Logo')}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setSettings({
                            ...settings,
                            invoiceDesign: {
                              ...settings.invoiceDesign,
                              invoiceLogoDataUrl: reader.result,
                            },
                          });
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {settings.invoiceDesign?.invoiceLogoDataUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        invoiceDesign: {
                          ...settings.invoiceDesign,
                          invoiceLogoDataUrl: undefined,
                        },
                      })
                    }
                  >
                    {t('Remove')}
                  </button>
                )}
              </div>
            </div>
            <div className="form-group">
              <label>
                {t('Logo Size')} ({settings.invoiceDesign?.invoiceLogoHeightPx ?? settings.logoHeightPx ?? 48}px)
              </label>
              <input
                type="range"
                min={24}
                max={120}
                value={settings.invoiceDesign?.invoiceLogoHeightPx ?? settings.logoHeightPx ?? 48}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: {
                      ...settings.invoiceDesign,
                      invoiceLogoHeightPx: Number(e.target.value),
                    },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Header Title')}</label>
              <input
                className="input"
                value={settings.invoiceDesign?.headerTitle ?? settings.clinicName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, headerTitle: e.target.value },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Header Subtitle')}</label>
              <input
                className="input"
                value={settings.invoiceDesign?.headerSubtitle ?? 'Official POS Receipt'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, headerSubtitle: e.target.value },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Accent Color')}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="color"
                  value={settings.invoiceDesign?.accentColor ?? '#1d4ed8'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      invoiceDesign: { ...settings.invoiceDesign, accentColor: e.target.value },
                    })
                  }
                  style={{ width: 44, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border-color)' }}
                />
                <span className="mono" style={{ fontSize: 12.5 }}>
                  {settings.invoiceDesign?.accentColor ?? '#1d4ed8'}
                </span>
              </div>
            </div>
            <div className="form-group">
              <label>{t('Info Box Background')}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="color"
                  value={settings.invoiceDesign?.metaBoxBgColor ?? '#f8fafc'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      invoiceDesign: { ...settings.invoiceDesign, metaBoxBgColor: e.target.value },
                    })
                  }
                  style={{ width: 44, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border-color)' }}
                />
                <span className="mono" style={{ fontSize: 12.5 }}>
                  {settings.invoiceDesign?.metaBoxBgColor ?? '#f8fafc'}
                </span>
              </div>
            </div>
            <div className="form-group">
              <label>{t('Aesthetic Clinic Template')}</label>
              <select
                className="select"
                value={settings.invoiceDesign?.templateStyle ?? 'refine-classic'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: {
                      ...settings.invoiceDesign,
                      templateStyle: e.target.value as
                        | 'refine-classic'
                        | 'luxe-editorial'
                        | 'modern-medspa'
                        | 'minimal-clinical'
                        | 'botanical-atelier',
                    },
                  })
                }
              >
                <option value="refine-classic">1. Refine Classic (Olive &amp; Clean White)</option>
                <option value="luxe-editorial">2. Luxe Editorial (Champagne Gold Frame)</option>
                <option value="modern-medspa">3. Modern MedSpa (Sleek Gradient Header)</option>
                <option value="minimal-clinical">4. Minimal Clinical (Sharp Monochrome)</option>
                <option value="botanical-atelier">5. Botanical Atelier (Warm Sage &amp; Cream)</option>
              </select>
            </div>
            <div className="form-group">
              <label>{t('Theme / Style')}</label>
              <select
                className="select"
                value={settings.invoiceDesign?.theme ?? 'classic'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: {
                      ...settings.invoiceDesign,
                      theme: e.target.value as 'classic' | 'modern' | 'minimal' | 'elegant',
                    },
                  })
                }
              >
                <option value="classic">Classic (Solid Header)</option>
                <option value="modern">Modern (Rounded &amp; Gradient)</option>
                <option value="minimal">Minimal (Clean Border)</option>
                <option value="elegant">Elegant (Double Frame)</option>
              </select>
            </div>
            <div className="form-group">
              <label>{t('Font')}</label>
              <select
                className="select"
                value={settings.invoiceDesign?.fontFamily ?? 'sans'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: {
                      ...settings.invoiceDesign,
                      fontFamily: e.target.value as 'sans' | 'serif' | 'mono',
                    },
                  })
                }
              >
                <option value="sans">Sans-serif (Clean)</option>
                <option value="serif">Serif (Editorial)</option>
                <option value="mono">Monospace (Receipt)</option>
              </select>
            </div>
            <div className="form-group">
              <label>{t('Header Icon')}</label>
              <select
                className="select"
                value={settings.invoiceDesign?.icon ?? 'none'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: {
                      ...settings.invoiceDesign,
                      icon: e.target.value as 'none' | 'sparkles' | 'heart' | 'shield' | 'star' | 'stethoscope',
                    },
                  })
                }
              >
                <option value="none">None</option>
                <option value="sparkles">Sparkles</option>
                <option value="heart">Heart</option>
                <option value="shield">Shield</option>
                <option value="star">Star</option>
                <option value="stethoscope">Stethoscope</option>
              </select>
            </div>
            <div className="form-group">
              <label>{t('Footer Note')}</label>
              <input
                className="input"
                placeholder="Thank you for your business!"
                value={settings.invoiceDesign?.footerNote ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, footerNote: e.target.value },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>{t('Footer Sub-Note (Khmer)')}</label>
              <input
                className="input"
                placeholder="សូមអរគុណដែលជ្រើសរើសគ្លីនិករបស់យើង!"
                value={settings.invoiceDesign?.footerSubNote ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, footerSubNote: e.target.value },
                  })
                }
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.invoiceDesign?.showClinicPhone ?? true}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, showClinicPhone: e.target.checked },
                  })
                }
              />
              <span>{t('Show Clinic Phone')}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.invoiceDesign?.showClinicAddress ?? true}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    invoiceDesign: { ...settings.invoiceDesign, showClinicAddress: e.target.checked },
                  })
                }
              />
              <span>{t('Show Clinic Address')}</span>
            </label>

            {/* Info Box Fields Editor */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 10, marginTop: 4 }}>
              <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                {t('Info Box Fields')}
              </strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(
                  [
                    { labelKey: 'invoiceNoLabel', defaultLabel: 'Invoice No.', toggleKey: null },
                    { labelKey: 'dateLabel', defaultLabel: 'Date', toggleKey: null },
                    { labelKey: 'timeLabel', defaultLabel: 'ម៉ោង / Time', toggleKey: 'showTime' },
                    { labelKey: 'patientLabel', defaultLabel: 'Patient', toggleKey: 'showPatient' },
                    { labelKey: 'patientIdLabel', defaultLabel: 'Customer ID', toggleKey: 'showPatientId' },
                    { labelKey: 'doctorLabel', defaultLabel: 'គ្រូពេទ្យ / Doctor', toggleKey: 'showDoctor' },
                    { labelKey: 'statusLabel', defaultLabel: 'Status', toggleKey: 'showStatus' },
                    { labelKey: 'paymentLabel', defaultLabel: 'វិធីបង់ / Payment', toggleKey: 'showPayment' },
                  ] as const
                ).map(({ labelKey, defaultLabel, toggleKey }) => {
                  const mf = settings.invoiceDesign?.metaFields ?? {};
                  const checked = toggleKey ? (mf[toggleKey] ?? true) : true;
                  return (
                    <div key={labelKey} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!toggleKey}
                        onChange={(e) => {
                          if (!toggleKey) return;
                          setSettings({
                            ...settings,
                            invoiceDesign: {
                              ...settings.invoiceDesign,
                              metaFields: { ...mf, [toggleKey]: e.target.checked },
                            },
                          });
                        }}
                      />
                      <input
                        className="input"
                        style={{ padding: '4px 8px', fontSize: 12, flex: 1 }}
                        placeholder={defaultLabel}
                        value={mf[labelKey] ?? ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            invoiceDesign: {
                              ...settings.invoiceDesign,
                              metaFields: { ...mf, [labelKey]: e.target.value },
                            },
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live A5 Preview (exact same component as Checkout) */}
          <div ref={designerExportRef}>
            <InvoiceDocument
              settings={settings}
              currency="USD"
              compact
              patientPhone="092 794 040"
              tx={{
                id: 'sample-tx',
                receiptNumber: 'INV-0001',
                patientId: 'P0001',
                patientName: 'Sample Patient',
                currency: 'USD',
                items: [
                  {
                    serviceId: 'srv-1',
                    name: 'CO2 Laser (Half Face)',
                    category: 'laser',
                    quantity: 1,
                    unitPriceUsd: 359,
                  },
                ],
                subtotalUsd: 359,
                discountUsd: 0,
                totalUsd: 359,
                paidUsd: 359,
                balanceDueUsd: 0,
                payments: [],
                createdAt: new Date().toISOString(),
              }}
            />
          </div>
        </div>
      </Modal>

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

      {/* Domain License Manager */}
      <div className="card">
        <div className="card-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={16} />
              <h3 className="card-title">{t('Domain License Manager')}</h3>
            </div>
            {!licenseLock.hidden && (
              <p className="card-subtitle">
                {t('Authorize specific domains and set license validity in days (e.g. 360 days, or 0 for lifetime). Current domain:')} <strong className="mono">{getCurrentDomain()}</strong>
              </p>
            )}
          </div>
          {licenseLock.hidden ? (
            <button type="button" className="btn btn-blue btn-sm" onClick={licenseLock.openUnhideModal}>
              <Eye size={14} />
              {t('Unhide')}
            </button>
          ) : (
            <button type="button" className="btn btn-sm" onClick={licenseLock.lock}>
              <EyeOff size={14} />
              {t('Hide')}
            </button>
          )}
        </div>
        {!licenseLock.hidden && (
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 150px auto', gap: 10, alignItems: 'end' }}>
            <div className="form-group">
              <label>{t('Domain Name')}</label>
              <input
                className="input mono"
                placeholder="e.g. refineaestheticsbeta.hostingersite.com"
                value={domInput}
                onChange={(e) => setDomInput(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>{t('Client / Clinic Name')}</label>
              <input
                className="input"
                placeholder="e.g. Refine Phnom Penh"
                value={domClient}
                onChange={(e) => setDomClient(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>{t('Validity (Days)')}</label>
              <input
                type="number"
                min={0}
                className="input mono"
                placeholder="360 (0 = Lifetime)"
                value={domDays}
                onChange={(e) => setDomDays(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!domInput.trim()}
              onClick={async () => {
                const daysNum = Number(domDays);
                const saved = await upsertDomainLicense({
                  domain: domInput,
                  clientName: domClient,
                  validityDays: daysNum > 0 ? daysNum : null,
                });
                if (saved) {
                  setDomainLicenses((prev) => [
                    saved,
                    ...prev.filter((x) => x.domain !== saved.domain),
                  ]);
                  setDomInput('');
                  setDomClient('');
                  showToast(`Saved license for ${saved.domain}`);
                }
              }}
            >
              {t('Save / Update Domain')}
            </button>
          </div>

          {domainLicenses.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Client</th>
                    <th>Validity</th>
                    <th>Expires On</th>
                    <th>Remaining</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {domainLicenses.map((lic) => {
                    const msLeft = lic.expires_at
                      ? new Date(lic.expires_at).getTime() - Date.now()
                      : null;
                    const daysLeft = msLeft !== null ? Math.ceil(msLeft / 86400000) : null;
                    const isExpired = daysLeft !== null && daysLeft <= 0;
                    return (
                      <tr key={lic.domain}>
                        <td className="mono" style={{ fontWeight: 700 }}>{lic.domain}</td>
                        <td>{lic.client_name || '-'}</td>
                        <td className="mono">
                          {lic.validity_days ? `${lic.validity_days} days` : 'Lifetime'}
                        </td>
                        <td className="mono">
                          {lic.expires_at ? new Date(lic.expires_at).toLocaleDateString() : 'Never'}
                        </td>
                        <td className="mono">
                          {daysLeft === null ? (
                            <span style={{ color: '#059669' }}>Unlimited</span>
                          ) : isExpired ? (
                            <span style={{ color: '#dc2626', fontWeight: 700 }}>Expired</span>
                          ) : (
                            <span style={{ color: daysLeft <= 14 ? '#d97706' : '#059669', fontWeight: 700 }}>
                              {daysLeft} day(s)
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${lic.status === 'active' && !isExpired ? 'badge-success' : 'badge-warning'}`}>
                            {isExpired ? 'expired' : lic.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setDomInput(lic.domain);
                                setDomClient(lic.client_name ?? '');
                                setDomDays(lic.validity_days ? String(lic.validity_days) : '0');
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={async () => {
                                const next = lic.status === 'active' ? 'suspended' : 'active';
                                await setDomainLicenseStatus(lic.domain, next);
                                setDomainLicenses((prev) =>
                                  prev.map((x) => (x.domain === lic.domain ? { ...x, status: next } : x))
                                );
                              }}
                            >
                              {lic.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger-outline"
                              title="Delete domain"
                              onClick={async () => {
                                await deleteDomainLicense(lic.domain);
                                setDomainLicenses((prev) => prev.filter((x) => x.domain !== lic.domain));
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}
      </div>

      <UnhidePasswordModal lockState={licenseLock} formId="license-unhide-form" />
    </div>
  );
}
