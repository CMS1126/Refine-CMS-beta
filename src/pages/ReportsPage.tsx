import {
  Activity,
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
  Plus,
  Printer,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DatePicker } from '../components/ui/DatePicker';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { InventoryItem, PosTransaction, StaffMember, StockUsageLog } from '../types/clinic';
import { formatDateDdMmYyyy, formatUsd, getTodayIso } from '../utils/format';

type ReportTab = 'dashboard' | 'monthly' | 'invoices' | 'cogs' | 'financial';

interface OpExItem {
  id: string;
  label: string;
  amountUsd: number;
}

const OPEX_STORAGE_KEY = 'refine_fin_expenses_v1';

function loadOpExByMonth(): Record<string, OpExItem[]> {
  try {
    const raw = localStorage.getItem(OPEX_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, OpExItem[]>;
  } catch {
    return {};
  }
}

export function ReportsPage() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<ReportTab>(
    initialTab === 'invoices' ||
      initialTab === 'monthly' ||
      initialTab === 'cogs' ||
      initialTab === 'financial'
      ? initialTab
      : 'dashboard'
  );
  const [transactions, setTransactions] = useState<PosTransaction[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [usageLogs, setUsageLogs] = useState<StockUsageLog[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Tab 1 filters
  const today = getTodayIso();
  const [dayFrom, setDayFrom] = useState(`${today.slice(0, 7)}-01`);
  const [dayTo, setDayTo] = useState(today);
  const [filterMonth, setFilterMonth] = useState(today.slice(0, 7));
  const [filterYear, setFilterYear] = useState(today.slice(0, 4));

  // Tab 2 filter
  const [overviewMonth, setOverviewMonth] = useState(today.slice(0, 7));

  // Tab 4 filter (COGS)
  const [cogsMonth, setCogsMonth] = useState(today.slice(0, 7));

  // Tab 5 filter & editable OpEx (Financial Statement)
  const [finMonth, setFinMonth] = useState(today.slice(0, 7));
  const [opExByMonth, setOpExByMonth] = useState<Record<string, OpExItem[]>>(loadOpExByMonth);
  const [newOpExLabel, setNewOpExLabel] = useState('');
  const [newOpExAmount, setNewOpExAmount] = useState('');

  const saveOpExMonth = (month: string, items: OpExItem[]) => {
    setOpExByMonth((prev) => {
      const next = { ...prev, [month]: items };
      try {
        localStorage.setItem(OPEX_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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
    const [txs, stf, inv, logs] = await Promise.all([
      services.pos.listAll(),
      services.staff.listActive(),
      services.inventory.listAll(),
      services.inventory.listUsageLogs(),
    ]);
    setTransactions(txs);
    setStaff(stf);
    setInventory(inv);
    setUsageLogs(logs);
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
            {t('Financial Reports')}
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            {t('Overview of clinic finances and comprehensive invoice tracking')}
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
          {t('Refresh Data')}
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
          {t('Dashboard')}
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
          {t('Monthly Overview')}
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
          {t('All Invoices Report')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cogs'}
          className={`tab-btn ${tab === 'cogs' ? 'active' : ''}`}
          style={
            tab === 'cogs'
              ? { background: 'rgba(5, 150, 105, 0.14)', color: '#059669' }
              : undefined
          }
          onClick={() => setTab('cogs')}
        >
          {t('COGS')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'financial'}
          className={`tab-btn ${tab === 'financial' ? 'active' : ''}`}
          style={
            tab === 'financial'
              ? { background: '#172131', color: '#ffffff' }
              : undefined
          }
          onClick={() => setTab('financial')}
        >
          {t('Financial Statement')}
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
                {t('Clinic Dashboard')}
              </h3>
              <div style={{ fontSize: 13, color: '#5c6927' }}>
                {t('Best sellers, favourite services, and the busiest doctors.')}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${dayFrom === getTodayIso() && dayTo === getTodayIso() ? 'active' : ''}`}
                  onClick={() => {
                    const today = getTodayIso();
                    setDayFrom(today);
                    setDayTo(today);
                    setFilterYear(today.slice(0, 4));
                  }}
                >
                  {t('Daily View')}
                </button>
                <button
                  type="button"
                  className={`segmented-btn`}
                  onClick={() => {
                    const today = getTodayIso();
                    const d = new Date(`${today}T00:00:00`);
                    d.setDate(d.getDate() - 6);
                    const weekStart = d.toISOString().slice(0, 10);
                    setDayFrom(weekStart);
                    setDayTo(today);
                    setFilterYear(today.slice(0, 4));
                  }}
                >
                  {t('Weekly View')}
                </button>
                <button
                  type="button"
                  className={`segmented-btn`}
                  onClick={() => {
                    const m = filterMonth || getTodayIso().slice(0, 7);
                    const [yy, mm] = m.split('-').map(Number);
                    const lastDay = new Date(yy, mm, 0).getDate();
                    setDayFrom(`${m}-01`);
                    setDayTo(`${m}-${String(lastDay).padStart(2, '0')}`);
                    setFilterYear(String(yy));
                  }}
                >
                  {t('Monthly View')}
                </button>
              </div>
              <div className="form-group" style={{ width: 140 }}>
                <label>{t('Day from')}</label>
                <DatePicker value={dayFrom} onChange={setDayFrom} />
              </div>
              <div className="form-group" style={{ width: 140 }}>
                <label>{t('Day to')}</label>
                <DatePicker value={dayTo} onChange={setDayTo} />
              </div>
              <div className="form-group" style={{ width: 140 }}>
                <label>{t('Month')}</label>
                <input
                  type="month"
                  className="input"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ width: 95 }}>
                <label>{t('Year')}</label>
                <select className="select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                  {['2026', '2025', '2024', '2023'].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 2 Olive KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
            {[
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
                  {t(label)}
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
                    <th>{t('Date & No.')}</th>
                    <th>{t('Patient Name')}</th>
                    <th>{t('Doctor Name')}</th>
                    <th>{t('Received By')}</th>
                    <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
                    <th style={{ textAlign: 'right', background: 'rgba(236, 253, 245, 0.5)' }}>{t('Paid')}</th>
                    <th style={{ textAlign: 'right', background: 'rgba(250, 245, 255, 0.5)' }}>{t('Doctor Comm.')}</th>
                    <th style={{ textAlign: 'right', background: 'rgba(224, 108, 156, 0.1)' }}>{t('Final')}</th>
                    <th style={{ textAlign: 'center' }}>{t('Status')}</th>
                    <th style={{ textAlign: 'right' }}>{t('Actions')}</th>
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
      {/* TAB 4: COGS (Cost of Goods Sold) */}
      {tab === 'cogs' && (() => {
        const invMap = new Map(inventory.map((it) => [it.id, it]));
        const getUnitCost = (inv?: InventoryItem) => {
          if (!inv) return 0;
          const perBox = inv.unitsPerBox && inv.unitsPerBox > 1 ? inv.unitsPerBox : 1;
          return inv.unitCostUsd / perBox;
        };
        const monthLogs = usageLogs.filter((l) => l.date.startsWith(cogsMonth));
        const totalCogsUsd = monthLogs.reduce(
          (s, l) => s + l.qtyUsed * getUnitCost(invMap.get(l.inventoryId)),
          0
        );
        const totalUnitsUsed = monthLogs.reduce((s, l) => s + l.qtyUsed, 0);

        const byProductMap = new Map<
          string,
          { inventoryId: string; sku: string; name: string; category: string; unitCost: number; qtyUsed: number; cogsUsd: number }
        >();
        for (const log of monthLogs) {
          const inv = invMap.get(log.inventoryId);
          const unitCost = getUnitCost(inv);
          const cur = byProductMap.get(log.inventoryId) ?? {
            inventoryId: log.inventoryId,
            sku: log.sku,
            name: log.itemName,
            category: inv?.category ?? '—',
            unitCost,
            qtyUsed: 0,
            cogsUsd: 0,
          };
          cur.qtyUsed += log.qtyUsed;
          cur.cogsUsd += log.qtyUsed * unitCost;
          byProductMap.set(log.inventoryId, cur);
        }
        const byProduct = Array.from(byProductMap.values()).sort((a, b) => b.cogsUsd - a.cogsUsd);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ padding: 16, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <h3 className="serif" style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {t('COGS')} — {t('Cost of Goods Sold')}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {t('Monthly product cost based on inventory usage & sales')}
                </p>
              </div>
              <div className="form-group" style={{ width: 160 }}>
                <label>{t('Month')}</label>
                <input
                  type="month"
                  className="input"
                  value={cogsMonth}
                  onChange={(e) => setCogsMonth(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('Total COGS')}
                </div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 800, marginTop: 6, color: '#059669' }}>
                  {formatUsd(totalCogsUsd)}
                </div>
              </div>
              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('Units Used')}
                </div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
                  {totalUnitsUsed}
                </div>
              </div>
              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('Usage Entries')}
                </div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
                  {monthLogs.length}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t('COGS by Product')} ({byProduct.length})</h3>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>{t('Product Name')}</th>
                      <th>{t('Category')}</th>
                      <th style={{ textAlign: 'center' }}>{t('Qty Used')}</th>
                      <th style={{ textAlign: 'right' }}>{t('Unit Cost')}</th>
                      <th style={{ textAlign: 'right' }}>{t('Total COGS')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byProduct.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                          {t('No product usage recorded for this month.')}
                        </td>
                      </tr>
                    ) : (
                      byProduct.map((row) => (
                        <tr key={row.inventoryId}>
                          <td className="mono" style={{ fontWeight: 600 }}>{row.sku}</td>
                          <td style={{ fontWeight: 600 }}>{row.name}</td>
                          <td>{row.category}</td>
                          <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>{row.qtyUsed}</td>
                          <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(row.unitCost)}</td>
                          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                            {formatUsd(row.cogsUsd)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t('Detailed COGS Log')} ({monthLogs.length})</h3>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('Date & Time')}</th>
                      <th>{t('Product Name')}</th>
                      <th>{t('Source')}</th>
                      <th>{t('Invoice #')}</th>
                      <th style={{ textAlign: 'center' }}>{t('Qty Used')}</th>
                      <th style={{ textAlign: 'right' }}>{t('COGS')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                          {t('No product usage recorded for this month.')}
                        </td>
                      </tr>
                    ) : (
                      monthLogs.map((log) => {
                        const unitCost = getUnitCost(invMap.get(log.inventoryId));
                        return (
                          <tr key={log.id}>
                            <td className="mono">{formatDateDdMmYyyy(log.date)} · {log.time}</td>
                            <td style={{ fontWeight: 600 }}>{log.itemName}</td>
                            <td>
                              <span className="badge badge-neutral">{log.sourceName}</span>
                            </td>
                            <td className="mono">{log.invoiceNumber ?? '—'}</td>
                            <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>{log.qtyUsed}</td>
                            <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                              {formatUsd(log.qtyUsed * unitCost)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
      {/* TAB 5: FINANCIAL STATEMENT (Income Statement / P&L) */}
      {tab === 'financial' && (() => {
        const invMap = new Map(inventory.map((it) => [it.id, it]));
        const getUnitCost = (inv?: InventoryItem) => {
          if (!inv) return 0;
          const perBox = inv.unitsPerBox && inv.unitsPerBox > 1 ? inv.unitsPerBox : 1;
          return inv.unitCostUsd / perBox;
        };

        // Month transactions (by invoice date)
        const finTx = transactions.filter((tx) => tx.createdAt.startsWith(finMonth));
        const monthLogs = usageLogs.filter((l) => l.date.startsWith(finMonth));

        // I. Revenue
        let treatmentRevenue = 0;
        let productRevenue = 0;
        let totalDiscounts = 0;
        let totalTax = 0;
        let totalCommissions = 0;
        let totalBilled = 0;
        let totalCollectedOnMonthInv = 0;
        let accountsReceivable = 0;

        for (const tx of finTx) {
          for (const item of tx.items) {
            const lineGross = item.quantity * item.unitPriceUsd;
            if (item.category === 'product' || item.category === 'other') {
              productRevenue += lineGross;
            } else {
              treatmentRevenue += lineGross;
            }
          }
          const lineDiscSum = tx.items.reduce((s, it) => s + (it.itemDiscountUsd ?? 0), 0);
          totalDiscounts += (tx.discountUsd ?? 0) + lineDiscSum;
          totalTax += tx.taxUsd ?? 0;
          totalCommissions += tx.commissionUsd ?? 0;
          totalBilled += tx.totalUsd;
          totalCollectedOnMonthInv += tx.paidUsd;
          accountsReceivable += tx.balanceDueUsd;
        }

        const grossSalesRevenue = treatmentRevenue + productRevenue;
        const netSalesRevenue = Math.max(0, grossSalesRevenue - totalDiscounts);

        // Cash flow by payment method (payments actually dated in finMonth)
        const methodTotals = new Map<string, number>();
        let cashInflowsThisMonth = 0;
        for (const tx of transactions) {
          for (const p of tx.payments) {
            const pDate = p.date || tx.createdAt.slice(0, 10);
            if (!pDate.startsWith(finMonth)) continue;
            const key = p.method.toUpperCase();
            methodTotals.set(key, (methodTotals.get(key) ?? 0) + p.amountUsd);
            cashInflowsThisMonth += p.amountUsd;
          }
        }
        const paymentRows = Array.from(methodTotals.entries()).sort((a, b) => b[1] - a[1]);

        // II. COGS breakdown
        let cogsBundles = 0;
        let cogsDirectPos = 0;
        let cogsManual = 0;
        for (const log of monthLogs) {
          const cost = log.qtyUsed * getUnitCost(invMap.get(log.inventoryId));
          if (log.sourceType === 'direct_pos') cogsDirectPos += cost;
          else if (log.sourceType === 'manual') cogsManual += cost;
          else cogsBundles += cost;
        }
        const totalCogs = cogsBundles + cogsDirectPos + cogsManual;
        const grossProfit = netSalesRevenue - totalCogs;
        const grossMarginPct = netSalesRevenue > 0 ? (grossProfit / netSalesRevenue) * 100 : 0;

        // III. Operating Expenses (OpEx)
        const monthOpEx = opExByMonth[finMonth] ?? [];
        const manualOpExTotal = monthOpEx.reduce((s, e) => s + e.amountUsd, 0);
        const totalOpEx = totalCommissions + manualOpExTotal;

        // Net Income
        const netIncome = grossProfit - totalOpEx;
        const netMarginPct = netSalesRevenue > 0 ? (netIncome / netSalesRevenue) * 100 : 0;

        // Balance Snapshot
        const inventoryAssetValue = inventory.reduce(
          (s, item) => s + item.stockQty * getUnitCost(item),
          0
        );

        const [yr, mo] = finMonth.split('-').map(Number);
        const monthLabel =
          yr && mo
            ? new Date(yr, mo - 1, 1).toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })
            : finMonth;

        const rowStyle = { borderBottom: '1px solid var(--border-color)' };
        const sectionHeaderStyle = {
          background: 'var(--bg-surface-subtle)',
          fontWeight: 800,
          fontSize: 12,
          letterSpacing: '0.06em',
          color: 'var(--text-primary)',
          textTransform: 'uppercase' as const,
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Header & Month Selector */}
            <div
              className="card"
              style={{
                padding: '18px 22px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                background: '#172131',
                color: '#ffffff',
                border: 'none',
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', opacity: 0.75 }}>
                  REFINE AESTHETICS · {monthLabel.toUpperCase()}
                </div>
                <h3 className="serif" style={{ margin: '2px 0 0', fontSize: 24, fontWeight: 700, color: '#ffffff' }}>
                  {t('Financial Statement')} ({t('Profit & Loss')})
                </h3>
                <div style={{ fontSize: 12.5, opacity: 0.78, marginTop: 2 }}>
                  {finTx.length} invoices · {t('Prepared')} {formatDateDdMmYyyy(getTodayIso())}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="month"
                  className="input mono"
                  style={{ width: 160, background: 'rgba(255,255,255,0.12)', color: '#ffffff', borderColor: 'rgba(255,255,255,0.25)' }}
                  value={finMonth}
                  onChange={(e) => setFinMonth(e.target.value)}
                />
                <button
                  type="button"
                  className="btn"
                  style={{ background: '#ffffff', color: '#172131', border: 'none' }}
                  onClick={() => window.print()}
                >
                  <Printer size={14} />
                  {t('Print')}
                </button>
              </div>
            </div>

            {/* 4 Executive KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('NET SALES REVENUE')}
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, marginTop: 6, color: 'var(--action-blue)' }}>
                  {formatUsd(netSalesRevenue)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t('Cash In')}: {formatUsd(cashInflowsThisMonth)}
                </div>
              </div>

              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('GROSS PROFIT')}
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, marginTop: 6, color: grossProfit >= 0 ? '#059669' : '#e11d48' }}>
                  {formatUsd(grossProfit)}
                </div>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t('Margin')}: {grossMarginPct.toFixed(1)}%
                </div>
              </div>

              <div className="card" style={{ padding: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('TOTAL EXPENSES')}
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, marginTop: 6, color: '#d97706' }}>
                  {formatUsd(totalOpEx)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t('COGS')}: {formatUsd(totalCogs)}
                </div>
              </div>

              <div className="card" style={{ padding: 16, borderColor: netIncome >= 0 ? 'rgba(5, 150, 105, 0.4)' : 'rgba(225, 29, 72, 0.4)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('NET INCOME')}
                </div>
                <div className="mono" style={{ fontSize: 24, fontWeight: 800, marginTop: 6, color: netIncome >= 0 ? '#059669' : '#e11d48' }}>
                  {formatUsd(netIncome)}
                </div>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t('Net Margin')}: {netMarginPct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Formal Income Statement (P&L) */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t('Statement of Profit & Loss')} — {monthLabel}</h3>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>USD ($)</span>
              </div>
              <div className="table-wrap">
                <table className="table" style={{ fontSize: 13.5 }}>
                  <thead>
                    <tr>
                      <th>{t('Line Item')}</th>
                      <th style={{ textAlign: 'right', width: 160 }}>{t('Amount (USD)')}</th>
                      <th style={{ textAlign: 'right', width: 100 }}>% {t('Rev')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* I. REVENUE */}
                    <tr style={sectionHeaderStyle}>
                      <td colSpan={3}>I. {t('REVENUE')}</td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Treatments & Services Revenue')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(treatmentRevenue)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((treatmentRevenue / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Retail / POS Product Revenue')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(productRevenue)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((productRevenue / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26, color: '#e11d48' }}>{t('Less: Discounts Given')}</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#e11d48' }}>
                        -{formatUsd(totalDiscounts)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {grossSalesRevenue > 0 ? `${((totalDiscounts / grossSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={{ ...rowStyle, fontWeight: 700, background: 'rgba(37, 99, 235, 0.05)' }}>
                      <td>{t('Net Sales Revenue')}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--action-blue)' }}>
                        {formatUsd(netSalesRevenue)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>100.0%</td>
                    </tr>
                    <tr style={{ ...rowStyle, fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <td style={{ paddingLeft: 26 }}>{t('Tax Collected (excl. from Net Sales)')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(totalTax)}</td>
                      <td />
                    </tr>
                    <tr style={{ ...rowStyle, fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <td style={{ paddingLeft: 26 }}>
                        {t('Total Billed')} ({formatUsd(totalBilled)}) · {t('Paid')}: {formatUsd(totalCollectedOnMonthInv)} · {t('Receivable')}: {formatUsd(accountsReceivable)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(totalBilled)}</td>
                      <td />
                    </tr>

                    {/* II. COGS */}
                    <tr style={sectionHeaderStyle}>
                      <td colSpan={3}>II. {t('COST OF GOODS SOLD (COGS)')}</td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Service Bundle Consumables')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(cogsBundles)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((cogsBundles / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Direct POS Products Sold')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(cogsDirectPos)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((cogsDirectPos / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Manual Stock Usage / Adjustments')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(cogsManual)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((cogsManual / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    <tr style={{ ...rowStyle, fontWeight: 700 }}>
                      <td>{t('Total Cost of Goods Sold')}</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#d97706' }}>
                        -{formatUsd(totalCogs)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>
                        {netSalesRevenue > 0 ? `${((totalCogs / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>

                    {/* GROSS PROFIT */}
                    <tr style={{ ...rowStyle, fontWeight: 800, background: 'rgba(5, 150, 105, 0.08)' }}>
                      <td>{t('GROSS PROFIT')}</td>
                      <td className="mono" style={{ textAlign: 'right', color: grossProfit >= 0 ? '#059669' : '#e11d48' }}>
                        {formatUsd(grossProfit)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: grossProfit >= 0 ? '#059669' : '#e11d48' }}>
                        {grossMarginPct.toFixed(1)}%
                      </td>
                    </tr>

                    {/* III. OPERATING EXPENSES */}
                    <tr style={sectionHeaderStyle}>
                      <td colSpan={3}>III. {t('OPERATING EXPENSES (OpEx)')}</td>
                    </tr>
                    <tr style={rowStyle}>
                      <td style={{ paddingLeft: 26 }}>{t('Staff Commissions (from Invoices)')}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(totalCommissions)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {netSalesRevenue > 0 ? `${((totalCommissions / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                    {monthOpEx.map((exp) => (
                      <tr key={exp.id} style={rowStyle}>
                        <td style={{ paddingLeft: 26, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span>{exp.label}</span>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            style={{ color: '#e11d48', width: 22, height: 22, padding: 0 }}
                            title={t('Delete')}
                            onClick={() =>
                              saveOpExMonth(
                                finMonth,
                                monthOpEx.filter((x) => x.id !== exp.id)
                              )
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                        <td className="mono" style={{ textAlign: 'right' }}>{formatUsd(exp.amountUsd)}</td>
                        <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                          {netSalesRevenue > 0 ? `${((exp.amountUsd / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                    <tr style={{ ...rowStyle, fontWeight: 700 }}>
                      <td>{t('Total Operating Expenses')}</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#d97706' }}>
                        -{formatUsd(totalOpEx)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>
                        {netSalesRevenue > 0 ? `${((totalOpEx / netSalesRevenue) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>

                    {/* NET INCOME */}
                    <tr style={{ fontWeight: 800, fontSize: 15, background: '#172131', color: '#ffffff' }}>
                      <td style={{ color: '#ffffff', padding: '12px 14px' }}>
                        {netIncome >= 0 ? t('NET PROFIT (NET INCOME)') : t('NET LOSS')}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: netIncome >= 0 ? '#34d399' : '#fb7185', padding: '12px 14px' }}>
                        {formatUsd(netIncome)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: '#ffffff', padding: '12px 14px' }}>
                        {netMarginPct.toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Add Operating Expense Form */}
              <form
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderTop: '1px solid var(--border-color)',
                  background: 'var(--bg-surface-subtle)',
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const label = newOpExLabel.trim();
                  const amt = Math.max(0, Number(newOpExAmount) || 0);
                  if (!label || amt <= 0) return;
                  saveOpExMonth(finMonth, [
                    ...monthOpEx,
                    { id: `opex-${Date.now()}`, label, amountUsd: amt },
                  ]);
                  setNewOpExLabel('');
                  setNewOpExAmount('');
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {t('Add Operating Expense')}:
                </span>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 180, height: 32 }}
                  placeholder="e.g. Rent, Salaries, Electricity, Marketing..."
                  value={newOpExLabel}
                  onChange={(e) => setNewOpExLabel(e.target.value)}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input mono"
                  style={{ width: 120, height: 32 }}
                  placeholder="Amount ($)"
                  value={newOpExAmount}
                  onChange={(e) => setNewOpExAmount(e.target.value)}
                />
                <button type="submit" className="btn btn-sm btn-blue">
                  <Plus size={13} />
                  {t('Add')}
                </button>
              </form>
            </div>

            {/* Bottom 2 Cards: Cash Flow by Method + Balance Snapshot */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">{t('Cash Collections by Payment Method')}</h3>
                  <span className="mono" style={{ fontWeight: 700, color: '#059669' }}>
                    {formatUsd(cashInflowsThisMonth)}
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('Method')}</th>
                        <th style={{ textAlign: 'right' }}>{t('Collected')}</th>
                        <th style={{ textAlign: 'right' }}>%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paymentRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
                            {t('No payments recorded this month.')}
                          </td>
                        </tr>
                      ) : (
                        paymentRows.map(([method, amt]) => (
                          <tr key={method}>
                            <td style={{ fontWeight: 600 }}>{method}</td>
                            <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                              {formatUsd(amt)}
                            </td>
                            <td className="mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                              {cashInflowsThisMonth > 0 ? `${((amt / cashInflowsThisMonth) * 100).toFixed(1)}%` : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h3 className="card-title" style={{ margin: 0 }}>{t('Balance Sheet Snapshot')}</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{t('Inventory Asset Value (Current)')}</span>
                  <strong className="mono" style={{ color: '#059669' }}>{formatUsd(inventoryAssetValue)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{t('Accounts Receivable')} ({monthLabel})</span>
                  <strong className="mono" style={{ color: '#d97706' }}>{formatUsd(accountsReceivable)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700 }}>{t('Total Tracked Current Assets')}</span>
                  <strong className="mono" style={{ fontSize: 16, color: 'var(--action-blue)' }}>
                    {formatUsd(inventoryAssetValue + accountsReceivable)}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
