import { moneyUpToCents, moneyWhole as money } from '../../utils/Income/format';
import { DollarOutlined, RightOutlined, TeamOutlined } from '@ant-design/icons';
import { payYearsOf } from '../../utils/Experience/payYears';
import { earnedTotal } from '../../utils/Experience/vestedEquity';
import type { ExperienceCompensationSnapshot } from '../../utils/Experience/compensation';
import type { RoleDateLabel } from '../../utils/Experience/roleTimeline';

const META_TEXT = 'text-[12.5px] leading-5';
const MONEY_PILL =
  'inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10 px-3 text-[12.5px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 transition-colors hover:border-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-500/10 sm:min-h-7 sm:w-auto sm:justify-start sm:px-2.5';
const MONEY_STATIC =
  'inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-emerald-200/60 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/10 px-2.5 py-0.5 text-[12.5px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300';

const Dot = ({ className = '' }: { className?: string }) => (
  <span className={`text-slate-300 dark:text-ink-600 ${className}`}>·</span>
);

const RoleMetaRow = ({
  dates,
  location,
  teamChip,
  comp,
  employmentType,
  hourlyRate,
  onOpenBreakdown,
  describedRole,
  showLength = true,
}: {
  dates: RoleDateLabel;
  location?: string | null;
  // Internships only; other roles show the team on its own line.
  teamChip?: string | null;
  comp: ExperienceCompensationSnapshot | null;
  employmentType?: string;
  hourlyRate?: number | string | null;
  onOpenBreakdown: () => void;
  describedRole: string;
  // Off where the desktop rail prints this role's length; the phone rail is a bare dot, so it stays there.
  showLength?: boolean;
}) => {
  const isInternship = employmentType === 'internship';
  // A role yet to start says when it starts, which the rail does not.
  const lengthOnRail = !showLength && !dates.notStarted;
  const hourly = comp?.kind === 'hourly' ? comp : null;
  const salary = comp?.kind === 'salary' ? comp : null;
  const payYears = payYearsOf(salary?.ledgerYears, salary?.earningsYears);

  const earnings = (total: number, title: string, maximumFractionDigits = 0) => (
    <button
      type="button"
      onClick={onOpenBreakdown}
      title={title}
      aria-label={`${title} for ${describedRole}`}
      className={MONEY_PILL}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <DollarOutlined
          className="shrink-0 text-emerald-500 dark:text-emerald-400"
          style={{ fontSize: 11 }}
        />
        <span className="truncate">
          {maximumFractionDigits === 2 ? moneyUpToCents(total) : money(total)} total earnings
        </span>
      </span>
      {/* antd's .anticon sets display unlayered, so Tailwind can only hide a wrapper. */}
      <span className="shrink-0 text-[9px] text-emerald-600/70 dark:text-emerald-300 sm:hidden">
        <RightOutlined />
      </span>
    </button>
  );

  // Only for a role with no dates at all: a future one has earned nothing, which is a total of 0.
  const rate = (total: number) => (
    <button
      type="button"
      onClick={onOpenBreakdown}
      title="View pay structure breakdown"
      aria-label={`View pay structure breakdown for ${describedRole}`}
      className={MONEY_PILL}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <DollarOutlined
          className="shrink-0 text-emerald-500 dark:text-emerald-400"
          style={{ fontSize: 11 }}
        />
        <span className="truncate">{money(total)} a year</span>
      </span>
      <span className="shrink-0 text-[9px] text-emerald-600/70 dark:text-emerald-300 sm:hidden">
        <RightOutlined />
      </span>
    </button>
  );

  return (
    <div className="mt-1.5 space-y-1.5">
      <div
        className={`flex flex-col gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2 ${META_TEXT}`}
      >
        <span className="flex min-w-0 flex-col gap-y-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
          <span className="whitespace-nowrap font-medium tabular-nums text-slate-600 dark:text-ink-200">
            {dates.range}
          </span>
          {dates.detail && (
            <>
              <Dot className={`hidden sm:inline ${lengthOnRail ? 'md:hidden' : ''}`} />
              <span
                className={`tabular-nums text-slate-400 dark:text-ink-500 ${lengthOnRail ? 'md:hidden' : ''}`}
              >
                {dates.detail}
              </span>
            </>
          )}
        </span>
        {location && (
          <>
            <Dot className="hidden sm:inline" />
            <span className="min-w-0 truncate text-slate-500 dark:text-ink-400">{location}</span>
          </>
        )}
        {teamChip && (
          <>
            <Dot className="hidden sm:inline" />
            <span className="inline-flex min-w-0 items-center gap-1 text-slate-500 dark:text-ink-400">
              <TeamOutlined
                className="shrink-0 text-slate-300 dark:text-ink-600"
                style={{ fontSize: 11 }}
              />
              <span className="truncate">{teamChip}</span>
            </span>
          </>
        )}
      </div>

      {isInternship && hourly && earnings(hourly.total, 'View internship earnings breakdown', 2)}

      {isInternship && !hourly && hourlyRate != null && (
        <div className={MONEY_STATIC}>
          <DollarOutlined
            className="shrink-0 text-emerald-500 dark:text-emerald-400"
            style={{ fontSize: 11 }}
          />
          <span className="truncate">${Number(hourlyRate).toFixed(2)}/hr</span>
        </div>
      )}

      {!isInternship && salary && employmentType === 'full_time' && (
        <div className="flex min-w-0">
          {/* Earned across the whole stint where the dates allow it, not the current annual rate. */}
          {payYears.length
            ? earnings(earnedTotal(payYears, salary.vestedByYear), 'View pay structure breakdown')
            : dates.notStarted
              ? earnings(0, 'View pay structure breakdown')
              : rate(salary.total)}
        </div>
      )}

      {!isInternship && salary && employmentType !== 'full_time' && (
        <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 ${META_TEXT}`}>
          <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {money(salary.base)} base
          </span>
          {salary.bonus > 0 && (
            <>
              <Dot className="hidden sm:inline" />
              <span className="tabular-nums text-slate-500 dark:text-ink-400">
                + {money(salary.bonus)} bonus
              </span>
            </>
          )}
          {salary.equity > 0 && (
            <>
              <Dot className="hidden sm:inline" />
              <span className="tabular-nums text-slate-500 dark:text-ink-400">
                + {money(salary.equity)} RSU/yr
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default RoleMetaRow;
