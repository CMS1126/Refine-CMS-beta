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
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { services } from '../services';
import type { PaymentMethod, PosTransaction } from '../types/clinic';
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
  }, [loadInvoices]);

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

      {/* Main Split View */}
      <div className="pos-layout" style={{ gridTemplateColumns: 'minmax(300px, 0.95fr) minmax(380px, 1.35fr)' }}>
        {/* Left: Saved Invoices Queue */}
        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Receipt size={18} style={{ color: 'var(--action-blue)' }} />
              <h2 className="card-title" style={{ fontSize: 16 }}>
                {queueTab === 'pending' ? t('Saved Invoices Queue') : t('Completed Today')}
              </h2>
            </div>
            <div className="search-box" style={{ maxWidth: 210 }}>
              <Search size={14} />
              <input
                className="search-input"
                placeholder={t('Search invoice # or patient…')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {visibleInvoices.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '44px 16px',
                  color: 'var(--text-muted)',
                  fontSize: 14,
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
                      padding: 14,
                      borderRadius: 12,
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
                        gap: 8,
                        width: '100%',
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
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
                      >
                        {inv.balanceDueUsd <= 0
                          ? 'PAID'
                          : hasPartialPlan
                          ? 'PARTIAL PLAN'
                          : isUnpaid
                          ? 'SAVED / UNPAID'
                          : 'PARTIAL'}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: 8,
                        width: '100%',
                        marginTop: 2,
                      }}
                    >
                      <span style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {inv.patientName}
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontWeight: 800,
                          fontSize: 16,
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
                      style={{ color: 'var(--text-muted)', width: '100%', fontSize: 12.5 }}
                    >
                      <span className="mono">
                        {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                        {inv.invoiceTime ? ` · ${inv.invoiceTime}` : ''}
                      </span>
                      <span>
                        {inv.items.length} item{inv.items.length === 1 ? '' : 's'} · Total{' '}
                        <span className="mono">{formatCurrency(inv.totalUsd, currency)}</span>
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Active Checkout Terminal */}
        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={18} style={{ color: 'var(--action-blue)' }} />
              <h2 className="card-title" style={{ fontSize: 16 }}>{t('Checkout Terminal')}</h2>
            </div>
            {selectedInvoice && (
              <span className="badge badge-neutral mono" style={{ fontSize: 12.5 }}>
                {selectedInvoice.receiptNumber}
              </span>
            )}
          </div>

          {!selectedInvoice ? (
            <div
              className="card-body"
              style={{ textAlign: 'center', padding: '52px 16px', color: 'var(--text-muted)', fontSize: 14 }}
            >
              {t('Select a saved invoice from the queue to process checkout.')}
            </div>
          ) : (
            <div className="card-body cart-panel" style={{ gap: 16 }}>
              {/* Patient + Amount to Collect Hero Card */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '14px 16px',
                  borderRadius: 14,
                  background:
                    selectedInvoice.balanceDueUsd > 0
                      ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.12), rgba(37, 99, 235, 0.04))'
                      : 'rgba(16, 185, 129, 0.1)',
                  border:
                    selectedInvoice.balanceDueUsd > 0
                      ? '1px solid rgba(37, 99, 235, 0.35)'
                      : '1px solid rgba(16, 185, 129, 0.35)',
                }}
              >
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    PATIENT
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>
                    {selectedInvoice.patientName}
                  </div>
                  <div className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {formatDateDdMmYyyy(selectedInvoice.createdAt.slice(0, 10))}
                    {selectedInvoice.invoiceTime ? ` · ${selectedInvoice.invoiceTime}` : ''}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                      color: selectedInvoice.balanceDueUsd > 0 ? '#2563eb' : '#059669',
                    }}
                  >
                    {selectedInvoice.balanceDueUsd <= 0
                      ? t('PAID IN FULL')
                      : selectedInvoice.requestedPartialUsd &&
                        selectedInvoice.requestedPartialUsd > 0
                      ? t('PARTIAL PAYMENT TO RECEIVE')
                      : t('AMOUNT TO COLLECT')}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 28,
                      fontWeight: 800,
                      lineHeight: 1.15,
                      color: selectedInvoice.balanceDueUsd > 0 ? '#1d4ed8' : '#059669',
                    }}
                  >
                    {formatUsd(
                      selectedInvoice.balanceDueUsd > 0 ? targetCollectUsd : selectedInvoice.totalUsd
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                    {formatKhr(
                      (selectedInvoice.balanceDueUsd > 0
                        ? targetCollectUsd
                        : selectedInvoice.totalUsd) * DEFAULT_KHR_RATE
                    )}
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div
                className="table-wrap"
                style={{ border: '1px solid var(--border-color)', borderRadius: 12 }}
              >
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ fontSize: 12 }}>{t('Service / Item')}</th>
                      <th style={{ textAlign: 'center', fontSize: 12 }}>{t('Qty')}</th>
                      <th style={{ textAlign: 'right', fontSize: 12 }}>{t('Amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedInvoice.items.map((item, idx) => {
                      const lineTotal = Math.max(
                        0,
                        item.unitPriceUsd * item.quantity - (item.itemDiscountUsd ?? 0)
                      );
                      return (
                        <tr key={`${item.serviceId}-${idx}`}>
                          <td style={{ fontSize: 13.5 }}>
                            <div style={{ fontWeight: 600 }}>{item.name}</div>
                            {item.note && (
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {item.note}
                              </div>
                            )}
                          </td>
                          <td className="mono" style={{ textAlign: 'center', fontSize: 13.5 }}>
                            {item.quantity}
                          </td>
                          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, fontSize: 13.5 }}>
                            {formatCurrency(lineTotal, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="totals-box" style={{ fontSize: 13.5, gap: 6 }}>
                <div className="total-line">
                  <span>{t('Invoice Total')}</span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {formatUsd(selectedInvoice.totalUsd)} ({formatKhr(selectedInvoice.totalUsd * DEFAULT_KHR_RATE)})
                  </span>
                </div>
                {selectedInvoice.paidUsd > 0 && (
                  <div className="total-line">
                    <span>{t('Already Paid')}</span>
                    <span className="mono" style={{ color: '#059669', fontWeight: 600 }}>
                      -{formatUsd(selectedInvoice.paidUsd)}
                    </span>
                  </div>
                )}
                <div className="total-line">
                  <span>{t('Full Balance Due')}</span>
                  <span className="mono" style={{ fontWeight: 700 }}>
                    {formatUsd(selectedInvoice.balanceDueUsd)} ({formatKhr(selectedInvoice.balanceDueUsd * DEFAULT_KHR_RATE)})
                  </span>
                </div>
              </div>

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
                      <div style={{ display: 'flex', gap: 6 }}>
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
                          {t('Add Split (USD / KHR)')}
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
                            gridTemplateColumns: '1.2fr 88px 1.2fr auto',
                            gap: 8,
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
                        {formatUsd(totalReceivedUsd)} ({formatKhr(totalReceivedUsd * DEFAULT_KHR_RATE)})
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
                            {formatUsd(changeUsd)}
                          </div>
                          <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: '#047857' }}>
                            {formatKhr(changeUsd * DEFAULT_KHR_RATE)}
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
                          {formatUsd(remainingDueAfterUsd)} ({formatKhr(remainingDueAfterUsd * DEFAULT_KHR_RATE)})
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
        size="md"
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
          <div className="invoice-doc">
            <div className="invoice-doc-header">
              <div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 700 }}>
                  Refine Aesthetics
                </div>
                <div style={{ fontSize: 11.5, opacity: 0.85 }}>Official POS Receipt</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontWeight: 600 }}>{receiptTx.receiptNumber}</div>
                <div className="mono" style={{ fontSize: 11.5, opacity: 0.85 }}>
                  {formatDateDdMmYyyy(receiptTx.createdAt.slice(0, 10))}
                </div>
              </div>
            </div>
            <div className="invoice-doc-body">
              <div><strong>Patient:</strong> {receiptTx.patientName}</div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {receiptTx.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.name}</td>
                      <td className="mono">{item.quantity}</td>
                      <td className="mono">{formatUsd(item.unitPriceUsd)}</td>
                      <td className="mono">{formatUsd(item.unitPriceUsd * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
                <div>
                  <div>Total: <strong className="mono">{formatUsd(receiptTx.totalUsd)}</strong></div>
                  <div className="mono" style={{ fontSize: 12, color: '#64748b' }}>
                    {formatKhr(receiptTx.totalUsd * DEFAULT_KHR_RATE)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div>Paid: <strong className="mono">{formatUsd(receiptTx.paidUsd)}</strong></div>
                  <div>Due: <strong className="mono">{formatUsd(receiptTx.balanceDueUsd)}</strong></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
