import React from 'react';
import type { Experience } from '../../types';
import type { OfferLike as Offer } from '../../utils/OfferComparison/calculations';
import type { ExperienceCompensationSnapshot } from '../../utils/Experience/compensation';
import { lastDayOf } from '../../utils/Experience/equityVesting';
import { useRoleGrantVesting } from '../../hooks/Experience/useRoleGrantVesting';
import CompensationBreakdownModal from './CompensationBreakdownModal';

type BreakdownProps = React.ComponentProps<typeof CompensationBreakdownModal>;

type Props = {
  exp: Experience;
  snapshot: ExperienceCompensationSnapshot;
  allOffers: Offer[];
  stockPrices: Parameters<typeof useRoleGrantVesting>[2];
  stockPriceDates: Parameters<typeof useRoleGrantVesting>[3];
  onClose: () => void;
  onEdit: () => void;
  openSchedulePhases: () => void;
  onSaveHourlyInputs: NonNullable<BreakdownProps['onSaveHourlyInputs']>;
  onSaveVestDates: NonNullable<BreakdownProps['onSaveVestDates']>;
  onSaveVestingStopped: NonNullable<BreakdownProps['onSaveVestingStopped']>;
  onSaveGrantPrices: NonNullable<BreakdownProps['onSaveGrantPrices']>;
};

const VEST_DATES_LOCKED =
  'This role is locked, so its vest dates cannot be moved. Unlock it on the role card to record the dates payroll used.';
const VESTING_STOPPED_LOCKED =
  'This role is locked, so the day its grant stopped vesting cannot be changed. Unlock it on the role card to record a leaving date.';
const GRANT_PRICES_LOCKED =
  'This role is locked, so its prices cannot be changed. Unlock it on the role card to record a buyback price.';

const RoleCompBreakdownModal: React.FC<Props> = ({
  exp,
  snapshot,
  allOffers,
  stockPrices,
  stockPriceDates,
  onClose,
  onEdit,
  openSchedulePhases,
  onSaveHourlyInputs,
  onSaveVestDates,
  onSaveVestingStopped,
  onSaveGrantPrices,
}) => {
  const { linkedOffer, vesting, grantPriceHistory, fillGrantPriceHistory } = useRoleGrantVesting(
    exp,
    allOffers,
    stockPrices,
    stockPriceDates
  );
  const locked = Boolean(exp.is_locked);
  const isInternship = exp.employment_type === 'internship';

  return (
    <CompensationBreakdownModal
      open
      onClose={onClose}
      companyName={exp.company}
      roleTitle={exp.title}
      onEdit={isInternship || locked ? undefined : onEdit}
      editLabel="Edit role"
      hourlyStartDate={exp.start_date}
      hourlyEndDate={exp.end_date}
      hourlyIsCurrent={exp.is_current}
      onSaveHourlyInputs={isInternship && !locked ? onSaveHourlyInputs : undefined}
      openSchedulePhases={openSchedulePhases}
      equityVesting={vesting}
      grantPriceHistory={grantPriceHistory}
      onFillGrantPriceHistory={fillGrantPriceHistory}
      onSaveVestDates={locked ? undefined : onSaveVestDates}
      vestDatesLockedReason={locked ? VEST_DATES_LOCKED : undefined}
      roleLastDay={lastDayOf(exp)}
      grantStoppedOn={linkedOffer?.equity_vesting_stopped_on ?? null}
      onSaveVestingStopped={locked ? undefined : onSaveVestingStopped}
      vestingStoppedLockedReason={locked ? VESTING_STOPPED_LOCKED : undefined}
      onSaveGrantPrices={locked ? undefined : onSaveGrantPrices}
      grantPricesLockedReason={locked ? GRANT_PRICES_LOCKED : undefined}
      {...snapshot}
    />
  );
};

export default RoleCompBreakdownModal;
