export interface SubscriptionPlan {
  id: '1m' | '3m' | '6m' | '1y';
  name: string;
  months: number;
  discountPct: number;
  monthlyBaseUsd: number;
  originalTotalUsd: number;
  finalTotalUsd: number;
  effectiveMonthlyUsd: number;
  savedUsd: number;
  badge?: string;
  popular?: boolean;
  tagline: string;
  features: string[];
}

export interface ActiveSubscriptionRecord {
  planId: SubscriptionPlan['id'];
  planName: string;
  months: number;
  amountPaidUsd: number;
  paymentMethod: string;
  referenceNo: string;
  clinicName: string;
  contactName: string;
  phone: string;
  email?: string;
  activatedAt: string; // YYYY-MM-DD
  expiresAt: string; // YYYY-MM-DD
}

export const KHR_RATE = 4100;

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: '1m',
    name: '1 Month',
    months: 1,
    discountPct: 0,
    monthlyBaseUsd: 30,
    originalTotalUsd: 30,
    finalTotalUsd: 30,
    effectiveMonthlyUsd: 30,
    savedUsd: 0,
    tagline: 'Flexible monthly access for getting started',
    features: [
      'Full Patient Directory & Medical Records',
      'Appointments & Session Tracker',
      'POS Checkout (USD & KHR)',
      'Inventory, COGS & Financial Statements',
    ],
  },
  {
    id: '3m',
    name: '3 Months',
    months: 3,
    discountPct: 5,
    monthlyBaseUsd: 30,
    originalTotalUsd: 90,
    finalTotalUsd: 85.5,
    effectiveMonthlyUsd: 28.5,
    savedUsd: 4.5,
    badge: 'Save 5%',
    tagline: 'Quarterly plan with 5% savings',
    features: [
      'Everything in 1 Month Plan',
      'Save $4.50 vs monthly billing',
      'Priority WhatsApp / Telegram Support',
      'Automated Cloud Backup Ready',
    ],
  },
  {
    id: '6m',
    name: '6 Months',
    months: 6,
    discountPct: 10,
    monthlyBaseUsd: 30,
    originalTotalUsd: 180,
    finalTotalUsd: 162,
    effectiveMonthlyUsd: 27,
    savedUsd: 18,
    badge: 'Save 10%',
    popular: true,
    tagline: 'Most balanced plan for growing clinics',
    features: [
      'Everything in 3 Months Plan',
      'Save $18.00 vs monthly billing',
      'Multi-Staff Roles & Commission Tracking',
      'Custom Clinic Branding & Invoice Header',
    ],
  },
  {
    id: '1y',
    name: '1 Year',
    months: 12,
    discountPct: 15,
    monthlyBaseUsd: 30,
    originalTotalUsd: 360,
    finalTotalUsd: 306,
    effectiveMonthlyUsd: 25.5,
    savedUsd: 54,
    badge: 'Best Value · 15% Off',
    tagline: 'Maximum savings for established clinics',
    features: [
      'Everything in 6 Months Plan',
      'Save $54.00 (nearly 2 months free)',
      'Dedicated Onboarding & Staff Training',
      'Priority Feature Updates & SLA',
    ],
  },
];

const SUB_STORAGE_KEY = 'refine_clinic_subscription_v1';

export function loadSubscriptionState(): {
  active: ActiveSubscriptionRecord | null;
  history: ActiveSubscriptionRecord[];
} {
  try {
    const raw = localStorage.getItem(SUB_STORAGE_KEY);
    if (!raw) return { active: null, history: [] };
    const parsed = JSON.parse(raw) as {
      active?: ActiveSubscriptionRecord | null;
      history?: ActiveSubscriptionRecord[];
    };
    return {
      active: parsed.active ?? null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { active: null, history: [] };
  }
}

export function saveSubscriptionRecord(record: ActiveSubscriptionRecord): void {
  const current = loadSubscriptionState();
  const next = {
    active: record,
    history: [record, ...current.history],
  };
  try {
    localStorage.setItem(SUB_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}
