import type { BonusRewardItem, InventoryItem, ServiceDiscount, ServiceItem } from '../types/clinic';
import { formatUsd, getTodayIso } from './format';

export type DiscountStatus = 'none' | 'active' | 'scheduled' | 'expired';

/** Normalize legacy discountPercent fields into a ServiceDiscount object if present */
export function getNormalizedDiscount(service?: ServiceItem | null): ServiceDiscount | null {
  if (!service) return null;
  if (service.discount && service.discount.active) {
    return service.discount;
  }
  if (service.discountPercent && service.discountPercent > 0) {
    const hasRange = Boolean(service.discountStart || service.discountEnd);
    return {
      active: true,
      scheme: 'percent',
      title: service.discountTitle,
      value: service.discountPercent,
      hasDateRange: hasRange,
      startDate: service.discountStart,
      endDate: service.discountEnd,
    };
  }
  return null;
}

/** Normalize InventoryItem discount (supports both new discount object and legacy seasonalDiscount* fields) */
export function getNormalizedInventoryDiscount(item?: InventoryItem | null): ServiceDiscount | null {
  if (!item) return null;
  if (item.discount && item.discount.active) {
    return item.discount;
  }
  if (item.seasonalDiscountPercent && item.seasonalDiscountPercent > 0) {
    const hasRange = Boolean(item.seasonalDiscountStart || item.seasonalDiscountEnd);
    return {
      active: true,
      scheme: 'percent',
      value: item.seasonalDiscountPercent,
      hasDateRange: hasRange,
      startDate: item.seasonalDiscountStart,
      endDate: item.seasonalDiscountEnd,
    };
  }
  return null;
}

export function getDiscountStatus(
  disc: ServiceDiscount | null,
  onDateIso: string = getTodayIso()
): DiscountStatus {
  if (!disc || !disc.active) return 'none';
  if (disc.scheme !== 'bonus_sessions' && disc.value <= 0) return 'none';
  const hasBonusRules = Boolean(disc.bonusRules && disc.bonusRules.some((r) => r.rewards.length > 0));
  if (
    disc.scheme === 'bonus_sessions' &&
    (!disc.bonusSessions || disc.bonusSessions <= 0) &&
    (!disc.bonusRewards || disc.bonusRewards.length === 0) &&
    !hasBonusRules
  ) {
    return 'none';
  }
  if (disc.hasDateRange) {
    if (disc.startDate && onDateIso < disc.startDate) return 'scheduled';
    if (disc.endDate && onDateIso > disc.endDate) return 'expired';
  }
  return 'active';
}

export function appliesToSessionCount(
  disc: ServiceDiscount,
  sessions?: number
): boolean {
  if (!disc.applicableSessions || disc.applicableSessions.length === 0) {
    return true;
  }
  const target = sessions ?? 1;
  return disc.applicableSessions.includes(target);
}

export function getEffectiveDiscountForSession(
  service?: ServiceItem | null,
  sessions?: number
): ServiceDiscount | null {
  if (!service) return null;
  const targetSess = sessions ?? 1;
  const tierDisc = service.tierDiscounts?.[targetSess];
  if (tierDisc && tierDisc.active) {
    return tierDisc;
  }
  return getNormalizedDiscount(service);
}

export function getMatchingBonusRewardsForService(
  service: ServiceItem | null | undefined,
  sessions?: number,
  onDateIso: string = getTodayIso()
): BonusRewardItem[] {
  const disc = getEffectiveDiscountForSession(service, sessions);
  return getMatchingBonusRewards(disc, sessions, onDateIso);
}

export function getMatchingBonusRewards(
  disc: ServiceDiscount | null | undefined,
  sessions?: number,
  onDateIso: string = getTodayIso()
): BonusRewardItem[] {
  if (!disc || disc.scheme !== 'bonus_sessions') return [];
  if (getDiscountStatus(disc, onDateIso) !== 'active') return [];
  if (!appliesToSessionCount(disc, sessions)) return [];
  const sessCount = sessions ?? 1;

  if (disc.bonusRules && disc.bonusRules.length > 0) {
    const eligible = disc.bonusRules
      .filter((r) => r.rewards.length > 0 && sessCount >= Math.max(1, r.buySessions))
      .sort((a, b) => b.buySessions - a.buySessions);
    return eligible[0]?.rewards ?? [];
  }

  if (sessCount >= Math.max(1, disc.buySessions ?? 1) && disc.bonusRewards && disc.bonusRewards.length > 0) {
    return disc.bonusRewards;
  }
  return [];
}

export function computeDiscountForPrice(
  disc: ServiceDiscount | null,
  originalPriceUsd: number,
  sessions?: number,
  onDateIso: string = getTodayIso()
): {
  isActive: boolean;
  finalPriceUsd: number;
  savedUsd: number;
  discType: '$' | '%';
  discValue: number;
  bonusSessions: number;
  badgeLabel: string;
} {
  const status = getDiscountStatus(disc, onDateIso);
  if (!disc || status !== 'active' || !appliesToSessionCount(disc, sessions)) {
    return {
      isActive: false,
      finalPriceUsd: originalPriceUsd,
      savedUsd: 0,
      discType: '$',
      discValue: 0,
      bonusSessions: 0,
      badgeLabel: '',
    };
  }

  if (disc.scheme === 'percent') {
    const pct = Math.min(100, Math.max(0, disc.value));
    const saved = Number(((originalPriceUsd * pct) / 100).toFixed(2));
    return {
      isActive: pct > 0,
      finalPriceUsd: Math.max(0, Number((originalPriceUsd - saved).toFixed(2))),
      savedUsd: saved,
      discType: '%',
      discValue: pct,
      bonusSessions: 0,
      badgeLabel: `-${pct}%`,
    };
  }

  if (disc.scheme === 'fixed_usd') {
    const saved = Math.min(originalPriceUsd, Math.max(0, disc.value));
    return {
      isActive: saved > 0,
      finalPriceUsd: Math.max(0, Number((originalPriceUsd - saved).toFixed(2))),
      savedUsd: saved,
      discType: '$',
      discValue: saved,
      bonusSessions: 0,
      badgeLabel: `-${formatUsd(saved)}`,
    };
  }

  if (disc.scheme === 'promo_price') {
    const promo = Math.max(0, disc.value);
    const saved = Math.max(0, Number((originalPriceUsd - promo).toFixed(2)));
    return {
      isActive: saved > 0,
      finalPriceUsd: Math.min(originalPriceUsd, promo),
      savedUsd: saved,
      discType: '$',
      discValue: saved,
      bonusSessions: 0,
      badgeLabel: `Promo ${formatUsd(promo)}`,
    };
  }

  // bonus_sessions
  const minBuy = Math.max(1, disc.buySessions ?? 1);
  const sessCount = sessions ?? 1;
  const qualifies = sessCount >= minBuy;
  const bonus = qualifies ? Math.max(0, disc.bonusSessions ?? 0) : 0;
  const matchedRewards = getMatchingBonusRewards(disc, sessCount, onDateIso);
  const hasRewards = matchedRewards.length > 0;
  const rewardSummary = hasRewards
    ? matchedRewards.map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`).join(', ')
    : '';
  return {
    isActive: bonus > 0 || hasRewards,
    finalPriceUsd: originalPriceUsd,
    savedUsd: 0,
    discType: '$',
    discValue: 0,
    bonusSessions: bonus,
    badgeLabel: hasRewards ? `+ Free ${rewardSummary}` : `+${disc.bonusSessions ?? 1} Free`,
  };
}

export function formatDiscountSummaryText(disc: ServiceDiscount | null): {
  status: DiscountStatus;
  summary: string;
} {
  const status = getDiscountStatus(disc);
  if (!disc || status === 'none') return { status: 'none', summary: '' };

  let schemeText = '';
  if (disc.scheme === 'percent') {
    schemeText = `-${disc.value}%`;
  } else if (disc.scheme === 'fixed_usd') {
    schemeText = `-${formatUsd(disc.value)}`;
  } else if (disc.scheme === 'promo_price') {
    schemeText = `Promo ${formatUsd(disc.value)}`;
  } else {
    if (disc.bonusRules && disc.bonusRules.length > 0) {
      schemeText = disc.bonusRules
        .slice()
        .sort((a, b) => a.buySessions - b.buySessions)
        .map(
          (rule) =>
            `Buy ${rule.buySessions} + Free ${rule.rewards
              .map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`)
              .join(', ')}`
        )
        .join(' | ');
    } else if (disc.bonusRewards && disc.bonusRewards.length > 0) {
      const list = disc.bonusRewards
        .map((r) => `${r.itemName} (${r.qty}${r.kind === 'service' ? 's' : 'x'})`)
        .join(', ');
      schemeText = `Buy ${disc.buySessions ?? 1} + Free ${list}`;
    } else {
      schemeText = disc.bonusServiceName
        ? `Buy ${disc.buySessions ?? 1} +${disc.bonusSessions ?? 1} Free ${disc.bonusServiceName}`
        : `Buy ${disc.buySessions ?? 1} +${disc.bonusSessions ?? 1} Free`;
    }
  }

  const prefix = disc.title ? `${disc.title} (${schemeText})` : schemeText;
  return { status, summary: prefix };
}

export function formatDiscountBadgeSummary(service: ServiceItem): {
  status: DiscountStatus;
  summary: string;
} {
  if (service.tierDiscounts && Object.keys(service.tierDiscounts).length > 0) {
    const entries = Object.entries(service.tierDiscounts)
      .map(([k, d]) => ({ sess: Number(k), disc: d }))
      .sort((a, b) => a.sess - b.sess);
    const activeParts: string[] = [];
    let bestStatus: DiscountStatus = 'none';
    for (const { sess, disc } of entries) {
      const res = formatDiscountSummaryText(disc);
      if (res.status !== 'none') {
        if (bestStatus === 'none' || res.status === 'active') bestStatus = res.status;
        activeParts.push(`${sess}s: ${res.summary}`);
      }
    }
    if (activeParts.length > 0) {
      return { status: bestStatus, summary: activeParts.join(' · ') };
    }
  }
  return formatDiscountSummaryText(getNormalizedDiscount(service));
}

export function formatInventoryDiscountBadgeSummary(item: InventoryItem): {
  status: DiscountStatus;
  summary: string;
} {
  return formatDiscountSummaryText(getNormalizedInventoryDiscount(item));
}
