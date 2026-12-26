import {
  Activity,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard,
  DollarSign,
  Download,
  FileText,
  Filter,
  LayoutDashboard,
  PieChart,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { services } from '../services';
import type { PosTransaction, StaffMember } from '../types/clinic';
import { formatDateDdMmYyyy, formatUsd, getTodayIso } from '../utils/format';

type ReportTab = 'dashboard' | 'monthly' | 'invoices';

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('dashboard');
  const [transactions, setTransactions] = useState<PosTransaction[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Tab 1 filters
  const today = getTodayIso();
  const [dayFrom, setDayFrom] = useState(`${today.slice(0, 7)}-01`);
  const [dayTo, setDayTo] = useState(today);
  const [filterMonth, setFilterMonth] = useState(today.slice(0, 7));
  const [filterYear, setFilterYear] = useState(today.slice(0, 4));

  // Tab 2 filter
  const [overviewMonth, setOverviewMonth] = useState(today.slice(0, 7));

  // Tab 3 filters & expandable rows
  const [repDoctorId, setRepDoctorId] = useState('');
  const [repFrom, setRepFrom] = useState('');
  const [repTo, setRepTo] = useState('');
  const [appliedDoctorId, setAppliedDoctorId] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    const [txs, stf] = await Promise.all([
      services.pos.listAll(),
      services.staff.listActive(),
    ]);
    setTransactions(txs);
    setStaff(stf);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const staffMap = useMemo(
    () => Object.fromEntries(staff.map((s) => [s.id, s])),
    [staff]
  );

  // Tab 1: Clinic Dashboard calculations
  const dashTx = useMemo(() => {
    return transactions.filter((t) => {
      const d = t.createdAt.slice(0, 10);
      if (dayFrom && d < dayFrom) return false;
      if (dayTo && d > dayTo) return false;
      if (filterYear && !d.startsWith(filterYear)) return false;
      return true;
    });
  }, [transactions, dayFrom, dayTo, filterYear]);

  const itemsSoldCount = useMemo(
    () =>
      dashTx.reduce(
        (s, t) =>
          s +
          t.items
            .filter((i) => i.category === 'product' || i.category === 'other')
            .reduce((a, i) => a + i.quantity, 0),
        0
      ),
    [dashTx]
  );

  const servicesUsedCount = useMemo(
    () =>
      dashTx.reduce(
        (s, t) =>
          s +
          t.items
            .filter((i) => i.category !== 'product' && i.category !== 'other')
            .reduce((a, i) => a + i.quantity, 0),
        0
      ),
    [dashTx]
  );

  const patientsSeenCount = useMemo(
    () => new Set(dashTx.map((t) => t.patientName)).size,
    [dashTx]
  );

  const collectedTotal = useMemo(
    () => dashTx.reduce((s, t) => s + t.paidUsd, 0),
    [dashTx]
  );

  const bestSellingItems = useMemo(() => {
    const map: Record<string, { qty: number; rev: number }> = {};
    for (const tx of dashTx) {
      for (const item of tx.items) {
        if (item.category === 'product' || item.category === 'other') {
          if (!map[item.name]) map[item.name] = { qty: 0, rev: 0 };
          map[item.name].qty += item.quantity;
          map[item.name].rev += item.unitPriceUsd * item.quantity;
        }
      }
    }
    return Object.entries(map)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  }, [dashTx]);

  const mostUsedServices = useMemo(() => {
    const map: Record<string, { qty: number; billed: number }> = {};
    for (const tx of dashTx) {
      for (const item of tx.items) {
        if (item.category !== 'product' && item.category !== 'other') {
          if (!map[item.name]) map[item.name] = { qty: 0, billed: 0 };
          map[item.name].qty += item.quantity;
          map[item.name].billed += item.unitPriceUsd * item.quantity;
        }
      }
    }
    return Object.entries(map)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  }, [dashTx]);

  const topDoctors = useMemo(() => {
    const map: Record<string, { patients: Set<string>; invoices: number; rev: number }> = {};
    for (const tx of dashTx) {
      const id = tx.commissionStaffId ?? 'unassigned';
      if (!map[id]) map[id] = { patients: new Set(), invoices: 0, rev: 0 };
      map[id].patients.add(tx.patientName);
      map[id].invoices += 1;
      map[id].rev += tx.totalUsd;
    }
    return Object.entries(map)
      .map(([id, v]) => ({
        id,
        name: staffMap[id]?.name ?? 'Clinic Staff',
        patients: v.patients.size,
        invoices: v.invoices,
        rev: v.rev,
      }))
      .sort((a, b) => b.patients - a.patients);
  }, [dashTx, staffMap]);

  // Tab 2: Monthly Overview calculations
  const monthTx = useMemo(
    () => transactions.filter((t) => t.createdAt.startsWith(overviewMonth)),
    [transactions, overviewMonth]
  );

  const monthPaid = monthTx.reduce((s, t) => s + t.paidUsd, 0);
  const monthPosRev = monthTx.reduce(
    (s, t) =>
      s +
      t.items
        .filter((i) => i.category === 'product' || i.category === 'other')
        .reduce((a, i) => a + i.unitPriceUsd * i.quantity, 0),
    0
  );
  const monthComm = monthTx.reduce((s, t) => s + (t.commissionUsd ?? 0), 0);
  const monthGross = monthTx.reduce((s, t) => s + t.totalUsd, 0);
  const monthNetProfit = Math.max(0, monthPaid - monthComm);

  const byDay = useMemo(() => {
    const m: Record<string, number> = {};
    transactions.forEach((t) => {
      const k = t.createdAt.slice(0, 10);
      m[k] = (m[k] ?? 0) + t.paidUsd;
    });
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [transactions]);

  const byMonth = useMemo(() => {
    const m: Record<string, number> = {};
    transactions.forEach((t) => {
      const k = t.createdAt.slice(0, 7);
      m[k] = (m[k] ?? 0) + t.paidUsd;
    });
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [transactions]);

  const byYear = useMemo(() => {
    const m: Record<string, number> = {};
    transactions.forEach((t) => {
      const k = t.createdAt.slice(0, 4);
      m[k] = (m[k] ?? 0) + t.paidUsd;
    });
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [transactions]);

  // Tab 3: All Invoices Report
  const reportInvoices = useMemo(() => {
    return transactions.filter((t) => {
      if (appliedDoctorId && t.commissionStaffId !== appliedDoctorId) return false;
      const d = t.createdAt.slice(0, 10);
      if (appliedFrom && d < appliedFrom) return false;
      if (appliedTo && d > appliedTo) return false;
      return true;
    });
  }, [transactions, appliedDoctorId, appliedFrom, appliedTo]);

  const repTotalPaid = reportInvoices.reduce((s, t) => s + t.paidUsd, 0);
  const repTotalComm = reportInvoices.reduce((s, t) => s + (t.commissionUsd ?? 0), 0);
  const repFinalRemaining = Math.max(0, repTotalPaid - repTotalComm);
  const repOutstanding = reportInvoices.reduce((s, t) => s + t.balanceDueUsd, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      {/* Header + Refresh */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 className="serif" style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>
            Financial Reports
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Overview of clinic finances and comprehensive invoice tracking
          </p>
        </div>

        <button
          type="button"
          className="btn"
          onClick={async () => {
            await loadData();
            showToast('Report data refreshed');
          }}
        >
          <RefreshCw size={14} />
          Refresh Data
        </button>
      </div>

      {/* 3-Tab Switcher */}
      <div className="tabs-strip" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'dashboard'}
          className={`tab-btn ${tab === 'dashboard' ? 'active' : ''}`}
          style={
            tab === 'dashboard'
              ? { background: '#5c6927', color: '#ffffff' }
              : undefined
          }
          onClick={() => setTab('dashboard')}
        >
          Dashboard
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'monthly'}
          className={`tab-btn ${tab === 'monthly' ? 'active' : ''}`}
          style={
            tab === 'monthly'
              ? { background: 'rgba(224, 108, 156, 0.14)', color: 'var(--lapeau-primary)' }
              : undefined
          }
          onClick={() => setTab('monthly')}
        >
          Monthly Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'invoices'}
          className={`tab-btn ${tab === 'invoices' ? 'active' : ''}`}
          style={
            tab === 'invoices'
              ? { background: 'rgba(224, 108, 156, 0.14)', color: 'var(--lapeau-primary)' }
              : undefined
          }
          onClick={() => setTab('invoices')}
        >
          All Invoices Report
        </button>
      </div>

      {/* TAB 1: CLINIC DASHBOARD */}
      {tab === 'dashboard' && (
        <div
          className="card"
          role="tabpanel"
          style={{
            borderRadius: 24,
            background: 'linear-gradient(155deg, #f7f6f1 0%, #ffffff 55%, #eef2e4 100%)',
            borderColor: 'rgba(92, 105, 39, 0.18)',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#5c6927', letterSpacing: '0.08em' }}>
                REFINE AESTHETICS
              </div>
              <h3 className="serif" style={{ margin: '2px 0 4px', fontSize: 26, fontWeight: 700, color: '#3d4718', display: 'flex', alignItems: 'center', gap: 8 }}>
                <LayoutDashboard size={22} />
                Clinic Dashboard
              </h3>
              <div style={{ fontSize: 13, color: '#5c6927' }}>
                Best sellers, favourite services, and the busiest doctors.
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
              <div className="form-group" style={{ width: 140 }}>
                <label>Day from</label>
                <DatePicker value={dayFrom} onChange={setDayFrom} />
              </div>
              <div className="form-group" style={{ width: 140 }}>
                <label>Day to</label>
                <DatePicker value={dayTo} onChange={setDayTo} />
              </div>
              <div className="form-group" style={{ width: 140 }}>
                <label>Month</label>
                <input
                  type="month"
                  className="input"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ width: 95 }}>
                <label>Year</label>
                <select className="select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                  {['2026', '2025', '2024', '2023'].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 4 Olive KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
            {[
              { label: 'ITEMS SOLD', value: String(itemsSoldCount), icon: ShoppingCart },
              { label: 'SERVICES USED', value: String(servicesUsedCount), icon: Sparkles },
              { label: 'PATIENTS SEEN', value: String(patientsSeenCount), icon: User },
              { label: 'COLLECTED', value: formatUsd(collectedTotal), icon: DollarSign },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                style={{
                  background: 'rgba(255, 255, 255, 0.85)',
                  borderRadius: 16,
                  border: '1px solid rgba(92, 105, 39, 0.14)',
                  padding: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#5c6927', fontSize: 11, fontWeight: 800 }}>
                  <Icon size={14} />
                  {label}
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#3d4718', marginTop: 6 }}>
                  {value}
                </div>
              </div>
            ))}
          </div>

          {/* 3 Ranked Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <div className="card" style={{ padding: 18, borderRadius: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span style={{ padding: 8, borderRadius: 12, background: '#eef2e4', color: '#5c6927' }}>
                  <ShoppingCart size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Best-selling items</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Inventory that sold the most</div>
                </div>
              </div>
              {bestSellingItems.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No item sales in this range.</div>
              ) : (
                bestSellingItems.map((item, idx) => {
                  const maxQty = bestSellingItems[0]?.qty || 1;
                  return (
                    <div key={item.name} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
                        <span>{idx + 1}. {item.name}</span>
                        <span className="mono">{item.qty} sold</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 99, background: '#eef2e4', marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${(item.qty / maxQty) * 100}%`, height: '100%', background: '#5c6927' }} />
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {formatUsd(item.rev)} revenue
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="card" style={{ padding: 18, borderRadius: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span style={{ padding: 8, borderRadius: 12, background: '#f6efe4', color: '#8a6a32' }}>
                  <Sparkles size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Most-used services</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Treatments booked most often</div>
                </div>
              </div>
              {mostUsedServices.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No services billed in this range.</div>
              ) : (
                mostUsedServices.map((srv, idx) => {
                  const maxQty = mostUsedServices[0]?.qty || 1;
                  return (
                    <div key={srv.name} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
                        <span>{idx + 1}. {srv.name}</span>
                        <span className="mono">{srv.qty}x</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 99, background: '#f6efe4', marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${(srv.qty / maxQty) * 100}%`, height: '100%', background: '#8a6a32' }} />
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {formatUsd(srv.billed)} billed
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div
              className="card"
              style={{
                padding: 18,
                borderRadius: 20,
                background: 'linear-gradient(160deg, #5c6927 0%, #3d4718 100%)',
                color: '#ffffff',
                border: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span style={{ padding: 8, borderRadius: 12, background: 'rgba(255,255,255,0.15)' }}>
                  <Award size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Doctor with most patients</div>
                  <div style={{ fontSize: 12, opacity: 0.8 }}>Unique patients in this range</div>
                </div>
              </div>
              {topDoctors.length > 0 && (
                <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 14, padding: 14, marginBottom: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.85 }}>
                    LEADING DOCTOR
                  </div>
                  <div className="serif" style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                    {topDoctors[0].name}
                  </div>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                    {topDoctors[0].patients}{' '}
                    <span style={{ fontSize: 12, fontWeight: 500 }}>
                      patients · {topDoctors[0].invoices} invoices · {formatUsd(topDoctors[0].rev)}
                    </span>
                  </div>
                </div>
              )}
              {topDoctors.slice(1).map((d, i) => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0' }}>
                  <span>{i + 2}. {d.name}</span>
                  <span className="mono">{d.patients} pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY OVERVIEW */}
      {tab === 'monthly' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} role="tabpanel">
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={18} style={{ color: 'var(--lapeau-primary)' }} />
                <strong style={{ fontSize: 16 }}>Monthly Summary</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Select Month:</label>
                <input
                  type="month"
                  className="input"
                  style={{ width: 160 }}
                  value={overviewMonth}
                  onChange={(e) => setOverviewMonth(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              <div style={{ padding: 18, borderRadius: 16, background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)', border: '1px solid #a7f3d0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#065f46', fontSize: 12.5, fontWeight: 700 }}>
                  <DollarSign size={15} /> Total Paid
                </div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: '#064e3b', marginTop: 6 }}>
                  {formatUsd(monthPaid)}
                </div>
                <div style={{ fontSize: 11.5, color: '#059669' }}>Collected from invoices</div>
              </div>

              <div style={{ padding: 18, borderRadius: 16, background: 'linear-gradient(135deg, #eef2ff, #e0e7ff)', border: '1px solid #c7d2fe' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#3730a3', fontSize: 12.5, fontWeight: 700 }}>
                  <ShoppingCart size={15} /> Total POS Revenue
                </div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: '#312e81', marginTop: 6 }}>
                  {formatUsd(monthPosRev)}
                </div>
                <div style={{ fontSize: 11.5, color: '#4f46e5' }}>Inventory items sold</div>
              </div>

              <div style={{ padding: 18, borderRadius: 16, background: 'rgba(224, 108, 156, 0.12)', border: '1px solid rgba(224, 108, 156, 0.3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--lapeau-primary)', fontSize: 12.5, fontWeight: 800 }}>
                  <Target size={15} /> Combined Total
                </div>
                <div className="mono" style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
                  {formatUsd(monthPaid + monthPosRev)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Total Paid + POS Revenue</div>
              </div>

              <div style={{ padding: 18, borderRadius: 16, background: 'linear-gradient(135deg, #faf5ff, #f3e8ff)', border: '1px solid #e9d5ff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6b21a8', fontSize: 12.5, fontWeight: 700 }}>
                  <PieChart size={15} /> Doctor Commission
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#581c87', marginTop: 6 }}>
                  {formatUsd(monthComm)}
                </div>
              </div>

              <div style={{ padding: 18, borderRadius: 16, background: '#e4efe7', border: '1px solid #c7e8d2' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#265937', fontSize: 12.5, fontWeight: 700 }}>
                  <Activity size={15} /> Net Profit
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#265937', marginTop: 6 }}>
                  {formatUsd(monthNetProfit)}
                </div>
                <div style={{ fontSize: 11.5, color: '#265937' }}>Collected - Commissions</div>
              </div>

              <div style={{ padding: 18, borderRadius: 16, background: 'rgba(240, 234, 246, 0.45)', border: '1px solid var(--border-lapeau)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12.5, fontWeight: 700 }}>
                  <FileText size={15} /> Gross Billed
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
                  {formatUsd(monthGross)}
                </div>
                <span className="badge badge-neutral mono" style={{ marginTop: 4 }}>
                  {monthTx.length} Invoices
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
            {[
              { title: 'Total Paid by Day', rows: byDay.map(([k, v]) => [formatDateDdMmYyyy(k), v] as const) },
              { title: 'Total Paid by Month', rows: byMonth.map(([k, v]) => [k, v] as const) },
              { title: 'Total Paid by Year', rows: byYear.map(([k, v]) => [k, v] as const) },
            ].map((col) => (
              <div key={col.title} className="card" style={{ padding: 16, maxHeight: 360, overflowY: 'auto' }}>
                <strong style={{ fontSize: 14, display: 'block', marginBottom: 10 }}>{col.title}</strong>
                {col.rows.map(([k, v]) => (
                  <div
                    key={k}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      marginBottom: 6,
                    }}
                  >
                    <span className="mono" style={{ fontSize: 12.5 }}>{k}</span>
                    <span className="mono" style={{ fontWeight: 700, color: '#059669' }}>
                      {formatUsd(v)}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ALL INVOICES REPORT */}
      {tab === 'invoices' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} role="tabpanel">
          {/* 4 Summary Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <span className="badge badge-success mono" style={{ padding: '8px 14px', fontSize: 13 }}>
              <DollarSign size={14} /> Total Paid: {formatUsd(repTotalPaid)}
            </span>
            <span className="badge badge-purple mono" style={{ padding: '8px 14px', fontSize: 13 }}>
              <PieChart size={14} /> Total Commission: {formatUsd(repTotalComm)}
            </span>
            <span className="badge badge-rose mono" style={{ padding: '8px 14px', fontSize: 13 }}>
              <Activity size={14} /> Final Remaining: {formatUsd(repFinalRemaining)}
            </span>
            <span className="badge badge-warning mono" style={{ padding: '8px 14px', fontSize: 13 }}>
              <CreditCard size={14} /> Outstanding Balance: {formatUsd(repOutstanding)}
            </span>
          </div>

          {/* Filter Bar */}
          <div className="card" style={{ padding: 14 }}>
            <div className="toolbar">
              <div className="toolbar-left">
                <select
                  className="select"
                  style={{ width: 200 }}
                  value={repDoctorId}
                  onChange={(e) => setRepDoctorId(e.target.value)}
                >
                  <option value="">All Doctors</option>
                  {staff
                    .filter((s) => s.role === 'doctor' || s.role === 'nurse')
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                </select>
                <div style={{ width: 150 }}>
                  <DatePicker value={repFrom} onChange={setRepFrom} placeholder="From dd/mm/yyyy" />
                </div>
                <div style={{ width: 150 }}>
                  <DatePicker value={repTo} onChange={setRepTo} placeholder="To dd/mm/yyyy" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => {
                    setAppliedDoctorId(repDoctorId);
                    setAppliedFrom(repFrom);
                    setAppliedTo(repTo);
                  }}
                >
                  <Filter size={14} />
                  Apply Filter
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ color: 'var(--lapeau-primary)', borderColor: 'rgba(224, 108, 156, 0.35)' }}
                  onClick={() => {
                    window.print();
                    showToast('PDF report ready');
                  }}
                >
                  <Download size={14} />
                  PDF
                </button>
              </div>
            </div>
          </div>

          {/* 11-Column Table */}
          <div className="card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }} />
                    <th>Date &amp; No.</th>
                    <th>Patient Name</th>
                    <th>Doctor Name</th>
                    <th>Received By</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right', background: 'rgba(236, 253, 245, 0.5)' }}>Paid</th>
                    <th style={{ textAlign: 'right', background: 'rgba(250, 245, 255, 0.5)' }}>Doctor Comm.</th>
                    <th style={{ textAlign: 'right', background: 'rgba(224, 108, 156, 0.1)' }}>Final</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reportInvoices.map((inv) => {
                    const expanded = expandedIds.includes(inv.id);
                    const status =
                      inv.balanceDueUsd <= 0 ? 'PAID' : inv.paidUsd > 0 ? 'PARTIAL' : 'PENDING';
                    const docName = inv.commissionStaffId
                      ? staffMap[inv.commissionStaffId]?.name ?? '—'
                      : '—';
                    return (
                      <>
                        <tr key={inv.id}>
                          <td>
                            <button
                              type="button"
                              className="btn btn-icon-circle"
                              onClick={() =>
                                setExpandedIds((prev) =>
                                  expanded ? prev.filter((x) => x !== inv.id) : [...prev, inv.id]
                                )
                              }
                            >
                              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                          </td>
                          <td>
                            <div className="mono" style={{ fontWeight: 700 }}>{inv.receiptNumber}</div>
                            <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{inv.patientName}</td>
                          <td style={{ color: 'var(--text-muted)' }}>{docName}</td>
                          <td>{inv.receivedBy ?? '—'}</td>
                          <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(inv.totalUsd)}</td>
                          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#059669', background: 'rgba(236, 253, 245, 0.3)' }}>
                            {formatUsd(inv.paidUsd)}
                          </td>
                          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#7e22ce', background: 'rgba(250, 245, 255, 0.3)' }}>
                            {formatUsd(inv.commissionUsd ?? 0)}
                          </td>
                          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--lapeau-primary)', background: 'rgba(224, 108, 156, 0.08)' }}>
                            {formatUsd(inv.paidUsd - (inv.commissionUsd ?? 0))}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              className={`badge ${
                                status === 'PAID'
                                  ? 'badge-success'
                                  : status === 'PARTIAL'
                                  ? 'badge-warning'
                                  : 'badge-danger'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-icon-circle red"
                              title="Delete Invoice"
                              onClick={async () => {
                                await services.patients.deleteInvoice(inv.id);
                                await loadData();
                                showToast(`Deleted ${inv.receiptNumber}`);
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                        {expanded && (
                          <tr key={`${inv.id}-exp`}>
                            <td colSpan={11} style={{ background: '#f9fafb', padding: 14 }}>
                              <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>
                                Payment History ({inv.payments.length})
                              </strong>
                              {inv.payments.length === 0 ? (
                                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                                  No payments recorded yet.
                                </span>
                              ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                                  {inv.payments.map((p, idx) => (
                                    <div key={idx} className="badge badge-neutral mono" style={{ padding: '6px 10px' }}>
                                      {p.date ? formatDateDdMmYyyy(p.date) : formatDateDdMmYyyy(inv.createdAt.slice(0, 10))} ·{' '}
                                      <strong style={{ color: '#059669' }}>{formatUsd(p.amountUsd)}</strong> ·{' '}
                                      {p.method.toUpperCase()}
                                      {p.receivedBy ? ` · ${p.receivedBy}` : ''}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
