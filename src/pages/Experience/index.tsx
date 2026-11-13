import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { buildEarningsReport } from '../../utils/Experience/earningsByYear';
import { useLedgerEarnings } from '../../hooks/Income/useLedgerEarnings';
import { Button, Typography } from 'antd';
import Modal from '../../components/modals/MobileModal';
import { PlusOutlined, RobotOutlined, UserOutlined, InboxOutlined } from '@ant-design/icons';
import { MetricCardsSkeleton, ListSkeleton } from '../../components/feedback/SkeletonLoader';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Experience } from '../../types';
import ExperienceModal from '../../components/Experience/ExperienceModal';
import JDMatcherModal from '../../components/Experience/JDMatcherModal';
import PageShell from '../../components/layout/PageShell';
import { PageState } from '../../components/feedback/PageState';
import RaiseHistoryModal from '../../components/OfferComparison/RaiseHistoryModal';
import TeamHistoryModal from '../../components/Experience/TeamHistoryModal';
import ContactsPanel from '../../components/Contacts/ContactsPanel';
import SchedulePhasesModal from '../../components/Experience/SchedulePhasesModal';
import CompensationBreakdownModal from '../../components/Experience/CompensationBreakdownModal';
import PayGrowthModal from '../../components/Experience/PayGrowthModal';
import PromotionReviewModal from '../../components/Experience/PromotionReviewModal';
import type { OfferLike as Offer } from '../../utils/OfferComparison/calculations';
import { getExperienceCompensationSnapshot } from '../../utils/Experience/compensation';
import { buildEquityVesting, grantSourceOf, lastDayOf } from '../../utils/Experience/equityVesting';
import { splitEquityByVesting } from '../../utils/Experience/vestedEquity';
import { payYearsOf } from '../../utils/Experience/payYears';
import { toIsoDate } from '../../utils/localDay';
import ExperienceAnalyticsPanels from '../../components/Experience/ExperienceAnalyticsPanels';
import ExperienceGroupCard from '../../components/Experience/ExperienceGroupCard';
import { useExperienceData } from '../../hooks/Experience/useExperienceData';
import { buildOfferSelectOptions } from '../../utils/Experience/offerSelectOptions';
import { renderExperienceDescription as renderDescription } from '../../components/Experience/renderExperienceDescription';
import {
  formatDuration,
  formatRoleDateRange,
  getGroupTenure,
  getLatestTeam,
  getTypeDisplay,
} from '../../utils/Experience/experienceDisplay';
import {
  companiesByEmploymentType,
  companyCount,
  durationByEmploymentType,
  fmtDays,
  skillFrequency,
  topSkillsByFrequency,
  totalCareerDuration,
} from '../../utils/Experience/experienceSummaries';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  groupExperiencesByCompany,
  sortExperiencesForDisplay,
} from '../../utils/Experience/experienceUtils';
import { useExperienceCompSummaries } from '../../hooks/Experience/useExperienceCompSummaries';
import { useExperienceMutations } from '../../hooks/Experience/useExperienceMutations';
import { useExperienceDragOrder } from '../../hooks/Experience/useExperienceDragOrder';
import RoleCompBreakdownModal from '../../components/Experience/RoleCompBreakdownModal';
import OverallInternshipBreakdownModal from '../../components/Experience/OverallInternshipBreakdownModal';
import ExperienceImportModal from '../../components/Experience/ExperienceImportModal';

const { Text } = Typography;

const ExperiencePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    experiences,
    setExperiences,
    loading,
    loadError,
    empTypes,
    allOffers,
    stockPrices,
    stockPriceDates,
    fetchExperiences,
    fetchOffersData,
    setAllOffers,
    maybeRefineSkillsWithAI,
    handleDelete,
    handleDeleteAll,
    handleDeleteGroup,
    handleToggleLock,
    handleToggleGroupLock,
    handleTogglePin,
  } = useExperienceData();
  const [modalOpen, setModalOpen] = useState(false);

  const [editingExp, setEditingExp] = useState<Experience | null>(null);
  const [jdModalOpen, setJdModalOpen] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [raiseHistoryExp, setRaiseHistoryExp] = useState<Experience | null>(null);
  const [teamHistoryExp, setTeamHistoryExp] = useState<Experience | null>(null);
  const [contactsExp, setContactsExp] = useState<Experience | null>(null);
  const [schedulePhasesExp, setSchedulePhasesExp] = useState<Experience | null>(null);
  const [compBreakdownExp, setCompBreakdownExp] = useState<Experience | null>(null);
  const [overallCompBreakdownOpen, setOverallCompBreakdownOpen] = useState(false);
  const [overallInternshipBreakdownOpen, setOverallInternshipBreakdownOpen] = useState(false);
  const [payGrowthOpen, setPayGrowthOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [promotionReviewExp, setPromotionReviewExp] = useState<Experience | null>(null);

  const getLinkedOffer = (exp: Experience): Offer | undefined =>
    exp.offer ? allOffers.find((o) => o.id === exp.offer) : undefined;

  const { ledgerByRole } = useLedgerEarnings(
    allOffers as unknown as Array<Record<string, unknown>>,
    experiences as unknown as Array<Record<string, unknown>>
  );

  const getCompensationSnapshot = useCallback(
    (exp: Experience) => {
      const linkedOffer = exp.offer ? allOffers.find((offer) => offer.id === exp.offer) : undefined;
      const snapshot = getExperienceCompensationSnapshot(exp, linkedOffer);
      if (snapshot?.kind !== 'salary') return snapshot;
      // The ledger counts real paychecks, so it replaces the rate-and-days estimate where it exists.
      const ledger = ledgerByRole.get(`experience-${exp.id}`);
      const withLedger = ledger?.length ? { ...snapshot, ledgerYears: ledger } : snapshot;
      // The chip and the breakdown have to hold back the same equity, so one helper decides it.
      const split = splitEquityByVesting(
        payYearsOf(withLedger.ledgerYears, withLedger.earningsYears),
        buildEquityVesting(
          grantSourceOf(exp, linkedOffer),
          exp.start_date,
          toIsoDate(new Date()),
          {},
          {},
          lastDayOf(exp)
        ).plan
      );
      return { ...withLedger, unvestedEquity: split.unvested, vestedByYear: split.vestedByYear };
    },
    [allOffers, ledgerByRole]
  );

  const {
    handleCreateOrUpdate,
    handleExportWrapper,
    importProps,
    handleSaveRaiseHistory,
    handleRaiseHistoryClick,
    handleSaveTeamHistory,
    handleSaveSchedulePhases,
    handleSaveInternshipCompInputs,
    handleSaveVestDates,
    handleSaveGrantPrices,
    handleSaveVestingStopped,
  } = useExperienceMutations({
    experiences,
    allOffers,
    setAllOffers,
    setExperiences,
    fetchExperiences,
    fetchOffersData,
    maybeRefineSkillsWithAI,
    getLinkedOffer,
    setIsImportModalOpen,
    setModalOpen,
    setEditingExp,
    setRaiseHistoryExp,
    setTeamHistoryExp,
    setSchedulePhasesExp,
    setCompBreakdownExp,
    raiseHistoryExp,
    teamHistoryExp,
    schedulePhasesExp,
    compBreakdownExp,
    editingExp,
    setContactsExp,
  });

  const openAddModal = useCallback(() => {
    setEditingExp(null);
    setModalOpen(true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const action = params.get('action');
    if (action === 'create') {
      openAddModal();
    } else if (action === 'import') {
      setIsImportModalOpen(true);
    } else {
      return;
    }
    navigate('/experience', { replace: true });
  }, [location.search, navigate, openAddModal]);

  const openEditModal = (exp: Experience) => {
    setEditingExp(exp);
    setModalOpen(true);
  };

  const handleDuplicateExperience = (exp: Experience) => {
    setEditingExp({
      ...exp,
      id: undefined,
      title: `${exp.title} (Copy)`,
    });
    setModalOpen(true);
  };

  const handleEditFromCompBreakdown = () => {
    if (!compBreakdownExp || compBreakdownExp.is_locked) return;
    const exp = compBreakdownExp;
    setCompBreakdownExp(null);
    openEditModal(exp);
  };

  const offerSelectOptions = useMemo(() => buildOfferSelectOptions(allOffers), [allOffers]);

  const calculateTotalCareerDuration = () => totalCareerDuration(experiences);
  const totalCompanies = companyCount(experiences);
  const durationByType = useMemo(() => durationByEmploymentType(experiences), [experiences]);
  const companiesByType = useMemo(() => companiesByEmploymentType(experiences), [experiences]);
  const fmtMonths = fmtDays;
  const skillCounts = useMemo(() => skillFrequency(experiences), [experiences]);
  const topSkills = useMemo(() => topSkillsByFrequency(skillCounts), [skillCounts]);

  const filteredExperiences = selectedSkill
    ? experiences.filter((exp) => exp.skills?.includes(selectedSkill))
    : experiences;

  const compBreakdownSnapshot = compBreakdownExp ? getCompensationSnapshot(compBreakdownExp) : null;

  // Rates cannot be summed across years; what was actually earned in each one can.
  const fullTimeEarnings = useMemo(
    () =>
      buildEarningsReport(
        experiences.filter((exp) => exp.employment_type === 'full_time'),
        getLinkedOffer,
        getCompensationSnapshot,
        dayjs().format('YYYY-MM-DD')
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [experiences, allOffers, getCompensationSnapshot]
  );
  const {
    fullTimeCompSummary,
    internshipCompSnapshots,
    internshipCompSummary,
    payGrowth,
    payGrowthHeadline,
  } = useExperienceCompSummaries({ experiences, getCompensationSnapshot });

  const groupedExperiences: Experience[][] = groupExperiencesByCompany(
    sortExperiencesForDisplay(filteredExperiences)
  );

  const { sensors, handleDragEnd } = useExperienceDragOrder({
    groupedExperiences,
    setExperiences,
    fetchExperiences,
  });

  return (
    <PageShell
      title={<span className="whitespace-nowrap">Career History</span>}
      subtitle="Roles, skills, compensation, and achievements over time."
      extraActions={
        <Button
          size="large"
          icon={<RobotOutlined />}
          onClick={() => setJdModalOpen(true)}
          className="toolbar-btn text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/25 hover:bg-sky-100 dark:hover:bg-sky-500/10 hover:border-sky-300 shadow-sm"
        >
          Match JD
        </Button>
      }
      onDeleteAll={handleDeleteAll}
      deleteAllLabel="Delete All"
      deleteAllDisabled={!experiences.some((exp) => !exp.is_locked)}
      deleteAllConfirmTitle="Delete all experiences?"
      deleteAllConfirmDescription="This will permanently delete all unlocked experiences."
      onExport={handleExportWrapper}
      exportFilename="experiences"
      onImport={() => setIsImportModalOpen(true)}
      onPrimaryAction={openAddModal}
      primaryActionLabel="Add Experience"
      primaryActionIcon={<PlusOutlined />}
    >
      {/* Analytics Dashboard */}
      {experiences.length > 0 && (
        <ExperienceAnalyticsPanels
          calculateTotalCareerDuration={calculateTotalCareerDuration}
          companiesByType={companiesByType}
          durationByType={durationByType}
          fmtMonths={fmtMonths}
          fullTimeCompSummary={fullTimeCompSummary}
          getTypeDisplay={(value: string) => getTypeDisplay(value, empTypes)}
          internshipCompSummary={internshipCompSummary}
          payGrowth={payGrowth}
          payGrowthHeadline={payGrowthHeadline}
          selectedSkill={selectedSkill}
          setOverallCompBreakdownOpen={setOverallCompBreakdownOpen}
          setOverallInternshipBreakdownOpen={setOverallInternshipBreakdownOpen}
          setPayGrowthOpen={setPayGrowthOpen}
          setSelectedSkill={setSelectedSkill}
          skillCounts={skillCounts}
          topSkills={topSkills}
          totalCompanies={totalCompanies}
        />
      )}

      {loading ? (
        <div className="space-y-6">
          <MetricCardsSkeleton count={4} />
          <ListSkeleton count={3} />
        </div>
      ) : loadError && experiences.length === 0 ? (
        <PageState
          tone="error"
          title="Career history could not be loaded"
          description="Your saved experience was not changed. Check your connection and try again."
          actionLabel="Retry loading career history"
          onAction={() => void fetchExperiences()}
          icon={<InboxOutlined />}
        />
      ) : experiences.length === 0 ? (
        <PageState
          title="No career history yet"
          description="Add a role or import your resume to keep positions, skills, compensation, and achievements together."
          actionLabel="Add experience"
          onAction={openAddModal}
          icon={<InboxOutlined />}
        />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={groupedExperiences.map((g) => g[0].id!)}
            strategy={verticalListSortingStrategy}
          >
            <div className="relative pl-6 md:pl-8">
              <div className="space-y-10 relative z-10">
                {filteredExperiences.length === 0 && selectedSkill && (
                  <div className="text-center px-4 py-10 bg-white/50 dark:bg-ink-900/50 rounded-2xl border border-dashed border-gray-200 dark:border-white/[0.08]">
                    <Text className="text-gray-500 dark:text-ink-400">
                      No timeline events match the selected skill filter.
                    </Text>
                    <div className="mt-2">
                      <Button type="link" onClick={() => setSelectedSkill(null)}>
                        Clear Filter
                      </Button>
                    </div>
                  </div>
                )}
                {groupedExperiences.map((group, groupIdx) => (
                  <ExperienceGroupCard
                    key={group[0].id ?? `group-${groupIdx}`}
                    group={group}
                    groupIdx={groupIdx}
                    groupedExperiences={groupedExperiences}
                    experiences={experiences}
                    empTypes={empTypes}
                    formatDuration={formatDuration}
                    formatRoleDateRange={formatRoleDateRange}
                    getCompensationSnapshot={getCompensationSnapshot}
                    getGroupTenure={getGroupTenure}
                    getLatestTeam={(exp) => getLatestTeam(exp) ?? null}
                    getLinkedOffer={getLinkedOffer}
                    handleDelete={handleDelete}
                    handleDeleteGroup={handleDeleteGroup}
                    handleDuplicateExperience={handleDuplicateExperience}
                    handleRaiseHistoryClick={handleRaiseHistoryClick}
                    handleToggleGroupLock={handleToggleGroupLock}
                    handleToggleLock={handleToggleLock}
                    handleTogglePin={handleTogglePin}
                    openEditModal={openEditModal}
                    renderDescription={renderDescription}
                    setCompBreakdownExp={setCompBreakdownExp}
                    setContactsExp={setContactsExp}
                    setPromotionReviewExp={setPromotionReviewExp}
                    setTeamHistoryExp={setTeamHistoryExp}
                  />
                ))}
              </div>
            </div>
          </SortableContext>
        </DndContext>
      )}

      {raiseHistoryExp && getLinkedOffer(raiseHistoryExp) && (
        <RaiseHistoryModal
          open={!!raiseHistoryExp}
          onClose={() => setRaiseHistoryExp(null)}
          offer={getLinkedOffer(raiseHistoryExp)!}
          companyName={raiseHistoryExp.company}
          roleTitle={raiseHistoryExp.title}
          onSave={handleSaveRaiseHistory}
        />
      )}

      {contactsExp && (
        <Modal
          open={!!contactsExp}
          onCancel={() => setContactsExp(null)}
          width={640}
          footer={null}
          title={
            <div className="flex items-center gap-2">
              <UserOutlined className="text-slate-500 dark:text-ink-400" />
              <span>
                Contacts
                <span className="ml-2 font-normal text-slate-500 dark:text-ink-400">
                  {contactsExp.title} @ {contactsExp.company}
                </span>
              </span>
            </div>
          }
        >
          <ContactsPanel
            experienceId={contactsExp.id!}
            description="People you worked with here, plus anyone recorded on the application that led to this role."
          />
        </Modal>
      )}

      {teamHistoryExp && (
        <TeamHistoryModal
          open={!!teamHistoryExp}
          onClose={() => setTeamHistoryExp(null)}
          experienceName={`${teamHistoryExp.title} @ ${teamHistoryExp.company}`}
          entries={teamHistoryExp.team_history || []}
          onSave={handleSaveTeamHistory}
          isIntern={teamHistoryExp.employment_type === 'internship'}
          expStartDate={teamHistoryExp.start_date}
          expEndDate={teamHistoryExp.end_date}
          expIsCurrent={teamHistoryExp.is_current}
        />
      )}

      {schedulePhasesExp && (
        <SchedulePhasesModal
          open={!!schedulePhasesExp}
          onClose={() => setSchedulePhasesExp(null)}
          experienceName={`${schedulePhasesExp.title} @ ${schedulePhasesExp.company}`}
          phases={schedulePhasesExp.schedule_phases || []}
          onSave={handleSaveSchedulePhases}
          expStartDate={schedulePhasesExp.start_date}
          expEndDate={schedulePhasesExp.end_date}
          expIsCurrent={schedulePhasesExp.is_current}
          expHourlyRate={schedulePhasesExp.hourly_rate}
          expHoursPerDay={schedulePhasesExp.hours_per_day}
          expWorkingDaysPerWeek={schedulePhasesExp.working_days_per_week}
          expOvertimeRate={schedulePhasesExp.overtime_rate}
          expOvertimeMultiplier={schedulePhasesExp.overtime_multiplier}
        />
      )}

      {compBreakdownExp && compBreakdownSnapshot && (
        <RoleCompBreakdownModal
          exp={compBreakdownExp}
          snapshot={compBreakdownSnapshot}
          allOffers={allOffers}
          stockPrices={stockPrices}
          stockPriceDates={stockPriceDates}
          onClose={() => setCompBreakdownExp(null)}
          onEdit={handleEditFromCompBreakdown}
          openSchedulePhases={() => setSchedulePhasesExp(compBreakdownExp)}
          onSaveHourlyInputs={handleSaveInternshipCompInputs}
          onSaveVestDates={handleSaveVestDates}
          onSaveVestingStopped={handleSaveVestingStopped}
          onSaveGrantPrices={handleSaveGrantPrices}
        />
      )}

      {overallCompBreakdownOpen && fullTimeCompSummary.trackedRoleCount > 0 && (
        <CompensationBreakdownModal
          open={overallCompBreakdownOpen}
          onClose={() => setOverallCompBreakdownOpen(false)}
          titleText="Overall Full-Time Pay Breakdown"
          contextLabel={`Across ${fullTimeCompSummary.trackedRoleCount} full-time role${fullTimeCompSummary.trackedRoleCount !== 1 ? 's' : ''}`}
          overallEarnings={fullTimeEarnings}
          kind="salary"
          total={fullTimeCompSummary.total}
          base={fullTimeCompSummary.base}
          bonus={fullTimeCompSummary.bonus}
          equity={fullTimeCompSummary.equity}
        />
      )}

      {payGrowthOpen && (
        <PayGrowthModal
          open={payGrowthOpen}
          onClose={() => setPayGrowthOpen(false)}
          summary={payGrowth}
          getSnapshot={getCompensationSnapshot}
        />
      )}

      {overallInternshipBreakdownOpen && internshipCompSummary.trackedRoleCount > 0 && (
        <OverallInternshipBreakdownModal
          experiences={experiences}
          getCompensationSnapshot={getCompensationSnapshot}
          summary={internshipCompSummary}
          snapshots={internshipCompSnapshots}
          onClose={() => setOverallInternshipBreakdownOpen(false)}
        />
      )}

      <ExperienceModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSave={handleCreateOrUpdate}
        experience={editingExp}
        experiences={experiences}
        employmentTypes={empTypes}
        offers={offerSelectOptions}
      />

      <JDMatcherModal open={jdModalOpen} onCancel={() => setJdModalOpen(false)} />

      <PromotionReviewModal
        open={!!promotionReviewExp}
        experience={promotionReviewExp}
        onClose={() => setPromotionReviewExp(null)}
      />

      <ExperienceImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        importProps={importProps}
      />
    </PageShell>
  );
};

export default ExperiencePage;
