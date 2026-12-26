import { Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { services } from '../services';
import type { ReportsSnapshot } from '../services/mock/reportService';
import {
  DEFAULT_KHR_RATE,
  formatKhr,
  formatUsd,
} from '../utils/format';

export function ReportsPage() {
  const [tab, setTab] = useState<'overview' | 'staff' | 'settings'>('overview');
  const [snap, setSnap] = useState<ReportsSnapshot | null>(null);

  // Settings state (local UI configuration)
  const [clinicName, setClinicName] = useState('Refine Aesthetics');
  const [clinicPhone, setClinicPhone] = useState('02-123-4567');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');
  const [khrRate, setKhrRate] = useState(String(DEFAULT_KHR_RATE));
  const [savedMsg, setSavedMsg] = useState(false);

  const loadData = useCallback(async () => {
    setSnap(await services.reports.getSnapshot());
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!snap) {
    return (
      <div className="card">
        <div className="card-body">Loading clinic reports…</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            Revenue &amp; Top Treatments
          </button>
          <button
            type="button"
            className={`segmented-btn ${tab === 'staff' ? 'active' : ''}`}
            onClick={() => setTab('staff')}
          >
            Staff Performance &amp; Liabilities
          </button>
          <button
            type="button"
            className={`segmented-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            Clinic Settings
          </button>
        </div>
      </div>

      {tab === 'overview' && (
        <>
          <section className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-top">Revenue Today (Paid)</div>
              <div className="kpi-value mono">{formatUsd(snap.todayRevenueUsd)}</div>
              <div className="kpi-sub mono">
                {formatKhr(snap.todayRevenueUsd * DEFAULT_KHR_RATE)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-top">Monthly Billed</div>
              <div className="kpi-value mono">{formatUsd(snap.monthlyRevenueUsd)}</div>
              <div className="kpi-sub mono">
                {formatKhr(snap.monthlyRevenueUsd * DEFAULT_KHR_RATE)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-top">Net Profit (After Comm.)</div>
              <div className="kpi-value mono">{formatUsd(snap.netProfitUsd)}</div>
              <div className="kpi-sub mono">
                Commission: {formatUsd(snap.totalCommissionUsd)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-top">Outstanding Receivables</div>
              <div className="kpi-value mono">{formatUsd(snap.totalOutstandingUsd)}</div>
              <div className="kpi-sub">Unpaid invoice balances</div>
            </div>
          </section>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Top Treatments &amp; Products</h2>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Treatment / Product</th>
                    <th>Units Sold</th>
                    <th>Revenue (USD)</th>
                    <th>Revenue (KHR)</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.topTreatments.map((t) => (
                    <tr key={t.name}>
                      <td style={{ fontWeight: 600 }}>{t.name}</td>
                      <td className="mono">{t.count}</td>
                      <td className="mono">{formatUsd(t.revenueUsd)}</td>
                      <td className="mono">
                        {formatKhr(t.revenueUsd * DEFAULT_KHR_RATE)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'staff' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Package Liabilities</h2>
                <p className="card-subtitle">
                  Unredeemed prepaid sessions owed to patients
                </p>
              </div>
              <span className="badge badge-warning mono">
                {snap.outstandingSessions} sessions ·{' '}
                {formatUsd(snap.packageLiabilityUsd)}
              </span>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Staff Performance &amp; Commissions</h2>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Role</th>
                    <th>Appointments</th>
                    <th>Attributed Revenue</th>
                    <th>Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.staffPerformance.map((st) => (
                    <tr key={st.staffId}>
                      <td style={{ fontWeight: 600 }}>{st.name}</td>
                      <td>
                        <span className="badge badge-teal">{st.role}</span>
                      </td>
                      <td className="mono">{st.appointmentsCount}</td>
                      <td className="mono">{formatUsd(st.revenueUsd)}</td>
                      <td className="mono">{formatUsd(st.commissionUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Clinic &amp; Invoice Settings</h2>
              <p className="card-subtitle">
                Hours: 10:00 – 20:00 · Currencies: USD ($) &amp; KHR (៛)
              </p>
            </div>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                setSavedMsg(true);
                setTimeout(() => setSavedMsg(false), 2500);
              }}
            >
              <Save size={14} />
              Save Settings
            </button>
          </div>
          <div className="card-body form-grid-2">
            {savedMsg && (
              <div
                className="badge badge-success"
                style={{ gridColumn: '1 / -1', padding: '6px 10px' }}
              >
                Settings saved for current session.
              </div>
            )}
            <div className="form-group">
              <label>Clinic Name</label>
              <input
                className="input"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Clinic Phone</label>
              <input
                className="input"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Invoice Prefix</label>
              <input
                className="input mono"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Exchange Rate (1 USD to KHR)</label>
              <input
                type="number"
                className="input mono"
                value={khrRate}
                onChange={(e) => setKhrRate(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
