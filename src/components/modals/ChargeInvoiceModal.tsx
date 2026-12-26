import { Package, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { services } from '../../services';
import type {
  InventoryItem,
  Patient,
  PaymentMethod,
  PosLineItem,
  ServiceItem,
  StaffMember,
} from '../../types/clinic';
import {
  DEFAULT_KHR_RATE,
  formatKhr,
  formatUsd,
  getTodayIso,
  type CurrencyCode,
} from '../../utils/format';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';

interface LineDraft {
  uid: string;
  serviceId: string;
  description: string;
  category: string;
  commType: '%' | '$';
  commValue: number;
  note: string;
  qty: number;
  unitPriceUsd: number;
  discType: '$' | '%';
  discValue: number;
}

interface ChargeInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  staff: StaffMember[];
  catalog: ServiceItem[];
  receivedByName: string;
  onSaved: (message: string) => void;
}

function nowTimeHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ChargeInvoiceModal({
  open,
  onClose,
  patient,
  staff,
  catalog,
  receivedByName,
  onSaved,
}: ChargeInvoiceModalProps) {
  const [invoiceDate, setInvoiceDate] = useState(getTodayIso());
  const [invoiceTime, setInvoiceTime] = useState(nowTimeHm());
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [isPackage, setIsPackage] = useState(false);

  const [lines, setLines] = useState<LineDraft[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [defaultCommPct, setDefaultCommPct] = useState(0);

  const [globalDiscType, setGlobalDiscType] = useState<'$' | '%'>('$');
  const [globalDiscVal, setGlobalDiscVal] = useState(0);
  const [taxType, setTaxType] = useState<'%' | '$'>('%');
  const [taxVal, setTaxVal] = useState(0);

  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full');
  const [partialAmt, setPartialAmt] = useState('0');

  // Nested POS Items modal
  const [posOpen, setPosOpen] = useState(false);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [posSearch, setPosSearch] = useState('');
  const [posCat, setPosCat] = useState('');

  useEffect(() => {
    if (!open) return;
    setInvoiceDate(getTodayIso());
    setInvoiceTime(nowTimeHm());
    setCurrency('USD');
    setIsPackage(Boolean(patient?.isPackageMember));
    const docId = patient?.assignedSpecialistId ?? '';
    setDoctorId(docId);
    const doc = staff.find((s) => s.id === docId);
    setDefaultCommPct(doc ? Math.round(doc.commissionRate * 100) : 0);
    setLines([
      {
        uid: `ln-${Date.now()}`,
        serviceId: '',
        description: '',
        category: 'treatment',
        commType: '%',
        commValue: 0,
        note: '',
        qty: 1,
        unitPriceUsd: 0,
        discType: '$',
        discValue: 0,
      },
    ]);
    setGlobalDiscVal(0);
    setTaxVal(0);
    setPayMethod('cash');
    setPayMode('full');
    setPartialAmt('0');
    services.inventory.listAll().then(setInventory);
  }, [open, patient, staff]);

  const inventoryCategories = useMemo(
    () =>
      Array.from(
        new Set(inventory.map((i) => i.category).filter((c): c is string => Boolean(c)))
      ).sort(),
    [inventory]
  );

  const filteredPosItems = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return inventory.filter((i) => {
      if (posCat && i.category !== posCat) return false;
      if (!q) return true;
      return i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q);
    });
  }, [inventory, posSearch, posCat]);

  const lineNet = (ln: LineDraft) => {
    const gross = ln.qty * ln.unitPriceUsd;
    const disc = ln.discType === '%' ? (gross * ln.discValue) / 100 : ln.discValue;
    return Math.max(0, gross - disc);
  };

  const subtotalUsd = useMemo(
    () => lines.reduce((s, ln) => s + lineNet(ln), 0),
    [lines]
  );

  const globalDiscUsd =
    globalDiscType === '%' ? (subtotalUsd * globalDiscVal) / 100 : globalDiscVal;
  const afterDiscUsd = Math.max(0, subtotalUsd - globalDiscUsd);
  const taxUsd = taxType === '%' ? (afterDiscUsd * taxVal) / 100 : taxVal;
  const finalTotalUsd = Math.max(0, Number((afterDiscUsd + taxUsd).toFixed(2)));

  const totalCommissionUsd = useMemo(() => {
    return lines.reduce((sum, ln) => {
      const net = lineNet(ln);
      if (ln.commValue > 0) {
        return sum + (ln.commType === '%' ? (net * ln.commValue) / 100 : ln.commValue);
      }
      return sum + (net * defaultCommPct) / 100;
    }, 0);
  }, [lines, defaultCommPct]);

  const addBlankLine = () => {
    setLines((prev) => [
      ...prev,
      {
        uid: `ln-${Date.now()}-${Math.random()}`,
        serviceId: '',
        description: '',
        category: 'treatment',
        commType: '%',
        commValue: 0,
        note: '',
        qty: 1,
        unitPriceUsd: 0,
        discType: '$',
        discValue: 0,
      },
    ]);
  };

  const addPosItem = (item: InventoryItem) => {
    const price = item.retailPriceUsd ?? item.unitCostUsd;
    setLines((prev) => {
      const cleaned =
        prev.length === 1 && !prev[0].description && prev[0].unitPriceUsd === 0 ? [] : prev;
      return [
        ...cleaned,
        {
          uid: `pos-${Date.now()}-${Math.random()}`,
          serviceId: item.id,
          description: item.name,
          category: 'product',
          commType: '%',
          commValue: 0,
          note: item.sku,
          qty: 1,
          unitPriceUsd: price,
          discType: '$',
          discValue: 0,
        },
      ];
    });
    setPosOpen(false);
  };

  const handleSubmit = async (saveOnly: boolean) => {
    if (!patient || finalTotalUsd <= 0) return;
    const validLines = lines.filter((l) => l.description.trim() && l.qty > 0);
    if (validLines.length === 0) return;

    const posItems: PosLineItem[] = validLines.map((l) => ({
      serviceId: l.serviceId || `custom-${l.uid}`,
      name: l.description,
      category: l.category,
      quantity: l.qty,
      unitPriceUsd: l.unitPriceUsd,
      itemDiscountUsd:
        l.discType === '%'
          ? (l.qty * l.unitPriceUsd * l.discValue) / 100
          : l.discValue,
      note: l.note || undefined,
    }));

    const paidAmount = saveOnly
      ? 0
      : payMode === 'full'
      ? finalTotalUsd
      : Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0));

    const tx = await services.pos.createCheckout({
      patientId: patient.id,
      patientName: patient.name,
      currency,
      items: posItems,
      subtotalUsd,
      discountUsd: globalDiscUsd,
      taxUsd,
      totalUsd: finalTotalUsd,
      payments:
        paidAmount > 0
          ? [
              {
                method: payMethod,
                amountUsd: paidAmount,
                date: invoiceDate,
                receivedBy: receivedByName,
              },
            ]
          : [],
      commissionStaffId: doctorId || undefined,
      commissionUsd: Number(totalCommissionUsd.toFixed(2)),
      receivedBy: paidAmount > 0 ? receivedByName : undefined,
      invoiceDate,
      invoiceTime,
    });

    onClose();
    onSaved(
      saveOnly
        ? `Saved pending invoice ${tx.receiptNumber}`
        : `Invoice ${tx.receiptNumber} completed (${formatUsd(paidAmount)} paid)`
    );
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Create Charge / Invoice"
        subtitle="Record services and POS items."
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-lg" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-lg btn-pink"
              disabled={finalTotalUsd <= 0}
              onClick={() => void handleSubmit(true)}
            >
              Save Invoice Only
            </button>
            <button
              type="button"
              className="btn btn-lg btn-emerald"
              disabled={finalTotalUsd <= 0}
              onClick={() => void handleSubmit(false)}
            >
              Pay &amp; Complete
            </button>
          </>
        }
      >
        {/* Header Row (4 cols) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 12,
          }}
        >
          <div className="form-group">
            <label>Patient *</label>
            <input
              className="input"
              readOnly
              value={patient ? `${patient.name} (${patient.code})` : ''}
            />
          </div>
          <div className="form-group">
            <label>Invoice Date *</label>
            <DatePicker value={invoiceDate} onChange={setInvoiceDate} />
          </div>
          <div className="form-group">
            <label>Invoice Time *</label>
            <input
              type="time"
              className="input mono"
              value={invoiceTime}
              onChange={(e) => setInvoiceTime(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Currency *</label>
            <select
              className="select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              <option value="USD">USD ($)</option>
              <option value="KHR">KHR (Riel)</option>
            </select>
          </div>
        </div>

        {/* Services / Items Toolbar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingTop: 4,
          }}
        >
          <label className="pkg-toggle-pill">
            <input
              type="checkbox"
              checked={isPackage}
              onChange={(e) => setIsPackage(e.target.checked)}
            />
            Package
          </label>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn"
              style={{
                color: 'var(--lapeau-primary)',
                borderColor: 'rgba(224, 108, 156, 0.35)',
              }}
              onClick={() => setPosOpen(true)}
            >
              <ShoppingCart size={14} />
              POS Items
            </button>
            <button
              type="button"
              className="btn"
              style={{
                color: 'var(--lapeau-primary)',
                borderColor: 'rgba(224, 108, 156, 0.35)',
              }}
              onClick={addBlankLine}
            >
              <Plus size={14} />
              Add Service
            </button>
          </div>
        </div>

        {/* Line-Items Table */}
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Commission</th>
                <th>Note</th>
                <th style={{ width: 70 }}>Qty</th>
                <th style={{ width: 100 }}>Unit Price</th>
                <th style={{ width: 130 }}>Item Discount</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ width: 42 }} />
              </tr>
            </thead>
            <tbody>
              {lines.map((ln) => (
                <tr key={ln.uid}>
                  <td>
                    <select
                      className="select"
                      value={ln.serviceId}
                      onChange={(e) => {
                        const srv = catalog.find((c) => c.id === e.target.value);
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid
                              ? {
                                  ...x,
                                  serviceId: srv?.id ?? '',
                                  description: srv?.name ?? '',
                                  category: srv?.category ?? 'treatment',
                                  unitPriceUsd: srv?.priceUsd ?? 0,
                                }
                              : x
                          )
                        );
                      }}
                    >
                      <option value="">-- Select Service --</option>
                      {catalog.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (${c.priceUsd})
                        </option>
                      ))}
                      {ln.serviceId && !catalog.some((c) => c.id === ln.serviceId) && (
                        <option value={ln.serviceId}>{ln.description}</option>
                      )}
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <select
                        className="select"
                        style={{ width: 52, padding: '0 4px' }}
                        value={ln.commType}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.uid === ln.uid
                                ? { ...x, commType: e.target.value as '%' | '$' }
                                : x
                            )
                          )
                        }
                      >
                        <option value="%">%</option>
                        <option value="$">$</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        className="input mono"
                        style={{ width: 62 }}
                        placeholder="Auto"
                        value={ln.commValue || ''}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.uid === ln.uid
                                ? { ...x, commValue: Number(e.target.value) || 0 }
                                : x
                            )
                          )
                        }
                      />
                    </div>
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ width: 88 }}
                      placeholder="Note"
                      value={ln.note}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid ? { ...x, note: e.target.value } : x
                          )
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      className="input mono"
                      value={ln.qty}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid
                              ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) }
                              : x
                          )
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input mono"
                      value={ln.unitPriceUsd}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid
                              ? { ...x, unitPriceUsd: Number(e.target.value) || 0 }
                              : x
                          )
                        )
                      }
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <select
                        className="select"
                        style={{ width: 52, padding: '0 4px' }}
                        value={ln.discType}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.uid === ln.uid
                                ? { ...x, discType: e.target.value as '$' | '%' }
                                : x
                            )
                          )
                        }
                      >
                        <option value="$">$</option>
                        <option value="%">%</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        className="input mono"
                        value={ln.discValue || ''}
                        placeholder="0"
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.uid === ln.uid
                                ? { ...x, discValue: Number(e.target.value) || 0 }
                                : x
                            )
                          )
                        }
                      />
                    </div>
                  </td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                    {formatUsd(lineNet(ln))}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-icon-circle red"
                      disabled={lines.length === 1}
                      onClick={() =>
                        setLines((prev) => prev.filter((x) => x.uid !== ln.uid))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Doctor & Totals Section */}
        <div className="form-grid-2">
          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-group">
              <label>Select Doctor *</label>
              <select
                className="select"
                value={doctorId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDoctorId(id);
                  const found = staff.find((s) => s.id === id);
                  setDefaultCommPct(found ? Math.round(found.commissionRate * 100) : 0);
                }}
              >
                <option value="">-- Select Doctor --</option>
                {staff
                  .filter((s) => s.role === 'doctor' || s.role === 'nurse')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({Math.round(s.commissionRate * 100)}%)
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>Default Comm (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input mono"
                  value={defaultCommPct}
                  onChange={(e) => setDefaultCommPct(Number(e.target.value) || 0)}
                />
              </div>
              <div className="form-group">
                <label>Commission Amount</label>
                <input
                  className="input mono"
                  readOnly
                  value={formatUsd(totalCommissionUsd)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label>Payment Method</label>
                <select
                  className="select"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  <option value="cash">Cash</option>
                  <option value="aba">ABA</option>
                  <option value="acleda">ACLEDA</option>
                  <option value="wing">Wing</option>
                </select>
              </div>
              <div className="form-group">
                <label>Payment Mode</label>
                <div style={{ display: 'flex', gap: 10, height: 38, alignItems: 'center' }}>
                  <label className="checkbox-row">
                    <input
                      type="radio"
                      checked={payMode === 'full'}
                      onChange={() => setPayMode('full')}
                    />
                    Full
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="radio"
                      checked={payMode === 'partial'}
                      onChange={() => setPayMode('partial')}
                    />
                    Partial
                  </label>
                </div>
              </div>
            </div>

            {payMode === 'partial' && (
              <div className="form-group">
                <label>Amount Received ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={finalTotalUsd}
                  className="input mono"
                  value={partialAmt}
                  onChange={(e) => setPartialAmt(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span>Subtotal</span>
              <strong className="mono">{formatUsd(subtotalUsd)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13 }}>Global Discount</span>
              <div style={{ display: 'flex', gap: 4, width: 150 }}>
                <select
                  className="select"
                  style={{ width: 52, padding: '0 4px' }}
                  value={globalDiscType}
                  onChange={(e) => setGlobalDiscType(e.target.value as '$' | '%')}
                >
                  <option value="$">$</option>
                  <option value="%">%</option>
                </select>
                <input
                  type="number"
                  min="0"
                  className="input mono"
                  value={globalDiscVal || ''}
                  placeholder="0"
                  onChange={(e) => setGlobalDiscVal(Number(e.target.value) || 0)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13 }}>Tax</span>
              <div style={{ display: 'flex', gap: 4, width: 150 }}>
                <select
                  className="select"
                  style={{ width: 52, padding: '0 4px' }}
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as '%' | '$')}
                >
                  <option value="%">%</option>
                  <option value="$">$</option>
                </select>
                <input
                  type="number"
                  min="0"
                  className="input mono"
                  value={taxVal || ''}
                  placeholder="0"
                  onChange={(e) => setTaxVal(Number(e.target.value) || 0)}
                />
              </div>
            </div>

            <div
              style={{
                marginTop: 'auto',
                background: '#26222a',
                color: '#ffffff',
                borderRadius: 14,
                padding: '14px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Final Total</div>
                <div style={{ fontSize: 11, opacity: 0.75 }}>
                  Sum minus discounts &amp; plus tax
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: 22, fontWeight: 800 }}>
                  {formatUsd(finalTotalUsd)}
                </div>
                {currency === 'KHR' && (
                  <div className="mono" style={{ fontSize: 12, opacity: 0.85 }}>
                    {formatKhr(finalTotalUsd * DEFAULT_KHR_RATE)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Nested Point of Sale Items Modal */}
      <Modal
        open={posOpen}
        onClose={() => setPosOpen(false)}
        title="Point of Sale Items"
        subtitle="Select items to add to invoice"
        size="lg"
        footer={
          <button type="button" className="btn" onClick={() => setPosOpen(false)}>
            Close POS
          </button>
        }
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ width: 180 }}
            value={posCat}
            onChange={(e) => setPosCat(e.target.value)}
          >
            <option value="">All Categories</option>
            {inventoryCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="search-box" style={{ maxWidth: 280 }}>
            <Search size={14} />
            <input
              className="search-input"
              placeholder="Search inventory..."
              value={posSearch}
              onChange={(e) => setPosSearch(e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
            gap: 12,
          }}
        >
          {filteredPosItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="card"
              onClick={() => addPosItem(item)}
              style={{
                padding: 12,
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Package size={18} style={{ color: 'var(--lapeau-primary)' }} />
                {item.category && (
                  <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                    {item.category}
                  </span>
                )}
              </div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{item.name}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto' }}>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  Stock: {item.stockQty}
                </span>
                <strong className="mono" style={{ color: 'var(--action-blue)' }}>
                  {formatUsd(item.retailPriceUsd ?? item.unitCostUsd)}
                </strong>
              </div>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}
