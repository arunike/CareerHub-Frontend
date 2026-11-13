import React, { useMemo } from 'react';
import type { Experience } from '../../types';
import type { ExperienceCompensationSnapshot } from '../../utils/Experience/compensation';
import { buildInternshipParts } from '../../utils/Experience/internshipParts';
import type { useExperienceCompSummaries } from '../../hooks/Experience/useExperienceCompSummaries';
import CompensationBreakdownModal from './CompensationBreakdownModal';

type CompSummaries = ReturnType<typeof useExperienceCompSummaries>;

type Props = {
  experiences: Experience[];
  getCompensationSnapshot: (exp: Experience) => ExperienceCompensationSnapshot | null;
  summary: CompSummaries['internshipCompSummary'];
  snapshots: CompSummaries['internshipCompSnapshots'];
  onClose: () => void;
};

// An aggregate has no single schedule, so these stand in for the per-role inputs.
const AGGREGATE_HOURS_PER_DAY = 8;
const AGGREGATE_DAYS_PER_WEEK = 5;
const AGGREGATE_OVERTIME_MULTIPLIER = 1.5;

const OverallInternshipBreakdownModal: React.FC<Props> = ({
  experiences,
  getCompensationSnapshot,
  summary,
  snapshots,
  onClose,
}) => {
  // Internship pay splits by role the same way full-time pay does.
  const parts = useMemo(
    () =>
      buildInternshipParts(
        experiences
          .filter((exp) => exp.employment_type === 'internship')
          .flatMap((exp) => {
            const snapshot = getCompensationSnapshot(exp);
            if (snapshot?.kind !== 'hourly') return [];
            return [
              {
                key: String(exp.id),
                company: exp.company || 'Role',
                roleTitle: exp.title || '',
                regularPay: snapshot.regularPay,
                overtimePay: snapshot.overtimePay,
              },
            ];
          })
      ),
    [experiences, getCompensationSnapshot]
  );
  const hours = snapshots.reduce((sum, s) => sum + s.estimatedHours, 0);
  const overtimeHours = snapshots.reduce((sum, s) => sum + s.overtimeHours, 0);
  const roleCount = summary.trackedRoleCount;

  return (
    <CompensationBreakdownModal
      open
      onClose={onClose}
      titleText="Overall Internship Earnings Breakdown"
      contextLabel={`Across ${roleCount} internship role${roleCount !== 1 ? 's' : ''}`}
      totalLabel="Combined Internship Earnings"
      totalHint="Sum of all tracked internship earnings across roles."
      kind="hourly"
      overallInternship={{ parts, roleCount, hours }}
      total={summary.total}
      regularPay={summary.regularPay}
      overtimePay={summary.overtimePay}
      estimatedHours={hours}
      hourlyRate={hours > 0 ? summary.total / hours : 0}
      hoursPerDay={AGGREGATE_HOURS_PER_DAY}
      workingDaysPerWeek={AGGREGATE_DAYS_PER_WEEK}
      totalHoursWorked={null}
      overtimeHours={overtimeHours}
      overtimeRate={null}
      overtimeMultiplier={AGGREGATE_OVERTIME_MULTIPLIER}
      effectiveOvertimeRate={0}
      autoCalculatedHours={hours}
      weekdaysWorked={0}
      calculationMode="manual_hours"
      dateRangeLabel={`${snapshots.length} roles combined`}
      totalEarningsOverride={null}
      isMultiPhase={false}
      hourlyDisplayMode="aggregate"
    />
  );
};

export default OverallInternshipBreakdownModal;
