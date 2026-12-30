import { Package, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { services } from '../../services';
import type {
  InventoryItem,
  Patient,
  PaymentMethod,
  PosLineItem,
  PosTransaction,
  ServiceItem,
  StaffMember,
} from '../../types/clinic';
import {
  computeDiscountForPrice,
  formatDiscountBadgeSummary,
  formatInventoryDiscountBadgeSummary,
  getEffectiveDiscountForSession,
  getMatchingBonusRewardsForService,
  getNormalizedInventoryDiscount,
} from '../../utils/discounts';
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
  selectedSessions?: number;
  bonusSessions?: number;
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
  editingInvoice?: PosTransaction | null;
  staff: StaffMember[];
  catalog: ServiceItem[];
  receivedByName: string;
  onSaved: (message: string) => void;
}

interface ChargeDraft {
  invoiceDate: string;
  invoiceTime: string;
  currency: CurrencyCode;
  isPackage: boolean;
  lines: LineDraft[];
  doctorId: string;
  defaultCommPct: number;
  globalDiscType: '$' | '%';
  globalDiscVal: number;
  taxType: '%' | '$';
  taxVal: number;
  payMethod: PaymentMethod;
  payMode: 'full' | 'partial';
  partialAmt: string;
}

const draftKey = (patientId: string) => `refine_charge_draft_${patientId}`;

function nowTimeHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ChargeInvoiceModal({
  open,
  onClose,
  patient,
  editingInvoice = null,
  staff,
  catalog,
  receivedByName,
  onSaved,
}: ChargeInvoiceModalProps) {
  const { t } = useLanguage();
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
  const [draftLoaded, setDraftLoaded] = useState(false);

  // Nested POS Items modal
  const [posOpen, setPosOpen] = useState(false);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [posSearch, setPosSearch] = useState('');
  const [posCat, setPosCat] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingInvoice) {
      setInvoiceDate(editingInvoice.createdAt.slice(0, 10));
      setInvoiceTime(editingInvoice.invoiceTime ?? nowTimeHm());
      setCurrency(editingInvoice.currency);
      setIsPackage(Boolean(patient?.isPackageMember));
      const docId = editingInvoice.commissionStaffId ?? patient?.assignedSpecialistId ?? '';
      setDoctorId(docId);
      const doc = staff.find((s) => s.id === docId);
      setDefaultCommPct(doc ? Math.round(doc.commissionRate * 100) : 0);
      setGlobalDiscType('$');
      setGlobalDiscVal(editingInvoice.discountUsd ?? 0);
      setTaxType('$');
      setTaxVal(editingInvoice.taxUsd ?? 0);
      setLines(
        editingInvoice.items.length > 0
          ? editingInvoice.items.map((item, idx) => ({
            uid: `ed-${Date.now()}-${idx}`,
            serviceId: item.serviceId,
            description: item.name,
            selectedSessions: item.purchasedSessions ?? item.sessions,
            category: item.category,
            commType: '%',
            commValue: 0,
            note: item.note ?? '',
            qty: item.quantity,
            unitPriceUsd: item.unitPriceUsd,
            discType: '$',
            discValue: item.itemDiscountUsd ?? 0,
          }))
          : [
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
          ]
      );
      setGlobalDiscType('$');
      setGlobalDiscVal(editingInvoice.discountUsd);
      setTaxType('$');
      setTaxVal(editingInvoice.taxUsd ?? 0);
      setPayMethod('cash');
      if (editingInvoice.requestedPartialUsd && editingInvoice.requestedPartialUsd > 0) {
        setPayMode('partial');
        setPartialAmt(String(editingInvoice.requestedPartialUsd));
      } else {
        setPayMode('full');
        setPartialAmt('0');
      }
      services.inventory.listAll().then(setInventory);
      return;
    }

    if (patient) {
      try {
        const raw = localStorage.getItem(draftKey(patient.id));
        if (raw) {
          const d = JSON.parse(raw) as ChargeDraft;
          setInvoiceDate(d.invoiceDate || getTodayIso());
          setInvoiceTime(d.invoiceTime || nowTimeHm());
          setCurrency(d.currency || 'USD');
          setIsPackage(Boolean(d.isPackage));
          setDoctorId(d.doctorId ?? (patient.assignedSpecialistId ?? ''));
          setDefaultCommPct(d.defaultCommPct ?? 0);
          setLines(
            d.lines && d.lines.length > 0
              ? d.lines
              : [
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
              ]
          );
          setGlobalDiscType(d.globalDiscType || '$');
          setGlobalDiscVal(d.globalDiscVal ?? 0);
          setTaxType(d.taxType || '%');
          setTaxVal(d.taxVal ?? 0);
          setPayMethod(d.payMethod || 'cash');
          setPayMode(d.payMode || 'full');
          setPartialAmt(d.partialAmt ?? '0');
          setDraftLoaded(true);
          services.inventory.listAll().then(setInventory);
          return;
        }
      } catch {
        // Ignore malformed draft
      }
    }

    setDraftLoaded(false);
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
    setGlobalDiscType('$');
    setGlobalDiscVal(0);
    setTaxType('%');
    setTaxVal(0);
    setPayMethod('cash');
    setPayMode('full');
    setPartialAmt('0');
    services.inventory.listAll().then(setInventory);
  }, [open, patient, staff, editingInvoice]);

  useEffect(() => {
    if (!open || !patient || editingInvoice) return;
    const hasContent =
      lines.some((l) => l.description.trim() || l.unitPriceUsd > 0 || l.note.trim()) ||
      globalDiscVal > 0 ||
      taxVal > 0;
    try {
      if (hasContent) {
        const draft: ChargeDraft = {
          invoiceDate,
          invoiceTime,
          currency,
          isPackage,
          lines,
          doctorId,
          defaultCommPct,
          globalDiscType,
          globalDiscVal,
          taxType,
          taxVal,
          payMethod,
          payMode,
          partialAmt,
        };
        localStorage.setItem(draftKey(patient.id), JSON.stringify(draft));
        setDraftLoaded(true);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [
    open,
    patient,
    editingInvoice,
    invoiceDate,
    invoiceTime,
    currency,
    isPackage,
    lines,
    doctorId,
    defaultCommPct,
    globalDiscType,
    globalDiscVal,
    taxType,
    taxVal,
    payMethod,
    payMode,
    partialAmt,
  ]);

  const clearDraft = () => {
    if (!patient) return;
    try {
      localStorage.removeItem(draftKey(patient.id));
    } catch {
      // Ignore
    }
    setDraftLoaded(false);
    setInvoiceDate(getTodayIso());
    setInvoiceTime(nowTimeHm());
    setCurrency('USD');
    setIsPackage(Boolean(patient.isPackageMember));
    const docId = patient.assignedSpecialistId ?? '';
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
    setGlobalDiscType('$');
    setGlobalDiscVal(0);
    setTaxType('%');
    setTaxVal(0);
    setPayMethod('cash');
    setPayMode('full');
    setPartialAmt('0');
  };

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
      return (
        i.name.toLowerCase().includes(q) ||
        (i.brandName ?? '').toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q)
      );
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
    const invDisc = getNormalizedInventoryDiscount(item);
    const calc = computeDiscountForPrice(invDisc, price, 1, invoiceDate);
    const noteParts = [item.sku];
    if (calc.isActive && invDisc?.title) {
      noteParts.push(invDisc.title);
    }
    setLines((prev) => {
      const cleaned =
        prev.length === 1 && !prev[0].description && prev[0].unitPriceUsd === 0 ? [] : prev;
      return [
        ...cleaned,
        {
          uid: `pos-${Date.now()}-${Math.random()}`,
          serviceId: item.id,
          description: item.brandName?.trim() || item.name,
          category: 'product',
          commType: '%',
          commValue: 0,
          note: noteParts.filter(Boolean).join(' · '),
          qty: 1,
          unitPriceUsd: price,
          discType: calc.isActive ? calc.discType : '$',
          discValue: calc.isActive ? calc.discValue : 0,
        },
      ];
    });
    setPosOpen(false);
  };

  const handleSubmit = async (saveOnly: boolean) => {
    if (!patient || finalTotalUsd <= 0) return;
    const validLines = lines.filter((l) => l.description.trim() && l.qty > 0);
    if (validLines.length === 0) return;

    const posItems: PosLineItem[] = validLines.map((l) => {
      const totalSess =
        (l.selectedSessions ?? (l.bonusSessions ? 1 : 0)) + (l.bonusSessions ?? 0);
      const matchedSrv = catalog.find((s) => s.id === l.serviceId);
      const srvDisc = getEffectiveDiscountForSession(matchedSrv, l.selectedSessions ?? 1);
      const matchedRewards = getMatchingBonusRewardsForService(
        matchedSrv,
        l.selectedSessions ?? 1,
        invoiceDate
      );
      return {
        serviceId: l.serviceId || `custom-${l.uid}`,
        name: l.description,
        category: l.category,
        quantity: l.qty,
        sessions: totalSess > 0 ? totalSess : l.selectedSessions,
        purchasedSessions: l.selectedSessions,
        unitPriceUsd: l.unitPriceUsd,
        itemDiscountUsd:
          l.discType === '%'
            ? (l.qty * l.unitPriceUsd * l.discValue) / 100
            : l.discValue,
        note: l.note || undefined,
        bonusRewards: matchedRewards.length > 0 ? matchedRewards : undefined,
        promoTitle: srvDisc?.title,
      };
    });

    const paidAmount = saveOnly
      ? 0
      : payMode === 'full'
        ? finalTotalUsd
        : Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0));

    const requestedPartialUsd =
      payMode === 'partial'
        ? Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0))
        : undefined;

    const payload = {
      patientId: patient.id,
      patientName: patient.name,
      currency,
      items: posItems,
      subtotalUsd,
      discountUsd: globalDiscUsd,
      taxUsd,
      totalUsd: finalTotalUsd,
      requestedPartialUsd: requestedPartialUsd && requestedPartialUsd > 0 ? requestedPartialUsd : undefined,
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
    };

    const tx = editingInvoice
      ? await services.pos.updateInvoice(editingInvoice.id, payload)
      : await services.pos.createCheckout(payload);

    if (!editingInvoice) {
      try {
        localStorage.removeItem(draftKey(patient.id));
      } catch {
        // Ignore
      }
      setDraftLoaded(false);
    }

    onClose();
    onSaved(
      editingInvoice
        ? saveOnly
          ? `Updated invoice ${tx.receiptNumber}`
          : `Updated & completed invoice ${tx.receiptNumber}`
        : saveOnly
          ? `Saved pending invoice ${tx.receiptNumber}`
          : `Invoice ${tx.receiptNumber} completed (${formatUsd(paidAmount)} paid)`
    );
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          editingInvoice
            ? `Edit Invoice · ${editingInvoice.receiptNumber}`
            : 'Create Charge / Invoice'
        }
        subtitle="Record services and POS items."
        size="xl"
        footer={
          <>
            {!editingInvoice && draftLoaded && (
              <button
                type="button"
                className="btn btn-lg btn-danger-outline"
                style={{ marginRight: 'auto' }}
                onClick={clearDraft}
              >
                {t('Clear Draft')}
              </button>
            )}
            <button type="button" className="btn btn-lg" onClick={onClose}>
              {t('Cancel')}
            </button>
            <button
              type="button"
              className="btn btn-lg btn-pink"
              disabled={finalTotalUsd <= 0}
              onClick={() => void handleSubmit(true)}
            >
              {t('Save Invoice Only')}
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
            <label>{t('Patient *')}</label>
            <input
              className="input"
              readOnly
              value={patient ? `${patient.name} (${patient.code})` : ''}
            />
          </div>
          <div className="form-group">
            <label>{t('Invoice Date *')}</label>
            <DatePicker value={invoiceDate} onChange={setInvoiceDate} />
          </div>
          <div className="form-group">
            <label>{t('Invoice Time *')}</label>
            <input
              type="time"
              className="input mono"
              value={invoiceTime}
              onChange={(e) => setInvoiceTime(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Currency *')}</label>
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
                <th>{t('Description')}</th>
                <th>{t('Note')}</th>
                <th style={{ width: 76 }}>{t('Qty')}</th>
                <th style={{ width: 108 }}>{t('Unit Price')}</th>
                <th style={{ width: 140 }}>{t('Item Discount')}</th>
                <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
                <th style={{ width: 42 }} />
              </tr>
            </thead>
            <tbody>
              {lines.map((ln) => (
                <tr key={ln.uid}>
                  <td>
                    {(() => {
                      const selectedSrv = catalog.find((c) => c.id === ln.serviceId);
                      const tiers =
                        selectedSrv?.sessionTiers && selectedSrv.sessionTiers.length > 1
                          ? selectedSrv.sessionTiers
                          : null;
                      return (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <select
                            className="select"
                            style={{ minWidth: 165 }}
                            value={ln.serviceId}
                            onChange={(e) => {
                              const srv = catalog.find((c) => c.id === e.target.value);
                              const firstTier = srv?.sessionTiers?.[0];
                              const basePrice = firstTier?.priceUsd ?? srv?.priceUsd ?? 0;
                              const sessNum = firstTier?.sessions ?? 1;
                              const disc = getEffectiveDiscountForSession(srv, sessNum);
                              const calc = computeDiscountForPrice(
                                disc,
                                basePrice,
                                sessNum,
                                invoiceDate
                              );
                              const noteParts: string[] = [];
                              if (firstTier) {
                                noteParts.push(
                                  `${firstTier.sessions} ${firstTier.sessions === 1 ? 'Session' : 'Sessions'
                                  }`
                                );
                              }
                              if (calc.bonusSessions > 0) {
                                noteParts.push(`+${calc.bonusSessions} Free`);
                              }
                              const matchedRew = getMatchingBonusRewardsForService(srv, sessNum, invoiceDate);
                              if (matchedRew.length > 0) {
                                noteParts.push(
                                  `Free: ${matchedRew
                                    .map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`)
                                    .join(', ')}`
                                );
                              } else if (calc.isActive && disc?.title) {
                                noteParts.push(disc.title);
                              }
                              setLines((prev) =>
                                prev.map((x) =>
                                  x.uid === ln.uid
                                    ? {
                                      ...x,
                                      serviceId: srv?.id ?? '',
                                      description: srv?.name ?? '',
                                      selectedSessions: firstTier?.sessions,
                                      bonusSessions: calc.bonusSessions || undefined,
                                      note: noteParts.length > 0 ? noteParts.join(' · ') : '',
                                      category: srv?.category ?? 'treatment',
                                      unitPriceUsd: basePrice,
                                      discType: calc.isActive ? calc.discType : '$',
                                      discValue: calc.isActive ? calc.discValue : 0,
                                    }
                                    : x
                                )
                              );
                            }}
                          >
                            <option value="">{t('-- Select Service --')}</option>
                            {catalog.map((c) => {
                              const badge = formatDiscountBadgeSummary(c);
                              return (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                  {badge.status === 'active' ? ` [${badge.summary}]` : ''}
                                </option>
                              );
                            })}
                            {ln.serviceId && !catalog.some((c) => c.id === ln.serviceId) && (
                              <option value={ln.serviceId}>{ln.description}</option>
                            )}
                          </select>

                          {tiers && (
                            <select
                              className="select mono"
                              style={{ width: 135 }}
                              value={ln.selectedSessions ?? tiers[0].sessions}
                              onChange={(e) => {
                                const sess = Number(e.target.value);
                                const foundTier = tiers.find((tierItem) => tierItem.sessions === sess);
                                if (!foundTier) return;
                                const disc = getEffectiveDiscountForSession(selectedSrv, foundTier.sessions);
                                const calc = computeDiscountForPrice(
                                  disc,
                                  foundTier.priceUsd,
                                  foundTier.sessions,
                                  invoiceDate
                                );
                                const noteParts = [
                                  `${foundTier.sessions} ${foundTier.sessions === 1 ? 'Session' : 'Sessions'
                                  }`,
                                ];
                                if (calc.bonusSessions > 0) {
                                  noteParts.push(`+${calc.bonusSessions} Free`);
                                }
                                const matchedRew = getMatchingBonusRewardsForService(
                                  selectedSrv,
                                  foundTier.sessions,
                                  invoiceDate
                                );
                                if (matchedRew.length > 0) {
                                  noteParts.push(
                                    `Free: ${matchedRew
                                      .map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`)
                                      .join(', ')}`
                                  );
                                } else if (calc.isActive && disc?.title) {
                                  noteParts.push(disc.title);
                                }
                                setLines((prev) =>
                                  prev.map((x) =>
                                    x.uid === ln.uid
                                      ? {
                                        ...x,
                                        selectedSessions: foundTier.sessions,
                                        bonusSessions: calc.bonusSessions || undefined,
                                        unitPriceUsd: foundTier.priceUsd,
                                        discType: calc.isActive ? calc.discType : '$',
                                        discValue: calc.isActive ? calc.discValue : 0,
                                        note: noteParts.join(' · '),
                                      }
                                      : x
                                  )
                                );
                              }}
                            >
                              {tiers.map((t) => (
                                <option key={t.sessions} value={t.sessions}>
                                  {t.sessions} {t.sessions === 1 ? 'Sess' : 'Sess'} (${t.priceUsd})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ width: 110 }}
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
                      style={{ width: 72, padding: '0 8px', textAlign: 'center' }}
                      value={ln.qty || ''}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid
                              ? { ...x, qty: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0) }
                              : x
                          )
                        )
                      }
                      onBlur={() =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.uid === ln.uid && x.qty < 1 ? { ...x, qty: 1 } : x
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
                      style={{ width: 96, padding: '0 8px' }}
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
                        style={{ width: 72, padding: '0 8px' }}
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
              <label>{t('Select Doctor *')}</label>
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
                <option value="">{t('-- Select Doctor --')}</option>
                {staff
                  .filter((s) => s.role === 'doctor' || s.role === 'nurse')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="form-group">
              <label>{t('Payment Mode')}</label>
              <div style={{ display: 'flex', gap: 12, height: 38, alignItems: 'center' }}>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    checked={payMode === 'full'}
                    onChange={() => setPayMode('full')}
                  />
                  {t('Full')}
                </label>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    checked={payMode === 'partial'}
                    onChange={() => setPayMode('partial')}
                  />
                  {t('Partial')}
                </label>
              </div>
            </div>

            {payMode === 'partial' && (
              <div className="form-group">
                <label>{t('Partial Payment to Receive ($)')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={finalTotalUsd}
                  className="input mono"
                  placeholder="Enter partial amount"
                  value={partialAmt}
                  onChange={(e) => setPartialAmt(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span>{t('Subtotal')}</span>
              <strong className="mono">{formatUsd(subtotalUsd)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13 }}>{t('Global Discount')}</span>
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
              <span style={{ fontSize: 13 }}>{t('Tax')}</span>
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

            {payMode === 'partial' && (
              <div
                style={{
                  background: 'rgba(37, 99, 235, 0.1)',
                  border: '1px solid rgba(37, 99, 235, 0.3)',
                  borderRadius: 12,
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 12.5, color: '#2563eb' }}>
                    {t('Partial Payment to Receive')}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {t('Remaining later:')}{' '}
                    <span className="mono">
                      {formatUsd(
                        Math.max(
                          0,
                          finalTotalUsd -
                          Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0))
                        )
                      )}
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 800, color: '#2563eb' }}>
                    {formatUsd(Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0)))}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {formatKhr(
                      Math.min(finalTotalUsd, Math.max(0, Number(partialAmt) || 0)) *
                      DEFAULT_KHR_RATE
                    )}
                  </div>
                </div>
              </div>
            )}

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
                <div style={{ fontWeight: 700, fontSize: 14 }}>{t('Final Total')}</div>
                <div style={{ fontSize: 11, opacity: 0.75 }}>
                  {t('Sum minus discounts & plus tax')}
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
          {filteredPosItems.map((item) => {
            const basePrice = item.retailPriceUsd ?? item.unitCostUsd;
            const badge = formatInventoryDiscountBadgeSummary(item);
            const calc = computeDiscountForPrice(
              getNormalizedInventoryDiscount(item),
              basePrice,
              1,
              invoiceDate
            );
            return (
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <Package size={18} style={{ color: 'var(--lapeau-primary)' }} />
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {badge.status === 'active' && (
                      <span className="badge badge-success" style={{ fontSize: 10 }}>
                        {badge.summary}
                      </span>
                    )}
                    {item.category && (
                      <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                        {item.category}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {item.brandName?.trim() || item.name}
                </div>
                {item.brandName?.trim() && item.brandName.trim() !== item.name && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -3 }}>
                    {item.name}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto' }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    Stock: {item.stockQty}
                  </span>
                  <strong className="mono" style={{ color: calc.isActive && calc.savedUsd > 0 ? '#059669' : 'var(--action-blue)' }}>
                    {calc.isActive && calc.savedUsd > 0 ? (
                      <>
                        <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', marginRight: 5, fontWeight: 500 }}>
                          {formatUsd(basePrice)}
                        </span>
                        {formatUsd(calc.finalPriceUsd)}
                      </>
                    ) : (
                      formatUsd(basePrice)
                    )}
                  </strong>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
