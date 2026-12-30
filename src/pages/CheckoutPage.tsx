import {
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { InvoiceDocument } from '../components/invoice/InvoiceDocument';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { ClinicSettings, PaymentMethod, PosTransaction } from '../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatCurrency,
  formatDateDdMmYyyy,
  formatKhr,
  formatUsd,
  getTodayIso,
  type CurrencyCode,
} from '../utils/format';
import './PosPage.css';

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'aba', label: 'ABA Transfer' },
  { value: 'acleda', label: 'ACLEDA' },
  { value: 'wing', label: 'Wing' },
  { value: 'card', label: 'Card' },
  { value: 'transfer', label: 'Bank Transfer' },
];

interface CheckoutSplitRow {
  method: PaymentMethod;
  currency: CurrencyCode;
  amount: number;
}

function splitToUsd(row: CheckoutSplitRow): number {
  const val = Math.max(0, Number(row.amount) || 0);
  return row.currency === 'KHR' ? val / DEFAULT_KHR_RATE : val;
}

export function CheckoutPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialInvoiceId = searchParams.get('invoice') ?? '';
  const [invoices, setInvoices] = useState<PosTransaction[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings | null>(null);
  const [queueTab, setQueueTab] = useState<'pending' | 'completed'>('pending');
  const [pendingFilter, setPendingFilter] = useState<'all' | 'unpaid' | 'partial'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialInvoiceId);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [splits, setSplits] = useState<CheckoutSplitRow[]>([
    { method: 'cash', currency: 'USD', amount: 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [receiptTx, setReceiptTx] = useState<PosTransaction | null>(null);
  const [receiptPatientPhone, setReceiptPatientPhone] = useState<string | undefined>(undefined);
  const [receiptPatientCode, setReceiptPatientCode] = useState<string | undefined>(undefined);
  const [selectedPatientPhone, setSelectedPatientPhone] = useState<string | undefined>(undefined);
  const [selectedPatientCode, setSelectedPatientCode] = useState<string | undefined>(undefined);
  const invoiceExportRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadInvoices = useCallback(async () => {
    const list = await services.pos.listAll();
    setInvoices(list);
  }, []);

  useEffect(() => {
    void loadInvoices();
    const refreshSettings = () => {
      void services.settings.get().then(setClinicSettings);
    };
    refreshSettings();
    window.addEventListener('clinic-settings-updated', refreshSettings);
    return () => window.removeEventListener('clinic-settings-updated', refreshSettings);
  }, [loadInvoices]);

  useEffect(() => {
    if (receiptTx) {
      void services.settings.get().then(setClinicSettings);
      if (receiptTx.patientId) {
        void services.patients.getDetailBundle(receiptTx.patientId).then((bundle) => {
          setReceiptPatientPhone(bundle?.patient.phone);
          setReceiptPatientCode(bundle?.patient.code);
        });
      }
    } else {
      setReceiptPatientPhone(undefined);
      setReceiptPatientCode(undefined);
    }
  }, [receiptTx]);

  const pendingInvoices = useMemo(
    () => invoices.filter((inv) => inv.balanceDueUsd > 0),
    [invoices]
  );

  const completedTodayInvoices = useMemo(() => {
    const today = getTodayIso();
    return invoices.filter(
      (inv) => inv.balanceDueUsd <= 0 && inv.createdAt.startsWith(today)
    );
  }, [invoices]);

  const visibleInvoices = useMemo(() => {
    const base = queueTab === 'pending' ? pendingInvoices : completedTodayInvoices;
    const q = search.trim().toLowerCase();
    return base.filter((inv) => {
      if (queueTab === 'pending') {
        if (pendingFilter === 'unpaid' && inv.paidUsd > 0) return false;
        if (pendingFilter === 'partial' && inv.paidUsd <= 0) return false;
      }
      if (!q) return true;
      return (
        inv.receiptNumber.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q)
      );
    });
  }, [queueTab, pendingInvoices, completedTodayInvoices, pendingFilter, search]);

  const selectedInvoice = useMemo(() => {
    const found = visibleInvoices.find((inv) => inv.id === selectedId);
    return found ?? visibleInvoices[0] ?? null;
  }, [visibleInvoices, selectedId]);

  useEffect(() => {
    if (selectedInvoice?.patientId) {
      let cancelled = false;
      void services.patients.getDetailBundle(selectedInvoice.patientId).then((bundle) => {
        if (!cancelled) {
          setSelectedPatientPhone(bundle?.patient.phone);
          setSelectedPatientCode(bundle?.patient.code);
        }
      });
      return () => {
        cancelled = true;
      };
    }
    setSelectedPatientPhone(undefined);
    setSelectedPatientCode(undefined);
  }, [selectedInvoice?.patientId]);

  const targetCollectUsd = useMemo(() => {
    if (!selectedInvoice) return 0;
    if (selectedInvoice.requestedPartialUsd && selectedInvoice.requestedPartialUsd > 0) {
      return Math.min(selectedInvoice.balanceDueUsd, selectedInvoice.requestedPartialUsd);
    }
    return selectedInvoice.balanceDueUsd;
  }, [selectedInvoice]);

  useEffect(() => {
    if (!selectedInvoice) {
      setSplits([{ method: 'cash', currency: 'USD', amount: 0 }]);
      return;
    }
    setCurrency(selectedInvoice.currency);
    const initialUsd =
      selectedInvoice.requestedPartialUsd && selectedInvoice.requestedPartialUsd > 0
        ? Math.min(selectedInvoice.balanceDueUsd, selectedInvoice.requestedPartialUsd)
        : selectedInvoice.balanceDueUsd;
    setSplits([
      {
        method: 'cash',
        currency: selectedInvoice.currency,
        amount:
          selectedInvoice.currency === 'KHR'
            ? Math.round(initialUsd * DEFAULT_KHR_RATE)
            : Number(initialUsd.toFixed(2)),
      },
    ]);
  }, [
    selectedInvoice?.id,
    selectedInvoice?.balanceDueUsd,
    selectedInvoice?.requestedPartialUsd,
    selectedInvoice?.currency,
  ]);

  const totalReceivedUsd = useMemo(
    () =>
      Number(
        splits.reduce((sum, row) => sum + splitToUsd(row), 0).toFixed(2)
      ),
    [splits]
  );

  const changeUsd = useMemo(() => {
    if (!selectedInvoice || selectedInvoice.balanceDueUsd <= 0) return 0;
    return Math.max(0, Number((totalReceivedUsd - targetCollectUsd).toFixed(2)));
  }, [selectedInvoice, totalReceivedUsd, targetCollectUsd]);

  const remainingDueAfterUsd = useMemo(() => {
    if (!selectedInvoice) return 0;
    const applied = Math.min(selectedInvoice.balanceDueUsd, totalReceivedUsd);
    return Math.max(0, Number((selectedInvoice.balanceDueUsd - applied).toFixed(2)));
  }, [selectedInvoice, totalReceivedUsd]);

  const handleCompleteCheckout = async () => {
    if (!selectedInvoice || selectedInvoice.balanceDueUsd <= 0) return;
    const validSplits = splits
      .map((s) => ({ method: s.method, usd: Number(splitToUsd(s).toFixed(2)) }))
      .filter((s) => s.usd > 0);
    if (validSplits.length === 0) return;

    setSubmitting(true);
    try {
      let updated: PosTransaction = selectedInvoice;
      const today = getTodayIso();
      let remainingToApply = selectedInvoice.balanceDueUsd;

      for (const sp of validSplits) {
        if (remainingToApply <= 0) break;
        const applyAmt = Math.min(remainingToApply, sp.usd);
        updated = await services.patients.receivePayment(
          selectedInvoice.id,
          applyAmt,
          sp.method,
          { receivedBy: user?.name ?? 'Front Desk', date: today }
        );
        remainingToApply = Math.max(0, Number((remainingToApply - applyAmt).toFixed(2)));
      }

      await loadInvoices();
      setReceiptTx(updated);
      showToast(
        changeUsd > 0
          ? `Checked out ${updated.receiptNumber} · Change: ${formatUsd(changeUsd)} (${formatKhr(
              changeUsd * DEFAULT_KHR_RATE
            )})`
          : updated.balanceDueUsd <= 0
          ? `Checked out ${updated.receiptNumber} (${formatUsd(updated.totalUsd)} paid)`
          : `Recorded ${formatUsd(totalReceivedUsd)} payment on ${updated.receiptNumber}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pos-page" style={{ gap: 18 }}>
      {toast && <div className="toast-banner">{toast}</div>}

      {/* Top Toolbar */}
      <div className="toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${queueTab === 'pending' ? 'active' : ''}`}
              onClick={() => setQueueTab('pending')}
            >
              {t(`Pending Checkout (${pendingInvoices.length})`)}
            </button>
            <button
              type="button"
              className={`segmented-btn ${queueTab === 'completed' ? 'active' : ''}`}
              onClick={() => setQueueTab('completed')}
            >
              {t(`Completed Today (${completedTodayInvoices.length})`)}
            </button>
          </div>

          {queueTab === 'pending' && (
            <div className="segmented">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unpaid', label: 'Unpaid (Saved)' },
                  { id: 'partial', label: 'Partial Due' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`segmented-btn ${pendingFilter === f.id ? 'active' : ''}`}
                  onClick={() => setPendingFilter(f.id)}
                >
                  {t(f.label)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="badge badge-neutral mono"
            style={{ fontSize: 12, padding: '6px 10px' }}
          >
            <ArrowRightLeft size={12} />
            1 USD = {DEFAULT_KHR_RATE.toLocaleString('en-US')} ៛
          </span>
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${currency === 'USD' ? 'active' : ''}`}
              onClick={() => setCurrency('USD')}
            >
              USD ($)
            </button>
            <button
              type="button"
              className={`segmented-btn ${currency === 'KHR' ? 'active' : ''}`}
              onClick={() => setCurrency('KHR')}
            >
              KHR (៛)
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Part View */}
      <div className="pos-layout checkout-layout">
        {/* 1. Saved Invoices Queue */}
        <section className="card">
          <div className="card-header" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Receipt size={16} style={{ color: 'var(--action-blue)' }} />
              <h2 className="card-title" style={{ fontSize: 14.5 }}>
                {queueTab === 'pending' ? t('Saved Invoices Queue') : t('Completed Today')}
              </h2>
            </div>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px' }}>
            <div className="search-box" style={{ width: '100%' }}>
              <Search size={13} />
              <input
                className="search-input"
                placeholder={t('Search invoice # or patient…')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {visibleInvoices.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '32px 10px',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                {queueTab === 'pending'
                  ? t('No saved invoices waiting for checkout.')
                  : t('No completed checkouts recorded today yet.')}
              </div>
            ) : (
              visibleInvoices.map((inv) => {
                const isSelected = selectedInvoice?.id === inv.id;
                const isUnpaid = inv.paidUsd <= 0;
                const hasPartialPlan = Boolean(inv.requestedPartialUsd && inv.requestedPartialUsd > 0);
                const collectNow = hasPartialPlan
                  ? Math.min(inv.balanceDueUsd, inv.requestedPartialUsd ?? 0)
                  : inv.balanceDueUsd;

                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedId(inv.id)}
                    className="catalog-item-btn"
                    style={{
                      padding: '10px 11px',
                      borderRadius: 10,
                      borderColor: isSelected ? 'var(--action-blue)' : undefined,
                      backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                      boxShadow: isSelected ? '0 0 0 1px var(--action-blue)' : undefined,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        width: '100%',
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700, fontSize: 11.5 }}>
                        {inv.receiptNumber}
                      </span>
                      <span
                        className={`badge ${
                          inv.balanceDueUsd <= 0
                            ? 'badge-success'
                            : hasPartialPlan
                            ? 'badge-blue'
                            : isUnpaid
                            ? 'badge-rose'
                            : 'badge-warning'
                        }`}
                        style={{ fontSize: 10, padding: '2px 6px' }}
                      >
                        {inv.balanceDueUsd <= 0
                          ? 'PAID'
                          : hasPartialPlan
                          ? 'PARTIAL PLAN'
                          : isUnpaid
                          ? 'UNPAID'
                          : 'PARTIAL'}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: 6,
                        width: '100%',
                        marginTop: 2,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13.5,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {inv.patientName}
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontWeight: 800,
                          fontSize: 14,
                          flexShrink: 0,
                          color: inv.balanceDueUsd > 0 ? '#dc2626' : 'var(--accent)',
                        }}
                      >
                        {inv.balanceDueUsd > 0
                          ? formatCurrency(collectNow, currency)
                          : formatCurrency(inv.totalUsd, currency)}
                      </span>
                    </div>

                    <div
                      className="catalog-item-meta"
                      style={{ color: 'var(--text-muted)', width: '100%', fontSize: 11.5 }}
                    >
                      <span className="mono">
                        {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                        {inv.invoiceTime ? ` · ${inv.invoiceTime}` : ''}
                      </span>
                      <span>
                        {inv.items.length} item{inv.items.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* 2. Invoice Display Only */}
        <section className="card">
          <div className="card-header" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Receipt size={16} style={{ color: 'var(--action-blue)' }} />
              <h2 className="card-title" style={{ fontSize: 14.5 }}>{t('Invoice')}</h2>
            </div>
            {selectedInvoice && (
              <span className="badge badge-neutral mono" style={{ fontSize: 12 }}>
                {selectedInvoice.receiptNumber}
              </span>
            )}
          </div>

          {!selectedInvoice ? (
            <div
              className="card-body"
              style={{ textAlign: 'center', padding: '52px 16px', color: 'var(--text-muted)', fontSize: 14 }}
            >
              {t('Select a saved invoice from the queue to view invoice.')}
            </div>
          ) : (
            <div className="card-body" style={{ padding: 12 }}>
              <div
                className={receiptTx ? 'no-print' : undefined}
                style={{
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  background: '#ffffff',
                  overflowX: 'auto',
                }}
              >
                <InvoiceDocument
                  settings={clinicSettings}
                  tx={selectedInvoice}
                  currency={currency}
                  patientPhone={selectedPatientPhone}
                  patientCode={selectedPatientCode}
                />
              </div>
            </div>
          )}
        </section>

        {/* 3. Checkout Terminal (Money Receiving & Checkout Only) */}
        <section className="card">
          <div className="card-header" style={{ padding: '12px 14px', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <CreditCard size={16} style={{ color: 'var(--action-blue)' }} />
              <h2 className="card-title" style={{ fontSize: 14.5 }}>{t('Checkout Terminal')}</h2>
            </div>
            <div className="segmented" style={{ marginLeft: 'auto' }}>
              <button
                type="button"
                className={`segmented-btn ${currency === 'USD' ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11.5 }}
                onClick={() => setCurrency('USD')}
              >
                USD ($)
              </button>
              <button
                type="button"
                className={`segmented-btn ${currency === 'KHR' ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11.5 }}
                onClick={() => setCurrency('KHR')}
              >
                KHR (៛)
              </button>
            </div>
          </div>

          {!selectedInvoice ? (
            <div
              className="card-body"
              style={{ textAlign: 'center', padding: '52px 16px', color: 'var(--text-muted)', fontSize: 14 }}
            >
              {t('Select a saved invoice from the queue to process checkout.')}
            </div>
          ) : (
            <div className="card-body cart-panel" style={{ gap: 14, padding: 14 }}>
              {/* Mixed Currency Payment Splits (USD & KHR) */}
              {selectedInvoice.balanceDueUsd > 0 ? (
                <>
                  <div className="form-group" style={{ gap: 10 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <label style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Banknote size={15} />
                        {t('Money Received (USD & KHR Mixed)')}
                      </label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            setSplits([
                              {
                                method: splits[0]?.method ?? 'cash',
                                currency: 'USD',
                                amount: Number(targetCollectUsd.toFixed(2)),
                              },
                            ])
                          }
                        >
                          {t('Exact USD')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            setSplits([
                              {
                                method: splits[0]?.method ?? 'cash',
                                currency: 'KHR',
                                amount: Math.round(targetCollectUsd * DEFAULT_KHR_RATE),
                              },
                            ])
                          }
                        >
                          {t('Exact KHR')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-blue-outline"
                          onClick={() => {
                            const remUsd = Math.max(0, Number((targetCollectUsd - totalReceivedUsd).toFixed(2)));
                            setSplits((prev) => [
                              ...prev,
                              {
                                method: 'cash',
                                currency: 'KHR',
                                amount: Math.round(remUsd * DEFAULT_KHR_RATE),
                              },
                            ]);
                          }}
                        >
                          <Plus size={12} />
                          {t('Add Split')}
                        </button>
                      </div>
                    </div>

                    {splits.map((sp, idx) => {
                      const eqUsd = splitToUsd(sp);
                      return (
                        <div
                          key={idx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1fr) 82px minmax(0, 0.9fr) auto',
                            gap: 6,
                            alignItems: 'center',
                          }}
                        >
                          <select
                            className="select"
                            value={sp.method}
                            onChange={(e) =>
                              setSplits((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, method: e.target.value as PaymentMethod } : x
                                )
                              )
                            }
                          >
                            {PAYMENT_METHODS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {t(m.label)}
                              </option>
                            ))}
                          </select>

                          <select
                            className="select mono"
                            value={sp.currency}
                            onChange={(e) => {
                              const nextCur = e.target.value as CurrencyCode;
                              setSplits((prev) =>
                                prev.map((x, i) => {
                                  if (i !== idx) return x;
                                  const converted =
                                    nextCur === 'KHR' && x.currency === 'USD'
                                      ? Math.round((Number(x.amount) || 0) * DEFAULT_KHR_RATE)
                                      : nextCur === 'USD' && x.currency === 'KHR'
                                      ? Number(((Number(x.amount) || 0) / DEFAULT_KHR_RATE).toFixed(2))
                                      : x.amount;
                                  return { ...x, currency: nextCur, amount: converted };
                                })
                              );
                            }}
                          >
                            <option value="USD">USD ($)</option>
                            <option value="KHR">KHR (៛)</option>
                          </select>

                          <div style={{ position: 'relative' }}>
                            <input
                              type="number"
                              min="0"
                              step={sp.currency === 'KHR' ? '100' : '0.01'}
                              className="input mono"
                              style={{ fontSize: 15, fontWeight: 700, width: '100%' }}
                              value={sp.amount || ''}
                              placeholder="0"
                              onChange={(e) =>
                                setSplits((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, amount: Number(e.target.value) || 0 } : x
                                  )
                                )
                              }
                            />
                            {sp.currency === 'KHR' && sp.amount > 0 && (
                              <div
                                className="mono"
                                style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}
                              >
                                ≈ {formatUsd(eqUsd)}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={splits.length <= 1}
                            onClick={() => setSplits((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Live Received + Change / Remaining Card */}
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border:
                        changeUsd > 0
                          ? '1px solid #10b981'
                          : '1px solid var(--border-color)',
                      background:
                        changeUsd > 0
                          ? 'rgba(16, 185, 129, 0.12)'
                          : 'var(--bg-surface-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                      <span>{t('Total Received (Combined):')}</span>
                      <strong className="mono">
                        {currency === 'KHR'
                          ? formatKhr(totalReceivedUsd * DEFAULT_KHR_RATE)
                          : formatUsd(totalReceivedUsd)}
                      </strong>
                    </div>

                    {changeUsd > 0 ? (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingTop: 8,
                          borderTop: '1px dashed rgba(16, 185, 129, 0.45)',
                        }}
                      >
                        <span style={{ fontSize: 15, fontWeight: 800, color: '#059669' }}>
                          {t('Change to Give Back:')}
                        </span>
                        <div style={{ textAlign: 'right' }}>
                          <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#059669' }}>
                            {currency === 'KHR'
                              ? formatKhr(changeUsd * DEFAULT_KHR_RATE)
                              : formatUsd(changeUsd)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13.5,
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{t('Remaining Balance After Payment:')}</span>
                        <strong className="mono">
                          {currency === 'KHR'
                            ? formatKhr(remainingDueAfterUsd * DEFAULT_KHR_RATE)
                            : formatUsd(remainingDueAfterUsd)}
                        </strong>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-blue btn-lg"
                    style={{ height: 46, fontSize: 15, fontWeight: 700 }}
                    disabled={submitting || totalReceivedUsd <= 0}
                    onClick={() => void handleCompleteCheckout()}
                  >
                    <CheckCircle2 size={18} />
                    {submitting ? t('Processing…') : t('Complete Checkout & Issue Receipt')}
                  </button>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => setReceiptTx(selectedInvoice)}
                  >
                    <Printer size={15} />
                    Print Receipt
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptTx)}
        onClose={() => setReceiptTx(null)}
        title={`Receipt ${receiptTx?.receiptNumber ?? ''}`}
        size="lg"
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.print()}
          >
            <Printer size={14} />
            Print Receipt
          </button>
        }
      >
        {receiptTx && (
          <div ref={invoiceExportRef}>
            <InvoiceDocument
              settings={clinicSettings}
              tx={receiptTx}
              currency={currency}
              patientPhone={receiptPatientPhone}
              patientCode={receiptPatientCode}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
