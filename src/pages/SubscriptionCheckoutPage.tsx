import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  Clock,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  KHR_RATE,
  saveSubscriptionRecord,
  SUBSCRIPTION_PLANS,
  type ActiveSubscriptionRecord,
} from '../data/subscriptionPlans';
import { services } from '../services';
import { formatDateDdMmYyyy, formatKhr, formatUsd, getTodayIso } from '../utils/format';

type CheckoutMethod = 'khqr' | 'card';

const KHQR_BANKS = ['ABA', 'ACLEDA', 'Wing', 'Canadia', 'Chip Mong', 'Sathapana', 'PPCBank'];

function addMonthsIso(startIso: string, months: number): string {
  const [y, m, d] = startIso.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function SubscriptionCheckoutPage() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const plan =
    SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[2]; // default 6m

  const [method, setMethod] = useState<CheckoutMethod>('khqr');
  const [clinicName, setClinicName] = useState('Refine Aesthetics');
  const [contactName, setContactName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [referenceNo, setReferenceNo] = useState('');

  // Card fields
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // KHQR countdown timer (15 minutes)
  const [secondsLeft, setSecondsLeft] = useState(14 * 60 + 59);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState<ActiveSubscriptionRecord | null>(null);

  useEffect(() => {
    services.settings.get().then((s) => {
      if (s.clinicName) setClinicName(s.clinicName);
      if (s.phone && !phone) setPhone(s.phone.split('/')[0].trim());
    });
  }, []);

  useEffect(() => {
    if (method !== 'khqr' || completed) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [method, completed]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const formatCardNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const cardBrand = cardNumber.startsWith('4')
    ? 'VISA'
    : cardNumber.startsWith('5')
    ? 'MASTERCARD'
    : cardNumber.startsWith('62')
    ? 'UNIONPAY'
    : 'CARD';

  const handleCompletePayment = (e: FormEvent) => {
    e.preventDefault();
    if (!clinicName.trim() || !contactName.trim() || !phone.trim()) return;
    setSubmitting(true);

    const today = getTodayIso();
    const methodLabel =
      method === 'khqr'
        ? 'KHQR (Bakong)'
        : `${cardBrand} •••• ${cardNumber.replace(/\D/g, '').slice(-4) || '4242'}`;

    const autoRef = `REF-${Date.now().toString().slice(-8)}`;
    const record: ActiveSubscriptionRecord = {
      planId: plan.id,
      planName: `${plan.name} Plan`,
      months: plan.months,
      amountPaidUsd: plan.finalTotalUsd,
      paymentMethod: methodLabel,
      referenceNo: referenceNo.trim() || autoRef,
      clinicName: clinicName.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      activatedAt: today,
      expiresAt: addMonthsIso(today, plan.months),
    };

    window.setTimeout(() => {
      saveSubscriptionRecord(record);
      setSubmitting(false);
      setCompleted(record);
    }, 450);
  };

  if (completed) {
    return (
      <div style={{ maxWidth: 640, margin: '24px auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          className="card"
          style={{
            padding: 32,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            borderTop: '4px solid #5c6927',
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: '50%',
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BadgeCheck size={32} />
          </div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
            Subscription Activated!
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 440 }}>
            Thank you, <strong>{completed.contactName}</strong>. Your{' '}
            <strong>{completed.planName}</strong> for <strong>{completed.clinicName}</strong> is now active.
          </p>

          <div
            style={{
              width: '100%',
              marginTop: 8,
              padding: 16,
              borderRadius: 12,
              background: 'var(--bg-surface-subtle)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 13,
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Reference #</span>
              <strong className="mono">{completed.referenceNo}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Payment Method</span>
              <strong>{completed.paymentMethod}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Amount Paid</span>
              <strong className="mono" style={{ color: '#059669' }}>
                {formatUsd(completed.amountPaidUsd)} ({formatKhr(completed.amountPaidUsd * KHR_RATE)})
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Valid Period</span>
              <strong className="mono">
                {formatDateDdMmYyyy(completed.activatedAt)} → {formatDateDdMmYyyy(completed.expiresAt)}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/subscription')}
            >
              Back to Subscription
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleCompletePayment}
      style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1120, margin: '0 auto' }}
    >
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <button
          type="button"
          className="btn"
          onClick={() => navigate('/subscription')}
        >
          <ArrowLeft size={14} />
          Back to Plans
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
          <Lock size={14} style={{ color: '#059669' }} />
          256-Bit Encrypted Secure Checkout
        </div>
      </div>

      {/* Main 2-Column Checkout Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(300px, 1fr)',
          gap: 18,
          alignItems: 'start',
        }}
      >
        {/* LEFT COLUMN: Billing Info + Payment Methods */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 1. Clinic & Contact Details */}
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={16} style={{ color: '#5c6927' }} />
                <h3 className="card-title">1. Billing &amp; Clinic Information</h3>
              </div>
            </div>
            <div className="card-body">
              <div className="form-grid-2">
                <div className="form-group">
                  <label>Clinic / Business Name *</label>
                  <input
                    className="input"
                    required
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Dr. Sokha"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Phone Number *</label>
                  <input
                    className="input mono"
                    required
                    placeholder="e.g. 099 777 619"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Receipt Email (Optional)</label>
                  <input
                    type="email"
                    className="input"
                    placeholder="billing@clinic.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Payment Method */}
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={16} style={{ color: '#5c6927' }} />
                <h3 className="card-title">2. Select Payment Method</h3>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Cambodia Local &amp; International
              </span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* 2 Method Selector Tiles */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                {[
                  { id: 'khqr' as const, label: 'KHQR', sub: 'All Cambodian Banks (Bakong)', icon: QrCode },
                  { id: 'card' as const, label: 'Credit / Debit', sub: 'Visa · Mastercard · UnionPay', icon: CreditCard },
                ].map(({ id, label, sub, icon: Icon }) => {
                  const active = method === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMethod(id)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: active ? '2px solid #5c6927' : '1px solid var(--border-color)',
                        background: active ? 'rgba(92, 105, 39, 0.1)' : 'var(--bg-surface)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: active ? '#5c6927' : 'var(--text-primary)' }}>
                        <Icon size={15} />
                        {label}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{sub}</span>
                    </button>
                  );
                })}
              </div>

              {/* KHQR Panel */}
              {method === 'khqr' && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 18,
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-surface-subtle)',
                    border: '1px solid var(--border-color)',
                    alignItems: 'center',
                  }}
                >
                  {/* Realistic KHQR Card */}
                  <div
                    style={{
                      background: '#ffffff',
                      color: '#111827',
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: '1px solid #e5e7eb',
                      boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                      maxWidth: 245,
                      margin: '0 auto',
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        background: '#e1232e',
                        color: '#ffffff',
                        padding: '10px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        fontSize: 15,
                      }}
                    >
                      <span>KHQR</span>
                      <span style={{ fontSize: 10, fontWeight: 600, opacity: 0.9 }}>BAKONG</span>
                    </div>
                    <div style={{ padding: '12px 16px 14px', textAlign: 'center' }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#4b5563' }}>
                        PUTHYRO THAO
                      </div>
                      <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#111827', margin: '2px 0 10px' }}>
                        {formatUsd(plan.finalTotalUsd)}
                      </div>
                      {/* Crisp SVG QR Pattern */}
                      <svg
                        width="148"
                        height="148"
                        viewBox="0 0 37 37"
                        style={{ display: 'block', margin: '0 auto', shapeRendering: 'crispEdges' }}
                      >
                        <rect width="37" height="37" fill="#ffffff" />
                        {/* Top-left, Top-right, Bottom-left finder squares */}
                        <path
                          fill="#111827"
                          d="M2,2 h7 v7 h-7 z M3,3 v5 h5 v-5 z M4,4 h3 v3 h-3 z
                             M28,2 h7 v7 h-7 z M29,3 v5 h5 v-5 z M30,4 h3 v3 h-3 z
                             M2,28 h7 v7 h-7 z M3,29 v5 h5 v-5 z M4,30 h3 v3 h-3 z
                             M11,2 h2 v2 h-2 z M15,2 h3 v2 h-3 z M20,2 h2 v3 h-2 z M24,3 h2 v2 h-2 z
                             M11,6 h3 v2 h-3 z M16,5 h2 v4 h-2 z M21,7 h4 v2 h-4 z
                             M2,11 h2 v3 h-2 z M6,11 h3 v2 h-3 z M11,11 h2 v2 h-2 z M24,11 h3 v2 h-3 z M29,11 h2 v4 h-2 z M33,12 h2 v3 h-2 z
                             M3,16 h4 v2 h-4 z M9,15 h2 v4 h-2 z M26,15 h2 v3 h-2 z M30,17 h5 v2 h-5 z
                             M2,20 h3 v2 h-3 z M7,20 h2 v3 h-2 z M28,21 h3 v2 h-3 z M33,20 h2 v4 h-2 z
                             M2,24 h2 v2 h-2 z M6,24 h4 v2 h-4 z M12,24 h2 v2 h-2 z M24,24 h3 v3 h-3 z M29,25 h2 v2 h-2 z
                             M11,28 h3 v2 h-3 z M16,28 h2 v4 h-2 z M20,29 h3 v2 h-3 z M25,29 h2 v3 h-2 z M30,29 h4 v2 h-4 z
                             M12,32 h2 v3 h-2 z M18,33 h3 v2 h-3 z M23,33 h3 v2 h-3 z M28,33 h2 v2 h-2 z M32,32 h3 v3 h-3 z"
                        />
                        {/* Center USD badge */}
                        <circle cx="18.5" cy="18.5" r="4.2" fill="#e1232e" />
                        <text x="18.5" y="19.8" textAnchor="middle" fontSize="3.4" fontWeight="bold" fill="#ffffff">
                          $
                        </text>
                      </svg>
                      <div className="mono" style={{ fontSize: 11, color: '#6b7280', marginTop: 8 }}>
                        ≈ {formatKhr(plan.finalTotalUsd * KHR_RATE)}
                      </div>
                    </div>
                  </div>

                  {/* Scan instructions & ref */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#059669' }}>
                      <Clock size={14} />
                      QR valid for <span className="mono">{mm}:{ss}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      Open any Cambodian banking app supporting <strong>KHQR</strong>, scan the QR code, confirm{' '}
                      <strong>{formatUsd(plan.finalTotalUsd)}</strong>, then enter your transaction reference below.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {KHQR_BANKS.map((bank) => (
                        <span key={bank} className="badge badge-neutral" style={{ fontSize: 10.5 }}>
                          {bank}
                        </span>
                      ))}
                    </div>
                    <div className="form-group" style={{ marginTop: 4 }}>
                      <label>Transaction Reference # (Optional)</label>
                      <input
                        className="input mono"
                        placeholder="e.g. FT2636210948"
                        value={referenceNo}
                        onChange={(e) => setReferenceNo(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Credit / Debit Card Panel */}
              {method === 'card' && (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-surface-subtle)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div className="form-group">
                    <label>Cardholder Name *</label>
                    <input
                      className="input"
                      required
                      placeholder="Name on card"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <label>Card Number *</label>
                      <span className="badge badge-neutral mono" style={{ fontSize: 10.5 }}>
                        {cardBrand}
                      </span>
                    </div>
                    <input
                      className="input mono"
                      required
                      placeholder="4242 4242 4242 4242"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                    />
                  </div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>Expiry (MM/YY) *</label>
                      <input
                        className="input mono"
                        required
                        placeholder="12/29"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                      />
                    </div>
                    <div className="form-group">
                      <label>CVC / CVV *</label>
                      <input
                        type="password"
                        maxLength={4}
                        className="input mono"
                        required
                        placeholder="•••"
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Order Summary */}
        <div className="card" style={{ padding: 20, position: 'sticky', top: 78, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: '#5c6927' }}>
              ORDER SUMMARY
            </div>
            <h3 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 800 }}>
              {plan.name} Plan
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {plan.tagline}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
            {plan.features.map((feat) => (
              <div key={feat} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                <Check size={14} style={{ color: '#5c6927', flexShrink: 0 }} />
                <span>{feat}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border-color)', fontSize: 13.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                Base ({plan.months} × {formatUsd(plan.monthlyBaseUsd)})
              </span>
              <span className="mono">{formatUsd(plan.originalTotalUsd)}</span>
            </div>
            {plan.savedUsd > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669', fontWeight: 600 }}>
                <span>Plan Discount ({plan.discountPct}% off)</span>
                <span className="mono">-{formatUsd(plan.savedUsd)}</span>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                paddingTop: 10,
                borderTop: '1px solid var(--border-color)',
                fontWeight: 800,
              }}
            >
              <span style={{ fontSize: 15 }}>Total Due Today</span>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: 24, color: '#5c6927' }}>
                  {formatUsd(plan.finalTotalUsd)}
                </div>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {formatKhr(plan.finalTotalUsd * KHR_RATE)}
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: '100%', height: 44, fontSize: 14, fontWeight: 700 }}
          >
            <ShieldCheck size={16} />
            {submitting ? 'Processing Payment...' : `Pay ${formatUsd(plan.finalTotalUsd)} & Activate`}
          </button>

          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.45 }}>
            Instant activation upon payment confirmation. Need help? Contact Refine Support.
          </div>
        </div>
      </div>
    </form>
  );
}
