import { confirmDestructive } from '../modals/confirmDestructive';
import React from 'react';
import { Button, Dropdown, Grid, Typography } from 'antd';
import type { MenuProps } from 'antd';
import {
  DeleteOutlined,
  DownOutlined,
  DownloadOutlined,
  MoreOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import YearFilter from '../inputs/YearFilter';
import { useExport } from './ExportButton';

interface PageActionToolbarProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  // A count rides the title line, because the subtitle has to say what the page is for.
  count?: number;
  // Names what is being counted, for a screen reader that cannot see the title beside it.
  countLabel?: string;
  selectedYear?: number | 'all';
  onYearChange?: (year: number | 'all') => void;
  availableYears?: number[];
  allowAllYears?: boolean;
  // Controls that change what you are looking at (view switches, filters).
  extraActions?: React.ReactNode;
  // Verbs, kept away from the filters so neither is mistaken for the other.
  secondaryActions?: React.ReactNode;
  // The same verbs as menu entries; a phone folds them into More.
  secondaryMenuItems?: MenuProps['items'];
  // The one control worth permanent space, e.g. a list/calendar switch.
  viewSwitch?: React.ReactNode;
  onDeleteAll?: () => void;
  deleteAllLabel?: string;
  deleteAllDisabled?: boolean;
  deleteAllConfirmTitle?: string;
  deleteAllConfirmDescription?: string;
  onExport?: (format: string) => Promise<{ data: Blob; headers: Record<string, string> }>;
  exportFilename?: string;
  exportLabel?: string;
  onImport?: () => void;
  importLabel?: string;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  primaryActionIcon?: React.ReactNode;
  primaryActionLoading?: boolean;
  singleRowDesktop?: boolean;
}

const PageActionToolbar: React.FC<PageActionToolbarProps> = ({
  title,
  subtitle,
  count,
  countLabel,
  selectedYear,
  onYearChange,
  availableYears = [],
  allowAllYears = true,
  extraActions,
  secondaryActions,
  secondaryMenuItems,
  viewSwitch,
  onDeleteAll,
  deleteAllLabel = 'Delete All',
  deleteAllDisabled = false,
  deleteAllConfirmTitle,
  deleteAllConfirmDescription,
  onExport,
  exportFilename = 'export',
  exportLabel = 'Export',
  onImport,
  importLabel = 'Import',
  onPrimaryAction,
  primaryActionLabel = 'Add',
  primaryActionIcon = <PlusOutlined />,
  primaryActionLoading = false,
  singleRowDesktop = false,
}) => {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const countNode =
    typeof count === 'number' ? (
      <span className="ml-2.5 inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 align-middle text-xs font-semibold leading-5 tracking-normal tabular-nums text-slate-600 dark:border-white/[0.08] dark:bg-ink-900 dark:text-ink-200">
        <span aria-hidden="true">{count.toLocaleString()}</span>
        {/* The number alone is read out of context, so the noun goes to a screen reader. */}
        <span className="sr-only">{`${count.toLocaleString()} ${countLabel ?? 'items'}`}</span>
      </span>
    ) : null;

  const yearFilterNode =
    typeof selectedYear !== 'undefined' && onYearChange ? (
      <YearFilter
        selectedYear={selectedYear}
        onYearChange={onYearChange}
        availableYears={availableYears}
        allowAllYears={allowAllYears}
        className="toolbar-select"
        size="large"
      />
    ) : null;

  const primaryActionNode = onPrimaryAction ? (
    <Button
      className="toolbar-btn"
      size="large"
      type="primary"
      icon={primaryActionIcon}
      onClick={() => onPrimaryAction?.()}
      loading={primaryActionLoading}
    >
      {primaryActionLabel}
    </Button>
  ) : null;

  const exportMenu = useExport(
    onExport ?? (async () => ({ data: new Blob(), headers: {} })),
    exportFilename
  );

  const confirmDeleteAll = () => {
    if (!onDeleteAll) return;
    if (!deleteAllConfirmTitle) {
      onDeleteAll();
      return;
    }
    confirmDestructive({
      title: deleteAllConfirmTitle,
      content: deleteAllConfirmDescription,
      okText: deleteAllLabel,
      onOk: onDeleteAll,
    });
  };

  const dataMenuItems: MenuProps['items'] = [
    ...(isMobile && secondaryMenuItems?.length
      ? [...secondaryMenuItems, { type: 'divider' as const, key: 'verbs-divider' }]
      : []),
    onImport
      ? { key: 'import', icon: <UploadOutlined />, label: importLabel, onClick: () => onImport() }
      : null,
    onExport
      ? {
          key: 'export',
          icon: <DownloadOutlined />,
          label: exportLabel,
          children: exportMenu.items,
        }
      : null,
    (onImport || onExport) && onDeleteAll ? { type: 'divider' as const, key: 'divider' } : null,
    onDeleteAll
      ? {
          key: 'delete',
          icon: <DeleteOutlined />,
          label: deleteAllLabel,
          danger: true,
          disabled: deleteAllDisabled,
          onClick: confirmDeleteAll,
        }
      : null,
  ].filter(Boolean) as MenuProps['items'];

  const hasDataMenu = Boolean(dataMenuItems && dataMenuItems.length > 0);

  // Labelled: an unlabelled dot menu hid Import and Export completely.
  const dataMenuIconNode = hasDataMenu ? (
    <Dropdown menu={{ items: dataMenuItems }} trigger={['click']} placement="bottomRight">
      <Button
        className="page-toolbar-mobile-more"
        icon={<MoreOutlined />}
        aria-label="Import, export and bulk actions"
      />
    </Dropdown>
  ) : null;

  const dataMenuNode = hasDataMenu ? (
    <Dropdown menu={{ items: dataMenuItems }} trigger={['click']} placement="bottomRight">
      <Button className="toolbar-btn" size="large" icon={<MoreOutlined />}>
        More <DownOutlined className="text-[10px]" />
      </Button>
    </Dropdown>
  ) : null;

  const hasOtherFilters = Boolean(yearFilterNode || extraActions);
  // Alone, the view switch belongs on the title line rather than in an empty filter band.
  const hoistViewSwitch = Boolean(viewSwitch) && !hasOtherFilters;
  const hasFilterRow = hasOtherFilters || (Boolean(viewSwitch) && !hoistViewSwitch);

  if (isMobile) {
    return (
      <div className="space-y-3">
        {/* Rides the title line; its own row stranded it at half width or added a bar of chrome. */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* The count flows with the title text, or it floats mid-air beside a wrapped one. */}
            <Typography.Title
              level={1}
              className="text-balance"
              // No literal colour: an inline one beats every dark rule and painted this black on black.
              style={{
                margin: 0,
                fontWeight: 740,
                letterSpacing: '-0.015em',
                lineHeight: 1.08,
              }}
            >
              {title}
              {countNode}
            </Typography.Title>
            {subtitle ? (
              <Typography.Text
                type="secondary"
                style={{ fontSize: '13px', display: 'block', marginTop: '4px' }}
              >
                {subtitle}
              </Typography.Text>
            ) : null}
          </div>
          {dataMenuIconNode}
        </div>

        {primaryActionNode ? (
          <div className="page-toolbar-mobile-primary">{primaryActionNode}</div>
        ) : null}

        {/* Verbs get their own row only when the page gave us no menu entries for them. */}
        {secondaryActions && !secondaryMenuItems?.length ? (
          <div className="page-toolbar-mobile-verbs">{secondaryActions}</div>
        ) : null}

        {viewSwitch ? <div className="page-toolbar-mobile-view">{viewSwitch}</div> : null}

        {yearFilterNode || extraActions ? (
          <div className="page-toolbar-mobile-filters">
            {yearFilterNode}
            {extraActions}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`page-toolbar ${singleRowDesktop ? 'page-toolbar-single-row' : ''}`.trim()}>
      {exportMenu.contextHolder}
      <div className="page-toolbar-heading">
        <div className="flex items-center gap-4">
          <div className="min-w-0">
            <Typography.Title
              level={1}
              className="text-balance"
              // No literal colour: an inline one beats every dark rule and painted this black on black.
              style={{
                margin: 0,
                fontWeight: 740,
                letterSpacing: '-0.015em',
                lineHeight: 1.08,
              }}
            >
              {title}
              {countNode}
            </Typography.Title>
            {subtitle ? (
              <Typography.Text
                type="secondary"
                style={{ fontSize: '14px', display: 'block', marginTop: '2px' }}
              >
                {subtitle}
              </Typography.Text>
            ) : null}
          </div>
        </div>
      </div>

      {singleRowDesktop ? (
        // View, then filters, then verbs: "what am I looking at" before "what can I do".
        <div className="page-toolbar-actions">
          {viewSwitch}
          {yearFilterNode}
          {extraActions}
          {secondaryActions}
          {dataMenuNode}
          {primaryActionNode}
        </div>
      ) : (
        <>
          {primaryActionNode || dataMenuNode || secondaryActions || hoistViewSwitch ? (
            <div className="page-toolbar-actions page-toolbar-actions-primary">
              {hoistViewSwitch ? viewSwitch : null}
              {secondaryActions}
              {dataMenuNode}
              {primaryActionNode}
            </div>
          ) : null}
          {hasFilterRow ? (
            <div className="page-toolbar-filters">
              {hoistViewSwitch ? null : viewSwitch}
              {yearFilterNode}
              {extraActions}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default PageActionToolbar;
