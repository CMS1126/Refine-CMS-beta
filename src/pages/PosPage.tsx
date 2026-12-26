import {
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { services } from '../services';
import type {
  Patient,
  PaymentMethod,
  PaymentSplit,
  PosLineItem,
  PosTransaction,
  ServiceCategory,
  ServiceItem,
  StaffMember,
} from '../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatCurrency,
  formatDateDdMmYyyy,
  formatKhr,
  formatUsd,
} from '../utils/format';
import type { CurrencyCode } from '../utils/format';
import './PosPage.css';

export function PosPage() {
  const [searchParams] = useSearchParams();
  const chargePatientId = searchParams.get('charge') ?? '';

  const [tab, setTab] = useState<'checkout' | 'invoices'>(
    chargePatientId ? 'checkout' : 'invoices'
  );
  const [catalog, setCatalog] = useState<ServiceItem[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invoices, setInvoices] = useState<PosTransaction[]>([]);

  // Catalog filters
  const [catSearch, setCatSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ServiceCategory>('all');

  // Cart state
  const [selectedPatientId, setSelectedPatientId] = useState(chargePatientId);
  const [walkInName, setWalkInName] = useState('Walk-in Patient');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [cart, setCart] = useState<PosLineItem[]>([]);
  const [discountUsd, setDiscountUsd] = useState('0');
  const [commissionStaffId, setCommissionStaffId] = useState('');
  const [splits, setSplits] = useState<PaymentSplit[]>([
    { method: 'cash', amountUsd: 0 },
  ]);

  // Invoices filter
  const [invSearch, setInvSearch] = useState('');
  const [invStatus, setInvStatus] = useState<'all' | 'paid' | 'partial'>('all');

  // Receipt modal
  const [receiptTx, setReceiptTx] = useState<PosTransaction | null>(null);

  const loadData = useCallback(async () => {
    const [catList, patList, stfList, invList] = await Promise.all([
      services.catalog.listActive(),
      services.patients.listOverview(),
      services.staff.listActive(),
      services.pos.listAll(),
    ]);
    setCatalog(catList);
    setPatients(patList.map((p) => p.patient));
    setStaff(stfList);
    setInvoices(invList);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const staffMap = useMemo(
    () => Object.fromEntries(staff.map((s) => [s.id, s])),
    [staff]
  );

  const filteredCatalog = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return catalog.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q);
    });
  }, [catalog, catSearch, catFilter]);

  const subtotalUsd = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPriceUsd * item.quantity, 0),
    [cart]
  );
  const parsedDiscount = Math.max(0, Number(discountUsd) || 0);
  const totalUsd = Math.max(0, Number((subtotalUsd - parsedDiscount).toFixed(2)));
  const commissionRate = commissionStaffId
    ? staffMap[commissionStaffId]?.commissionRate ?? 0
    : 0;
  const commissionUsd = Number((totalUsd * commissionRate).toFixed(2));

  const paidTotalUsd = useMemo(
    () => splits.reduce((sum, s) => sum + (Number(s.amountUsd) || 0), 0),
    [splits]
  );

  const addToCart = (item: ServiceItem) => {
    setCart((prev) => {
      const existing = prev.find((p) => p.serviceId === item.id);
      const next = existing
        ? prev.map((p) =>
            p.serviceId === item.id ? { ...p, quantity: p.quantity + 1 } : p
          )
        : [
            ...prev,
            {
              serviceId: item.id,
              name: item.name,
              category: item.category,
              quantity: 1,
              unitPriceUsd: item.priceUsd,
            },
          ];
      const nextSubtotal = next.reduce(
        (s, x) => s + x.unitPriceUsd * x.quantity,
        0
      );
      const nextTotal = Math.max(0, nextSubtotal - parsedDiscount);
      if (splits.length === 1) {
        setSplits([{ ...splits[0], amountUsd: nextTotal }]);
      }
      return next;
    });
  };

  const updateQty = (serviceId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.serviceId === serviceId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const selectedPat = patients.find((p) => p.id === selectedPatientId);
    const tx = await services.pos.createCheckout({
      patientId: selectedPat?.id,
      patientName: selectedPat ? selectedPat.name : walkInName.trim() || 'Walk-in Patient',
      currency,
      items: cart,
      subtotalUsd,
      discountUsd: parsedDiscount,
      totalUsd,
      payments: splits.filter((s) => s.amountUsd > 0),
      commissionStaffId: commissionStaffId || undefined,
      commissionUsd: commissionStaffId ? commissionUsd : undefined,
    });
    setCart([]);
    setDiscountUsd('0');
    setSplits([{ method: 'cash', amountUsd: 0 }]);
    setReceiptTx(tx);
    await loadData();
  };

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invStatus === 'paid' && inv.balanceDueUsd > 0) return false;
      if (invStatus === 'partial' && inv.balanceDueUsd <= 0) return false;
      if (!q) return true;
      return (
        inv.receiptNumber.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q)
      );
    });
  }, [invoices, invSearch, invStatus]);

  return (
    <div className="pos-page">
      <div className="toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${tab === 'checkout' ? 'active' : ''}`}
            onClick={() => setTab('checkout')}
          >
            New Checkout (POS)
          </button>
          <button
            type="button"
            className={`segmented-btn ${tab === 'invoices' ? 'active' : ''}`}
            onClick={() => setTab('invoices')}
          >
            Invoices Directory ({invoices.length})
          </button>
        </div>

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

      {/* TAB 1: POS CHECKOUT */}
      {tab === 'checkout' && (
        <div className="pos-layout">
          {/* Catalog */}
          <section className="card">
            <div className="card-header">
              <div className="search-box" style={{ maxWidth: 260 }}>
                <Search size={14} />
                <input
                  className="search-input"
                  placeholder="Search treatments or products…"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                />
              </div>
              <div className="segmented">
                {(['all', 'treatment', 'package', 'product'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`segmented-btn ${
                        catFilter === cat ? 'active' : ''
                      }`}
                      onClick={() => setCatFilter(cat)}
                    >
                      {cat === 'all'
                        ? 'All'
                        : cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="card-body">
              <div className="catalog-grid">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="catalog-item-btn"
                    onClick={() => addToCart(item)}
                  >
                    <span className="catalog-item-name">{item.name}</span>
                    <div className="catalog-item-meta">
                      <span className="badge badge-neutral">
                        {item.category}
                      </span>
                      <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>
                        {formatCurrency(item.priceUsd, currency)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Checkout Cart */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Checkout Cart</h2>
              <span className="badge badge-teal mono">{cart.length} items</span>
            </div>

            <div className="card-body cart-panel">
              <div className="form-group">
                <label>Patient</label>
                <select
                  className="select"
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                >
                  <option value="">Walk-in Patient</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              {!selectedPatientId && (
                <div className="form-group">
                  <label>Walk-in Name</label>
                  <input
                    className="input"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                  />
                </div>
              )}

              <div className="cart-items">
                {cart.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
                    Click a treatment or product on the left to add it to the cart.
                  </div>
                ) : (
                  cart.map((item) => (
                    <div key={item.serviceId} className="cart-item-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{item.name}</div>
                        <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {formatCurrency(item.unitPriceUsd, currency)} each
                        </div>
                      </div>
                      <div className="qty-controls">
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          onClick={() => updateQty(item.serviceId, -1)}
                        >
                          <Minus size={12} />
                        </button>
                        <span className="mono" style={{ minWidth: 20, textAlign: 'center' }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          onClick={() => updateQty(item.serviceId, 1)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label>Discount (USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input mono"
                    value={discountUsd}
                    onChange={(e) => setDiscountUsd(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Staff Commission Tag</label>
                  <select
                    className="select"
                    value={commissionStaffId}
                    onChange={(e) => setCommissionStaffId(e.target.value)}
                  >
                    <option value="">None</option>
                    {staff
                      .filter((s) => s.commissionRate > 0)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({Math.round(s.commissionRate * 100)}%)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Split Payments */}
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label>Split Payment (USD)</label>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setSplits((prev) => [
                        ...prev,
                        { method: 'aba', amountUsd: Math.max(0, totalUsd - paidTotalUsd) },
                      ])
                    }
                  >
                    + Add Split
                  </button>
                </div>
                {splits.map((sp, idx) => (
                  <div key={idx} className="split-row">
                    <select
                      className="select"
                      value={sp.method}
                      onChange={(e) =>
                        setSplits((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, method: e.target.value as PaymentMethod }
                              : x
                          )
                        )
                      }
                    >
                      <option value="cash">Cash</option>
                      <option value="aba">ABA Transfer</option>
                      <option value="acleda">ACLEDA</option>
                      <option value="wing">Wing</option>
                      <option value="card">Card</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="input mono"
                      value={sp.amountUsd}
                      onChange={(e) =>
                        setSplits((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, amountUsd: Number(e.target.value) || 0 }
                              : x
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      disabled={splits.length <= 1}
                      onClick={() =>
                        setSplits((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="totals-box">
                <div className="total-line">
                  <span>Subtotal</span>
                  <span className="mono">{formatUsd(subtotalUsd)}</span>
                </div>
                <div className="total-line">
                  <span>Discount</span>
                  <span className="mono">-{formatUsd(parsedDiscount)}</span>
                </div>
                {commissionStaffId && (
                  <div className="total-line" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    <span>Commission ({staffMap[commissionStaffId]?.name})</span>
                    <span className="mono">{formatUsd(commissionUsd)}</span>
                  </div>
                )}
                <div className="total-line grand">
                  <span>Total</span>
                  <span className="mono">
                    {formatUsd(totalUsd)} ({formatKhr(totalUsd * DEFAULT_KHR_RATE)})
                  </span>
                </div>
                <div className="total-line" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  <span>Paid: {formatUsd(paidTotalUsd)}</span>
                  <span>
                    Balance Due: {formatUsd(Math.max(0, totalUsd - paidTotalUsd))}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-blue"
                style={{ height: 38 }}
                disabled={cart.length === 0}
                onClick={handleCheckout}
              >
                <CheckCircle2 size={15} />
                Complete Checkout &amp; Issue Receipt
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: INVOICES DIRECTORY */}
      {tab === 'invoices' && (
        <div className="card">
          <div className="card-header">
            <div className="search-box" style={{ maxWidth: 280 }}>
              <Search size={14} />
              <input
                className="search-input"
                placeholder="Search invoice # or patient…"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
              />
            </div>
            <div className="segmented">
              {(['all', 'paid', 'partial'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`segmented-btn ${invStatus === s ? 'active' : ''}`}
                  onClick={() => setInvStatus(s)}
                >
                  {s === 'all' ? 'All' : s === 'paid' ? 'Paid' : 'Partial / Due'}
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Patient</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Balance Due</th>
                  <th>Commission</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="mono">
                      <div>{inv.receiptNumber}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {formatDateDdMmYyyy(inv.createdAt.slice(0, 10))}
                      </div>
                    </td>
                    <td>{inv.patientName}</td>
                    <td className="mono">{formatUsd(inv.totalUsd)}</td>
                    <td className="mono">{formatUsd(inv.paidUsd)}</td>
                    <td className="mono">{formatUsd(inv.balanceDueUsd)}</td>
                    <td className="mono">
                      {inv.commissionUsd ? formatUsd(inv.commissionUsd) : '—'}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          inv.balanceDueUsd > 0
                            ? 'badge-warning'
                            : 'badge-success'
                        }`}
                      >
                        {inv.balanceDueUsd > 0 ? 'PARTIAL' : 'PAID'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setReceiptTx(inv)}
                      >
                        <Printer size={12} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
