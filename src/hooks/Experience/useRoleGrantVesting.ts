import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Experience } from '../../types';
import type { OfferLike as Offer } from '../../utils/OfferComparison/calculations';
import { buildEquityVesting, grantSourceOf, lastDayOf } from '../../utils/Experience/equityVesting';
import {
  backfillStockPriceHistory,
  getStockPriceHistory,
  type PriceSeriesPeriod,
} from '../../api/career/offers';
import { toIsoDate } from '../../utils/localDay';

type StockPrices = Parameters<typeof buildEquityVesting>[3];
type StockPriceDates = Parameters<typeof buildEquityVesting>[4];

export const useRoleGrantVesting = (
  exp: Experience,
  allOffers: Offer[],
  stockPrices: StockPrices,
  stockPriceDates: StockPriceDates
) => {
  const linkedOffer = exp.offer ? (allOffers.find((o) => o.id === exp.offer) ?? null) : null;

  // Dated from the role's start date, which is the grant date the Income ledger falls back to.
  const vesting = useMemo(
    () =>
      buildEquityVesting(
        grantSourceOf(exp, linkedOffer),
        exp.start_date,
        toIsoDate(new Date()),
        stockPrices,
        stockPriceDates,
        lastDayOf(exp)
      ),
    [exp, linkedOffer, stockPriceDates, stockPrices]
  );

  const [grantPriceHistory, setGrantPriceHistory] = useState<
    Array<{ as_of: string; price: string }>
  >([]);
  const ticker = vesting?.plan?.ticker ?? null;
  // Only the days the chart can plot, so a four-year grant is not capped by the endpoint's page.
  const grantDate = vesting?.plan?.grantDate ?? null;

  useEffect(() => {
    if (!ticker) {
      setGrantPriceHistory([]);
      return;
    }
    let cancelled = false;
    getStockPriceHistory(ticker, grantDate ?? undefined)
      .then((res) => {
        if (!cancelled) setGrantPriceHistory(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setGrantPriceHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [grantDate, ticker]);

  const fillGrantPriceHistory = useCallback(
    async (period: PriceSeriesPeriod) => {
      if (!ticker) return 0;
      const res = await backfillStockPriceHistory(ticker, period);
      const failure = res.data.failed?.[0];
      if (failure) throw new Error(failure.detail);
      const reloaded = await getStockPriceHistory(ticker, grantDate ?? undefined);
      setGrantPriceHistory(reloaded.data ?? []);
      return res.data.filled?.[0]?.added ?? 0;
    },
    [grantDate, ticker]
  );

  return { linkedOffer, vesting, grantPriceHistory, fillGrantPriceHistory };
};
