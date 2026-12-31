import { isIsoDay, localDay } from '../localDay';
import {
  parseVestOverrides,
  scheduleVests,
  vestOccasions,
  type VestDateOverride,
} from '../Income/vestEvents';
import { vestingTermsOf } from '../Income/incomeSources';
import {
  currentPriceOf,
  latestPricePoint,
  normalizeSymbol,
  parsePricePoints,
  priceRatio,
  type PriceBySymbol,
  type PricePoint,
} from '../OfferComparison/equityPricing';
import { getTotalGrant } from '../OfferComparison/vestingSchedule';

export interface EquityGrantFields {
  equity?: number | null;
  equity_total_grant?: number | null;
  equity_vesting_percent?: number | null;
  equity_vesting_years?: number | null;
  equity_vests_per_year?: number | null;
  equity_cliff_months?: number | null;
  equity_shares?: number | null;
  equity_ticker?: string | null;
  equity_grant_price?: number | null;
  equity_current_price?: number | null;
  equity_price_points?: unknown;
  equity_vesting_stopped_on?: string | null;
  // Set when the grant came off the role itself, so the cadence is the default, not a record.
  terms_assumed?: boolean;
  equity_buyback_value?: number | null;
  equity_liquidity?: string | null;
  equity_vest_overrides?: VestDateOverride[] | null;
}

export interface EquityVest {
  date: string;
  // Where the cadence put it, which a moved vest shows beside its own date.
  scheduledDate: string;
  moved: boolean;
  monthsFromGrant: number;
  value: number;
  shares: number | null;
  vested: boolean;
}

export interface EquityVestingYear {
  // Years run from the grant date, so a quarter landing in January belongs to the year it vests in.
  year: number;
  label: string;
  from: string;
  to: string;
  value: number;
  cumulative: number;
  shares: number | null;
  vested: boolean;
  // How much of this year's value has actually vested, which a part-vested year needs stated.
  vestedValue: number;
}

export interface EquityVestingPlan {
  grantDate: string;
  totalGrant: number;
  // The role's last day, after which nothing more vests; null while it is still current.
  lastDay: string | null;
  // Whether the cadence below is the app's default rather than terms recorded on an offer.
  assumedTerms: boolean;
  // Grant value that never vested because the role ended first, and the vests it was owed by.
  forfeited: number;
  forfeitedVests: EquityVest[];
  // Appreciation is kept as its own number: every value below is the grant's own price.
  priceRatio: number;
  ticker: string | null;
  // The yearly figure the total was rebuilt from, or null when a total was recorded outright.
  derivedFromYearly: number | null;
  grantPrice: number | null;
  currentPrice: number | null;
  // The day that price is good for, or null for an undated one typed onto the offer.
  priceAsOf: string | null;
  // Prices typed by hand for a grant with no ticker, which is the only series it can have.
  pricePoints: PricePoint[];
  shares: number | null;
  cliffMonths: number;
  vestsPerYear: number;
  vestingYears: number;
  vests: EquityVest[];
  years: EquityVestingYear[];
  vestedToDate: number;
}

export interface EquityVestingResult {
  plan: EquityVestingPlan | null;
  // Why there is no chart; an absent grant must not look like a broken one.
  reason: string | null;
}

const num = (value: unknown) => Number(value) || 0;

// A role you are still in has no last day, so its grant goes on vesting.
export const lastDayOf = (
  role: { is_current?: boolean | null; end_date?: string | null } | null | undefined
) => (!role || role.is_current ? null : (role.end_date ?? null));

// A role can record equity with no offer, so the grant is its yearly figure over four years.
export const grantSourceOf = (
  role: { equity?: unknown } | null | undefined,
  // The stored figure arrives as a string from the API, so the offer's own type is widened here.
  offer: (Omit<EquityGrantFields, 'equity'> & { equity?: unknown }) | null | undefined
): EquityGrantFields | null => {
  if (offer) return { ...offer, equity: Number(offer.equity) || 0 };
  const equity = Number(role?.equity) || 0;
  return equity > 0 ? { equity, terms_assumed: true } : null;
};

// A grant can stop on a day of its own, so a date recorded against it outranks the role's.
export const vestingStoppedOn = (
  offer: Pick<EquityGrantFields, 'equity_vesting_stopped_on'> | null | undefined,
  lastDay: string | null
) => (isIsoDay(offer?.equity_vesting_stopped_on) ? offer.equity_vesting_stopped_on : lastDay);

const nothingToDraw = (reason: string): EquityVestingResult => ({ plan: null, reason });

export const buildEquityVesting = (
  offer: EquityGrantFields | null | undefined,
  grantDate: string | null | undefined,
  todayIso: string,
  prices: PriceBySymbol = {},
  priceDates: Record<string, string> = {},
  // The day the role ended, which stops the schedule; the vests after it are forfeited.
  lastDay: string | null = null
): EquityVestingResult => {
  if (!offer) {
    return nothingToDraw('No equity is recorded on this role, and no offer is linked to it.');
  }
  // An unsellable grant is counted as $0 everywhere else, so a dollar trend would contradict it.
  if (offer.equity_liquidity === 'ILLIQUID') {
    return nothingToDraw('This grant is marked not currently sellable, so it counts as $0.');
  }
  if (!grantDate) {
    return nothingToDraw('Add a start date to this role to date its vesting.');
  }

  const totalGrant = getTotalGrant(offer);
  const start = localDay(grantDate);
  if (totalGrant <= 0) {
    return nothingToDraw('No equity grant is recorded on the linked offer.');
  }
  if (Number.isNaN(start.getTime())) {
    return nothingToDraw(`${grantDate} is not a date this can vest from.`);
  }

  const terms = vestingTermsOf(offer as Record<string, unknown>);
  const shareCount = num(offer.equity_shares);
  const overrides = parseVestOverrides(offer.equity_vest_overrides);
  const scheduled: EquityVest[] = scheduleVests(start, vestOccasions(terms), overrides).map(
    (occasion) => ({
      date: occasion.date,
      scheduledDate: occasion.scheduledDate,
      moved: occasion.moved,
      monthsFromGrant: occasion.monthsFromGrant,
      value: totalGrant * occasion.fraction,
      shares: shareCount > 0 ? shareCount * occasion.fraction : null,
      vested: occasion.date <= todayIso,
    })
  );
  // Leaving forfeits whatever has not vested, so the schedule ends on the day it stopped.
  const stopped = vestingStoppedOn(offer, lastDay);
  const landed = (vest: EquityVest) => stopped == null || vest.date <= stopped;
  const vests = scheduled.filter(landed);
  const lost = scheduled.filter((vest) => !landed(vest));
  const forfeited = lost.reduce((sum, vest) => sum + vest.value, 0);

  const years: EquityVestingYear[] = [];
  let cumulative = 0;
  vests.forEach((vest) => {
    cumulative += vest.value;
    const year = Math.max(1, Math.ceil(vest.monthsFromGrant / 12));
    const row = years.find((entry) => entry.year === year);
    if (!row) {
      years.push({
        year,
        label: `Year ${year}`,
        from: vest.date,
        to: vest.date,
        value: vest.value,
        cumulative,
        shares: vest.shares,
        vested: vest.vested,
        vestedValue: vest.vested ? vest.value : 0,
      });
      return;
    }
    row.to = vest.date;
    row.value += vest.value;
    row.vestedValue += vest.vested ? vest.value : 0;
    row.cumulative = cumulative;
    row.shares = row.shares == null ? vest.shares : row.shares + (vest.shares ?? 0);
    row.vested = row.vested && vest.vested;
  });

  const grantPrice =
    num(offer.equity_grant_price) || (shareCount > 0 ? totalGrant / shareCount : 0);
  // The offer form's own resolution: the offer's price for a private grant, else the ticker's.
  const currentPrice = currentPriceOf({ ...offer, equity: num(offer.equity) }, prices);
  const asOf = priceDates[normalizeSymbol(offer.equity_ticker)];
  const typedPoint = latestPricePoint(offer.equity_price_points);

  return {
    plan: {
      grantDate,
      totalGrant,
      lastDay: stopped,
      assumedTerms: Boolean(offer.terms_assumed),
      forfeited,
      forfeitedVests: lost,
      priceRatio: priceRatio({ ...offer, equity: num(offer.equity) }, prices),
      ticker: normalizeSymbol(offer.equity_ticker) || null,
      derivedFromYearly:
        num(offer.equity_total_grant) > 0 || num(offer.equity) <= 0 ? null : num(offer.equity),
      grantPrice: grantPrice > 0 ? grantPrice : null,
      currentPrice: currentPrice > 0 ? currentPrice : null,
      priceAsOf: typedPoint
        ? typedPoint.date
        : num(offer.equity_current_price) > 0
          ? null
          : (asOf ?? null),
      pricePoints: parsePricePoints(offer.equity_price_points),
      shares: shareCount > 0 ? shareCount : null,
      ...terms,
      vests,
      years,
      vestedToDate: vests.filter((vest) => vest.vested).reduce((sum, vest) => sum + vest.value, 0),
    },
    reason: null,
  };
};

// What the grant left you holding: all of it, less the vests the role ended before.
export const retainedGrant = (plan: EquityVestingPlan) =>
  Math.max(0, plan.totalGrant - plan.forfeited);

// Shares lost today go at today's price, not the price they were granted at.
export const atLatestPrice = (plan: EquityVestingPlan, value: number) =>
  plan.currentPrice == null ? value : value * plan.priceRatio;

// With no stop date, the question is what leaving today would cost, so every unvested vest is at risk.
export const leavingOutcome = (plan: EquityVestingPlan) => {
  const kept = plan.lastDay ? retainedGrant(plan) : plan.vestedToDate;
  const atRisk = plan.lastDay ? plan.forfeitedVests : plan.vests.filter((vest) => !vest.vested);
  const forfeited = plan.lastDay
    ? plan.forfeited
    : atRisk.reduce((sum, vest) => sum + vest.value, 0);
  return {
    ifLeftToday: !plan.lastDay,
    kept,
    forfeited,
    forfeitedVests: atRisk,
    // The same pair at the latest price, so no caller multiplies the ratio itself.
    keptNow: atLatestPrice(plan, kept),
    forfeitedNow: atLatestPrice(plan, forfeited),
  };
};

export const isRepriced = (plan: EquityVestingPlan) =>
  plan.currentPrice != null && plan.priceRatio !== 1;

const CADENCE: Record<number, string> = {
  1: 'once a year',
  2: 'twice a year',
  4: 'quarterly',
  12: 'monthly',
};

export const vestingCadenceLabel = (plan: EquityVestingPlan) => {
  const cadence = CADENCE[plan.vestsPerYear] ?? `${plan.vestsPerYear}× a year`;
  const cliff = plan.cliffMonths > 0 ? `, ${plan.cliffMonths}-month cliff` : '';
  return `${plan.vestingYears} years, ${cadence}${cliff}`;
};
