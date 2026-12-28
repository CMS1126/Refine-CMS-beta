import { Heart, Shield, Sparkles, Star, Stethoscope } from 'lucide-react';
import { mockCatalog } from '../../services/mock/seed';
import type { ClinicSettings, PosTransaction } from '../../types/clinic';
import { appliesToSessionCount, getNormalizedDiscount } from '../../utils/discounts';
import {
  DEFAULT_KHR_RATE,
  formatDateDdMmYyyy,
  formatKhr,
  formatUsd,
  type CurrencyCode,
} from '../../utils/format';

interface InvoiceDocumentProps {
  settings: ClinicSettings | null;
  tx: PosTransaction;
  currency: CurrencyCode;
  compact?: boolean;
  patientPhone?: string;
  patientCode?: string;
}

export function InvoiceDocument({ settings, tx, currency, compact = false, patientPhone, patientCode }: InvoiceDocumentProps) {
  const design = settings?.invoiceDesign;
  const templateStyle = design?.templateStyle ?? 'refine-classic';
  const accentColor = design?.accentColor ?? '#0f172a';
  const metaBoxBgColor = design?.metaBoxBgColor ?? '#f8fafc';
  const logoSrc = design?.invoiceLogoDataUrl ?? settings?.logoDataUrl;
  const logoHeight = design?.invoiceLogoHeightPx ?? settings?.logoHeightPx ?? 48;

  const fontFamily =
    design?.fontFamily === 'serif' || templateStyle === 'luxe-editorial'
      ? "Georgia, 'Kantumruy Pro', serif"
      : design?.fontFamily === 'mono'
      ? "ui-monospace, SFMono-Regular, 'Kantumruy Pro', monospace"
      : "'Inter', 'Kantumruy Pro', sans-serif";

  const border =
    templateStyle === 'luxe-editorial' || design?.theme === 'elegant'
      ? `3px double ${design?.accentColor ?? '#a16207'}`
      : templateStyle === 'botanical-atelier'
      ? '1px solid #d6d3c9'
      : compact
      ? '1px solid var(--border-color)'
      : undefined;

  const borderRadius =
    templateStyle === 'modern-medspa' || design?.theme === 'modern'
      ? 14
      : compact
      ? 8
      : undefined;

  const background = templateStyle === 'botanical-atelier' ? '#fafaf5' : '#fff';

  const fmt = (usd: number) =>
    currency === 'KHR' ? formatKhr(usd * DEFAULT_KHR_RATE) : formatUsd(usd);

  return (
    <div
      className="invoice-doc"
      style={{
        background,
        color: '#0f172a',
        padding: compact ? '12px 14px' : '14px 18px',
        width: '100%',
        maxWidth: '148mm',
        minHeight: compact ? 540 : '210mm',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        fontFamily,
        lineHeight: 1.35,
        border,
        borderRadius,
      }}
    >
      {/* Top Header: Clinic Info (Left) + INVOICE & Meta Box (Right) */}
      {settings?.invoiceTemplateDataUrl ? (
        <div style={{ marginBottom: 14 }}>
          <img
            src={settings.invoiceTemplateDataUrl}
            alt="Invoice Template"
            style={{ width: '100%', maxHeight: 200, objectFit: 'contain', display: 'block' }}
          />
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 6,
          }}
        >
          <div style={{ flex: 1 }}>
            {logoSrc ? (
              <img
                src={logoSrc}
                alt="Clinic Logo"
                style={{
                  height: compact ? Math.round(logoHeight * 0.8) : logoHeight,
                  objectFit: 'contain',
                  marginBottom: 6,
                  display: 'block',
                }}
              />
            ) : (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontFamily: 'var(--font-serif)',
                  fontSize: compact ? 22 : 26,
                  fontWeight: 700,
                  color: design?.accentColor ?? '#4d5d2b',
                  marginBottom: 4,
                }}
              >
                {design?.icon === 'sparkles' && <Sparkles size={20} />}
                {design?.icon === 'heart' && <Heart size={20} />}
                {design?.icon === 'shield' && <Shield size={20} />}
                {design?.icon === 'star' && <Star size={20} />}
                {design?.icon === 'stethoscope' && <Stethoscope size={20} />}
                {design?.icon === 'none' || !design?.icon ? 'R' : null}
              </div>
            )}
            <div style={{ fontSize: compact ? 14 : 16, fontWeight: 800, color: '#0f172a' }}>
              {design?.headerTitle ?? settings?.clinicName ?? 'Refine Aesthetics'}
            </div>
            {(design?.showClinicAddress ?? true) && settings?.address && (
              <div
                style={{
                  fontSize: compact ? 9.5 : 10.5,
                  color: '#64748b',
                  marginTop: 4,
                  lineHeight: 1.45,
                  maxWidth: compact ? 200 : 260,
                  wordBreak: 'break-word',
                }}
              >
                {settings.address}
              </div>
            )}
            {(design?.showClinicPhone ?? true) && settings?.phone && (
              <div
                style={{
                  fontSize: compact ? 9.5 : 10.5,
                  fontWeight: 500,
                  color: '#475569',
                  marginTop: 4,
                }}
              >
                {settings.phone}
              </div>
            )}
          </div>

          <div style={{ minWidth: compact ? 160 : 190, flexShrink: 0 }}>
            <div style={{ textAlign: 'right', marginBottom: 4 }}>
              <div
                style={{
                  fontSize: compact ? 18 : 21,
                  fontWeight: 900,
                  letterSpacing: 1.2,
                  color: accentColor,
                  lineHeight: 1,
                }}
              >
                INVOICE
              </div>
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#64748b', marginTop: 1 }}>
                {design?.headerSubtitle ?? 'វិក្កយបត្រ'}
              </div>
            </div>
            <div
              style={{
                background: metaBoxBgColor,
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                padding: compact ? '5px 8px' : '5px 10px',
                fontSize: compact ? 9.5 : 10.5,
                lineHeight: 1.35,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ color: '#64748b' }}>{design?.metaFields?.invoiceNoLabel || 'Invoice No.'}</span>
                <strong className="mono">{tx.receiptNumber}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ color: '#64748b' }}>{design?.metaFields?.dateLabel || 'Date'}</span>
                <strong className="mono">{formatDateDdMmYyyy(tx.createdAt.slice(0, 10))}</strong>
              </div>
              {(design?.metaFields?.showTime ?? true) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ color: '#64748b' }}>{design?.metaFields?.timeLabel || 'ម៉ោង / Time'}</span>
                  <strong className="mono">
                    {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </strong>
                </div>
              )}
              {(design?.metaFields?.showStatus ?? true) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ color: '#64748b' }}>{design?.metaFields?.statusLabel || 'Status'}</span>
                  <strong>{tx.balanceDueUsd <= 0 ? 'PAID' : 'PARTIAL'}</strong>
                </div>
              )}
              {(design?.metaFields?.showPayment ?? true) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ color: '#64748b' }}>{design?.metaFields?.paymentLabel || 'វិធីបង់ / Payment'}</span>
                  <strong style={{ textTransform: 'uppercase' }}>
                    {tx.payments && tx.payments.length > 0
                      ? tx.payments.map((p) => p.method).join(' + ')
                      : '-'}
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Patient Card (matching INV-493832.pdf) */}
      {(design?.metaFields?.showPatient ?? true) && (
        <div style={{ marginBottom: 6 }}>
          <div
            style={{
              width: compact ? 90 : 110,
              height: compact ? 7 : 8,
              background: accentColor,
              borderRadius: '6px 6px 0 0',
            }}
          />
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '0 6px 6px 6px',
              padding: compact ? '5px 10px' : '6px 12px',
            }}
          >
            <div style={{ fontSize: compact ? 11.5 : 12.5, fontWeight: 700, color: '#0f172a' }}>
              {tx.patientName}
            </div>
            <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#475569', marginTop: 1, lineHeight: 1.35 }}>
              {(design?.metaFields?.showPatientId ?? true) && (
                <span>{design?.metaFields?.patientIdLabel || 'Customer ID'}: {patientCode || tx.patientId || '-'}</span>
              )}
              {patientPhone && (
                <span style={{ marginLeft: 16 }}>
                  ទូរស័ព្ទ / Phone: {patientPhone}
                </span>
              )}
              {(design?.metaFields?.showDoctor ?? true) && tx.receivedBy && (
                <span style={{ marginLeft: 16 }}>
                  {design?.metaFields?.doctorLabel || 'គ្រូពេទ្យ / Doctor'}: {tx.receivedBy}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Line Items Table */}
      <div style={{ flex: 1 }}>
        <table className="table" style={{ borderTop: '1.5px solid #0f172a', marginBottom: 6 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', fontSize: compact ? 9 : 9.5, color: '#334155', background: 'transparent' }}>
              <th style={{ textAlign: 'left', background: 'transparent', fontFamily: 'inherit', letterSpacing: 0.3, padding: '3px 4px' }}>
                <div>SERVICES</div>
                <div style={{ fontWeight: 400 }}>ឈ្មោះសេវាកម្ម</div>
              </th>
              <th style={{ textAlign: 'center', background: 'transparent', fontFamily: 'inherit', letterSpacing: 0.3, padding: '3px 4px' }}>
                <div>QTY</div>
                <div style={{ fontWeight: 400 }}>ចំនួន</div>
              </th>
              <th style={{ textAlign: 'right', background: 'transparent', fontFamily: 'inherit', letterSpacing: 0.3, padding: '3px 4px' }}>
                <div>UNIT PRICE</div>
                <div style={{ fontWeight: 400 }}>តម្លៃឯកតា</div>
              </th>
              <th style={{ textAlign: 'right', background: 'transparent', fontFamily: 'inherit', letterSpacing: 0.3, padding: '3px 4px' }}>
                <div>DISCOUNT</div>
                <div style={{ fontWeight: 400 }}>បញ្ចុះតម្លៃ</div>
              </th>
              <th style={{ textAlign: 'right', background: 'transparent', fontFamily: 'inherit', letterSpacing: 0.3, padding: '3px 4px' }}>
                <div>AMOUNT</div>
                <div style={{ fontWeight: 400 }}>សរុប</div>
              </th>
            </tr>
          </thead>
          <tbody style={{ fontSize: compact ? 10 : 11 }}>
            {tx.items.map((item, i) => {
              const rowTotal = item.unitPriceUsd * item.quantity;
              const matchedSrv =
                mockCatalog.find((s) => s.id === item.serviceId) ??
                mockCatalog.find((s) => s.name === item.name);
              const srvDisc = matchedSrv ? getNormalizedDiscount(matchedSrv) : undefined;
              const itemSess = item.purchasedSessions ?? item.sessions ?? 1;
              const bonusRewards =
                srvDisc?.scheme === 'bonus_sessions' &&
                appliesToSessionCount(srvDisc, itemSess) &&
                itemSess >= (srvDisc.buySessions ?? 1) &&
                srvDisc.bonusRewards &&
                srvDisc.bonusRewards.length > 0
                  ? srvDisc.bonusRewards
                  : [];
              return (
                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ fontWeight: 600, padding: '3px 4px' }}>
                    <span>{item.name}</span>
                    {(itemSess > 1 || bonusRewards.length > 0) && (
                      <span style={{ fontSize: compact ? 9 : 10, fontWeight: 400, color: '#64748b', marginLeft: 5 }}>
                        {itemSess} {itemSess === 1 ? 'session' : 'sessions'}
                      </span>
                    )}
                    {bonusRewards.length > 0 ? (
                      <span style={{ fontSize: compact ? 8.5 : 9.5, fontWeight: 500, color: '#059669', marginLeft: 6 }}>
                        (Free:{' '}
                        {bonusRewards
                          .map(
                            (r) =>
                              `${r.itemName} ${r.qty * item.quantity} ${
                                r.kind === 'service' ? (r.qty * item.quantity === 1 ? 'session' : 'sessions') : 'qty'
                              }`
                          )
                          .join(', ')}
                        )
                      </span>
                    ) : (
                      item.note && (
                        <div style={{ fontSize: compact ? 8.5 : 9.5, fontWeight: 400, color: '#059669', marginTop: 1 }}>
                          {item.note}
                        </div>
                      )
                    )}
                  </td>
                  <td className="mono" style={{ textAlign: 'center', padding: '3px 4px' }}>{item.quantity}</td>
                  <td className="mono" style={{ textAlign: 'right', padding: '3px 4px' }}>{fmt(item.unitPriceUsd)}</td>
                  <td className="mono" style={{ textAlign: 'right', padding: '3px 4px' }}>-</td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 700, padding: '3px 4px' }}>{fmt(rowTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals (Right-aligned) */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <div style={{ width: compact ? 190 : 230, fontSize: compact ? 10 : 11.5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
            <span style={{ color: '#475569' }}>សរុប / Total Amount</span>
            <strong className="mono">{fmt(tx.totalUsd)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
            <span style={{ color: '#475569' }}>បានបង់ / Amount Paid</span>
            <strong className="mono">-{fmt(tx.paidUsd)}</strong>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '4px 0',
              marginTop: 2,
              borderTop: '1.5px solid #0f172a',
              borderBottom: '1.5px solid #0f172a',
              fontSize: compact ? 11 : 12.5,
            }}
          >
            <strong>នៅសល់ / Balance Due</strong>
            <strong className="mono">{fmt(tx.balanceDueUsd)}</strong>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          marginTop: 'auto',
          borderTop: '1px solid #e2e8f0',
          paddingTop: 6,
          textAlign: 'center',
          fontSize: compact ? 9.5 : 10.5,
          color: '#475569',
        }}
      >
        <div style={{ fontWeight: 700, color: '#0f172a' }}>
          {design?.footerNote || 'Thank you for your business!'}
        </div>
        <div style={{ fontStyle: 'italic', marginTop: 2 }}>
          {design?.footerSubNote || 'សូមអរគុណដែលជ្រើសរើសគ្លីនិករបស់យើង!'}
        </div>
        <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#94a3b8', marginTop: 3 }}>
          If you have any questions concerning this invoice, please contact us.
        </div>
      </div>
    </div>
  );
}
