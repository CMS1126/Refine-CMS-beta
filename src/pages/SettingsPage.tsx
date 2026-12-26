import { Save } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_KHR_RATE } from '../utils/format';

const UI_SWITCHES = [
  'Appointments',
  'Charge / Bill',
  'Documents',
  'Patient Record',
  'Prescription',
  'Receive Payment',
  'Treatment List',
  'Deposits',
];

export function SettingsPage() {
  const [clinicName, setClinicName] = useState('Refine Aesthetics');
  const [phone, setPhone] = useState('02-123-4567');
  const [address, setAddress] = useState('Phnom Penh · Street 240');
  const [commissionPct, setCommissionPct] = useState('15');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');
  const [seqStart, setSeqStart] = useState('1');
  const [khrRate, setKhrRate] = useState(String(DEFAULT_KHR_RATE));
  const [businessHours, setBusinessHours] = useState('10:00 – 20:00');
  const [enabledToggles, setEnabledToggles] = useState<string[]>(UI_SWITCHES);
  const [saved, setSaved] = useState(false);

  const toggleSwitch = (item: string) => {
    setEnabledToggles((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="toolbar">
        <div>
          <strong style={{ fontSize: 15 }}>System Settings</strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Clinic info, invoicing defaults, and Patient Details UI visibility
          </div>
        </div>
        <button
          type="button"
          className="btn btn-blue"
          onClick={() => {
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
          }}
        >
          <Save size={14} />
          Save All Settings
        </button>
      </div>

      {saved && (
        <div className="badge badge-success" style={{ padding: '7px 12px', alignSelf: 'flex-start' }}>
          All clinic settings saved.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Clinic Information</h2>
        </div>
        <div className="card-body form-grid-2">
          <div className="form-group">
            <label>Clinic Name *</label>
            <input className="input" value={clinicName} onChange={(e) => setClinicName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input className="input mono" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>Address</label>
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Business &amp; Invoice Configuration</h2>
        </div>
        <div className="card-body form-grid-2">
          <div className="form-group">
            <label>Default Commission Rate (%)</label>
            <input type="number" className="input mono" value={commissionPct} onChange={(e) => setCommissionPct(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Exchange Rate (1 USD to KHR)</label>
            <input type="number" className="input mono" value={khrRate} onChange={(e) => setKhrRate(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Invoice Prefix</label>
            <input className="input mono" value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Invoice Sequence Start</label>
            <input type="number" className="input mono" value={seqStart} onChange={(e) => setSeqStart(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Business Hours</label>
            <input className="input mono" value={businessHours} onChange={(e) => setBusinessHours(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Patient Details UI Visibility Settings</h2>
        </div>
        <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {UI_SWITCHES.map((item) => (
            <label key={item} className="checkbox-row">
              <input
                type="checkbox"
                checked={enabledToggles.includes(item)}
                onChange={() => toggleSwitch(item)}
              />
              {item}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
