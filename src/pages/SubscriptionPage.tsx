import {
  ArrowRight,
  BadgeCheck,
  Check,
  Crown,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import {
  KHR_RATE,
  loadSubscriptionState,
  SUBSCRIPTION_PLANS,
  type ActiveSubscriptionRecord,
} from '../data/subscriptionPlans';
import { formatDateDdMmYyyy, formatKhr, formatUsd } from '../utils/format';

export function SubscriptionPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [activeSub, setActiveSub] = useState<ActiveSubscriptionRecord | null>(null);
  const [history, setHistory] = useState<ActiveSubscriptionRecord[]>([]);

  useEffect(() => {
    const state = loadSubscriptionState();
    setActiveSub(state.active);
    setHistory(state.history);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Crown size={20} style={{ color: '#5c6927' }} />
            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
              {t('Subscription Plans')}
            </h2>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            {t('Choose a billing cycle for Refine POS System. Longer commitments unlock automatic discounts.')}
          </p>
        </div>

        <div
          className="badge"
          style={{
            padding: '6px 12px',
            fontSize: 12,
            background: 'rgba(92, 105, 39, 0.1)',
            color: '#5c6927',
            borderColor: 'rgba(92, 105, 39, 0.3)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <ShieldCheck size={14} />
          KHQR · Visa / Mastercard
        </div>
      </div>

      {/* Active Subscription Banner */}
      {activeSub && (
        <div
          className="card"
          style={{
            padding: '16px 20px',
            borderLeft: '4px solid #5c6927',
            background: 'linear-gradient(90deg, rgba(92, 105, 39, 0.1) 0%, var(--bg-surface) 100%)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: '#5c6927',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BadgeCheck size={20} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                Active Plan: {activeSub.planName} ({formatUsd(activeSub.amountPaidUsd)})
              </div>
              <div className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                Activated {formatDateDdMmYyyy(activeSub.activatedAt)} · Valid until{' '}
                <strong style={{ color: '#059669' }}>{formatDateDdMmYyyy(activeSub.expiresAt)}</strong> · Paid via{' '}
                {activeSub.paymentMethod} ({activeSub.referenceNo})
              </div>
            </div>
          </div>
          <span className="badge badge-success" style={{ fontSize: 12, padding: '5px 12px' }}>
            Active
          </span>
        </div>
      )}

      {/* 4 Subscription Plan Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: 16,
          alignItems: 'stretch',
        }}
      >
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isBestValue = plan.id === '1y';
          const isPopular = Boolean(plan.popular);
          const isCurrent = activeSub?.planId === plan.id;

          return (
            <div
              key={plan.id}
              className="card fin-kpi-card"
              style={{
                padding: 22,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 18,
                position: 'relative',
                borderColor: isBestValue
                  ? '#5c6927'
                  : isPopular
                  ? 'rgba(92, 105, 39, 0.45)'
                  : 'var(--border-color)',
                borderWidth: isBestValue ? 2 : 1,
                background: isBestValue
                  ? 'linear-gradient(180deg, rgba(92, 105, 39, 0.07) 0%, var(--bg-surface) 38%)'
                  : 'var(--bg-surface)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Top Row: Name + Discount Badge */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {plan.name}
                  </h3>
                  {plan.badge ? (
                    <span
                      className="badge"
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        background: isBestValue ? '#5c6927' : 'rgba(92, 105, 39, 0.14)',
                        color: isBestValue ? '#ffffff' : '#5c6927',
                        borderColor: isBestValue ? '#5c6927' : 'rgba(92, 105, 39, 0.35)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {isBestValue && <Sparkles size={11} />}
                      {plan.badge}
                    </span>
                  ) : (
                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                      Standard
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', minHeight: 34 }}>
                  {plan.tagline}
                </div>

                {/* Price Block */}
                <div
                  style={{
                    padding: '14px 14px',
                    borderRadius: 12,
                    background: 'var(--bg-surface-subtle)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: 30, fontWeight: 800, color: 'var(--text-primary)' }}>
                      {formatUsd(plan.finalTotalUsd)}
                    </span>
                    {plan.savedUsd > 0 && (
                      <span
                        className="mono"
                        style={{
                          fontSize: 14,
                          color: 'var(--text-muted)',
                          textDecoration: 'line-through',
                        }}
                      >
                        {formatUsd(plan.originalTotalUsd)}
                      </span>
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {formatUsd(plan.effectiveMonthlyUsd)} / month · {formatKhr(plan.finalTotalUsd * KHR_RATE)}
                  </div>
                  {plan.savedUsd > 0 && (
                    <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#059669', marginTop: 4 }}>
                      You save {formatUsd(plan.savedUsd)} ({plan.discountPct}% off)
                    </div>
                  )}
                </div>

                {/* Features List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {plan.features.map((feat) => (
                    <div
                      key={feat}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        fontSize: 13,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Check
                        size={15}
                        style={{ color: '#5c6927', marginTop: 2, flexShrink: 0 }}
                      />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Checkout Button */}
              <button
                type="button"
                className={`btn ${isBestValue || isPopular ? 'btn-primary' : ''}`}
                style={{
                  width: '100%',
                  height: 42,
                  fontSize: 13.5,
                  fontWeight: 700,
                  borderColor: !isBestValue && !isPopular ? 'rgba(92, 105, 39, 0.45)' : undefined,
                  color: !isBestValue && !isPopular ? 'var(--accent)' : undefined,
                }}
                onClick={() => navigate(`/subscription/checkout/${plan.id}`)}
              >
                {isCurrent ? 'Renew / Extend Plan' : 'Checkout'}
                <ArrowRight size={15} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Billing History */}
      {history.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Receipt size={16} style={{ color: '#5c6927' }} />
              <h3 className="card-title">{t('Subscription Billing History')} ({history.length})</h3>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Plan</th>
                  <th>Payment Method</th>
                  <th>Reference #</th>
                  <th>Valid Until</th>
                  <th style={{ textAlign: 'right' }}>Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item, idx) => (
                  <tr key={`${item.referenceNo}-${idx}`}>
                    <td className="mono">{formatDateDdMmYyyy(item.activatedAt)}</td>
                    <td style={{ fontWeight: 700 }}>{item.planName}</td>
                    <td>
                      <span className="badge badge-neutral">{item.paymentMethod}</span>
                    </td>
                    <td className="mono">{item.referenceNo}</td>
                    <td className="mono">{formatDateDdMmYyyy(item.expiresAt)}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                      {formatUsd(item.amountPaidUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
