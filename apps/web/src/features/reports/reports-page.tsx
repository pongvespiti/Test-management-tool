'use client';

import {
  Bug,
  CalendarRange,
  ChartLine,
  Flag,
  GitCompareArrows,
  Layers3,
  Grid3x3,
  Link2,
  RotateCcw,
  Star,
  Target,
} from 'lucide-react';
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { ReleaseSelect } from '@/components/common/release-select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { SegmentedControl } from '@/components/common/list-controls';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { usePlans } from '@/services/plans';
import { toId } from '@/lib/forms';
import { useProject } from '@/providers/project-provider';
import { BuildMatrixTab } from './build-matrix-tab';
import { CompareTab } from './compare-tab';
import { CoverageTab } from './coverage-tab';
import { DefectsTab } from './defects-tab';
import { ReleaseSummaryTab } from './release-summary-tab';
import { ReleasesTab } from './releases-tab';
import { parseDays, parseTab, scopeNote, TAB_SCOPE, type ReportTab } from './report-format';
import { ReopensTab } from './reopens-tab';
import { ScheduleTab } from './schedule-tab';
import { SummaryReport } from './summary-report';
import { TraceabilityTab } from './traceability-tab';
import { TrendTab } from './trend-tab';

const TAB_ITEMS: { value: ReportTab; label: string; icon: ReactNode; isNew?: boolean }[] = [
  { value: 'release', label: 'Release summary', icon: <Star />, isNew: true },
  { value: 'trend', label: 'Trend', icon: <ChartLine /> },
  { value: 'summary', label: 'Summary report', icon: <Grid3x3 /> },
  { value: 'schedule', label: 'Schedule', icon: <CalendarRange /> },
  { value: 'defects', label: 'Defects', icon: <Bug /> },
  { value: 'reopens', label: 'Reopens', icon: <RotateCcw /> },
  { value: 'compare', label: 'Compare', icon: <GitCompareArrows /> },
  { value: 'builds', label: 'By build', icon: <Layers3 /> },
  { value: 'releases', label: 'Releases', icon: <Flag /> },
  { value: 'coverage', label: 'Coverage', icon: <Target /> },
  { value: 'traceability', label: 'Traceability', icon: <Link2 /> },
];

/** Underlined tabs as in the approved mockup (instead of the default pill tabs). */
const TAB_LIST =
  'h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0';
const TAB_TRIGGER =
  'h-10 flex-none rounded-none border-0 border-b-2 border-transparent px-3 text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

/** Execution trend, defects, release comparison and coverage for a release / plan scope. */
export function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <Reports />
    </Suspense>
  );
}

function Reports() {
  const t = useT();
  const { project, projectId } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const tab = parseTab(params.get('tab'));
  const releaseId = toId(params.get('release'));
  const requestedPlan = toId(params.get('plan'));
  const periods = useOptions().data?.reportPeriods;
  const days = periods ? parseDays(params.get('days'), periods) : null;
  const plans = usePlans(projectId, releaseId);
  const uses = TAB_SCOPE[tab];
  const tabList = useRef<HTMLDivElement>(null);

  // The strip scrolls sideways on a narrow screen: keep the open tab in view (a link or a reload
  // can open a tab that is off to the right).
  useEffect(() => {
    const active = tabList.current?.querySelector<HTMLElement>('[role=tab][data-state=active]');
    active?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  // A plan outside the chosen release does not count.
  const planList = useMemo(() => plans.data ?? [], [plans.data]);
  const planInScope = planList.some((p) => p.id === requestedPlan);
  const planId = requestedPlan !== null && (planInScope || plans.isPending) ? requestedPlan : null;

  const update = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  const note = scopeNote(tab, planId !== null);
  const scope = { releaseId, planId: uses.plan ? planId : null };

  return (
    <>
      <PageHeader
        help="reports"
        title="Reports"
        subtitle={`${project.name} · ${t('release summary, trend, summary report, defects, releases, coverage and traceability')}`}
      />
      <Tabs
        value={tab}
        onValueChange={(v) => update({ tab: v === 'release' ? null : v })}
        className="gap-0"
      >
        <ScrollEdges className="no-print">
          <TabsList ref={tabList} data-scroll className={TAB_LIST}>
            {TAB_ITEMS.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className={TAB_TRIGGER}>
                {item.icon}
                {t(item.label)}
                {item.isNew && (
                  <Badge
                    variant="secondary"
                    className="h-4 px-1.5 text-[10px] font-medium text-primary"
                  >
                    {t('new')}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </ScrollEdges>

        {tab !== 'release' && (
          <div
            role="group"
            aria-label={t('Report scope')}
            className="my-5 flex flex-wrap items-center gap-3"
          >
            <div className="w-[220px]">
              <label htmlFor="reports-release" className="sr-only">
                {t('Release')}
              </label>
              <ReleaseSelect
                id="reports-release"
                projectId={projectId}
                placeholder={t('All releases')}
                value={releaseId}
                onChange={(id) => update({ release: id ? String(id) : null, plan: null })}
                disabled={!uses.release}
              />
            </div>
            <ComboboxSelect
              aria-label={t('Test plan')}
              className="w-[320px] max-w-full"
              options={planList.map((p) => ({
                value: String(p.id),
                label: `${p.docNo} · ${p.title}`,
              }))}
              value={planId === null ? null : String(planId)}
              onChange={(v) => update({ plan: v })}
              placeholder={releaseId ? t('All plans of the release') : t('All plans')}
              clearLabel={releaseId ? t('All plans of the release') : t('All plans')}
              emptyText={t('No plans')}
              disabled={!uses.plan}
            />
            {uses.days && periods && (
              <SegmentedControl
                aria-label={t('Period')}
                value={String(days)}
                onChange={(v) => update({ days: Number(v) === periods.defaultDays ? null : v })}
                options={periods.days.map((d) => ({
                  value: String(d),
                  label: t('{days} days', { days: d }),
                }))}
              />
            )}
            {note && <p className="text-sm text-muted-foreground">{note}</p>}
          </div>
        )}

        <TabsContent value="release">
          <ReleaseSummaryTab projectId={projectId} />
        </TabsContent>

        <TabsContent value="trend">
          {days !== null && <TrendTab projectId={projectId} scope={scope} days={days} />}
        </TabsContent>
        <TabsContent value="summary">
          <SummaryReport projectId={projectId} releaseId={releaseId} planId={planId} />
        </TabsContent>
        <TabsContent value="schedule">
          <ScheduleTab projectId={projectId} releaseId={releaseId} />
        </TabsContent>
        <TabsContent value="defects">
          {days !== null && <DefectsTab projectId={projectId} releaseId={releaseId} days={days} />}
        </TabsContent>
        <TabsContent value="reopens">
          <ReopensTab projectId={projectId} releaseId={releaseId} />
        </TabsContent>
        <TabsContent value="compare">
          <CompareTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="builds">
          <BuildMatrixTab projectId={projectId} releaseId={releaseId} />
        </TabsContent>
        <TabsContent value="releases">
          <ReleasesTab />
        </TabsContent>
        <TabsContent value="coverage">
          <CoverageTab projectId={projectId} releaseId={releaseId} />
        </TabsContent>
        <TabsContent value="traceability">
          <TraceabilityTab projectId={projectId} releaseId={releaseId} />
        </TabsContent>
      </Tabs>
    </>
  );
}
