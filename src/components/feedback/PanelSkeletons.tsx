import React from 'react';

import { SkeletonBlock } from './SkeletonLoader';

// Announced, or a screen reader hears an empty panel while the rows are still coming.
const Busy: React.FC<{ label: string; className?: string; children: React.ReactNode }> = ({
  label,
  className = '',
  children,
}) => (
  <div role="status" aria-live="polite" aria-busy="true">
    {/* Outside the staggered box, or it counts as the first child and shifts every delay. */}
    <span className="sr-only">{label}</span>
    <div className={className}>{children}</div>
  </div>
);

export const PanelRowsSkeleton: React.FC<{ rows?: number; label?: string }> = ({
  rows = 4,
  label = 'Loading',
}) => (
  <Busy label={label} className="motion-stagger space-y-2">
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-white/[0.07] bg-white dark:bg-ink-900 px-4 py-3"
      >
        <SkeletonBlock width="34px" height="34px" circle className="shrink-0 opacity-90" />
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonBlock width="55%" height="0.9rem" />
          <SkeletonBlock width="35%" height="0.7rem" className="opacity-60" />
        </div>
        <SkeletonBlock width="56px" height="1.35rem" className="shrink-0 rounded-full opacity-70" />
      </div>
    ))}
  </Busy>
);

export const InlineLinesSkeleton: React.FC<{ lines?: number; label?: string }> = ({
  lines = 3,
  label = 'Loading',
}) => {
  const widths = ['82%', '64%', '73%', '55%'];

  return (
    <Busy label={label} className="motion-stagger space-y-2">
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <SkeletonBlock width="14px" height="14px" circle className="shrink-0 opacity-60" />
          <SkeletonBlock width={widths[idx % widths.length]} height="0.7rem" />
        </div>
      ))}
    </Busy>
  );
};

// Pixels, not percentages: the bars sit in an auto-height row, where a percentage collapses.
const BAR_HEIGHTS = ['48px', '92px', '62px', '124px', '78px', '108px', '56px'];

export const ChartSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading chart' }) => (
  <Busy label={label} className="flex w-full flex-col justify-end gap-3">
    <div className="flex items-end justify-between gap-2 sm:gap-3">
      {BAR_HEIGHTS.map((height, idx) => (
        <SkeletonBlock key={idx} width="100%" height={height} className="rounded-t-lg" />
      ))}
    </div>
    <SkeletonBlock width="100%" height="1px" className="rounded-none opacity-80" />
    <div className="flex justify-between gap-2">
      {BAR_HEIGHTS.map((_, idx) => (
        <SkeletonBlock key={idx} width="26px" height="0.5rem" className="opacity-50" />
      ))}
    </div>
  </Busy>
);

export const ChartPanelSkeleton: React.FC = () => (
  <div className="min-h-60 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 p-5 shadow-sm">
    <ChartSkeleton />
  </div>
);
