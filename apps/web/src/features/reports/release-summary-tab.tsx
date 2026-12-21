'use client';

import type { ReleaseSummaryDTO } from '@tmt/shared';
import { Flag } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { StackedProgress } from '@/components/common/stacked-progress';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { toId } from '@/lib/forms';
import { formatNumber, formatPercent } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { notifyError } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useOptions } from '@/services/options';
import { useReleases } from '@/services/projects';
import { downloadReleaseSummary, useReleaseSummary } from '@/services/reports';
import { useProject } from '@/providers/project-provider';
import { ReleaseBuildTable } from './release-build-table';
import { ReleaseDefectsChart } from './release-defects-chart';
import { ReleaseGatePanel } from './release-gate-panel';
import { ReleaseSourceCard } from './release-source-card';
import { excludeValue, pickRelease, progressParts, wholePercent } from './release-summary-format';
import { ReleaseSummaryToolbar } from './release-summary-toolbar';
import { ReportState, StatTile } from './report-ui';

const GOOD = 'text-[#2b8a3e]';

/**
 * Reports › Release summary (the default tab): quality gate, four key figures, defects per build,
 * where defects come from and the per-build table, for one release; prints and exports to Excel.
 */
export function ReleaseSummaryTab({ projectId }: { projectId: number }) {
  const t = useT();
  const { can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const releases = useReleases(projectId);
  const statuses = useOptions().data?.values.defectStatuses;
  const releaseId = pickRelease(toId(params.get('release')), releases.data ?? []);
  const builds = (params.get('builds') ?? '').split(',').map(Number).filter(Boolean);
  const query = { releaseId, builds, exclude: params.get('exclude') ?? undefined };
  const summary = useReleaseSummary(projectId, query);
  const [exporting, setExporting] = useState(false);

  const set = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  const exportExcel = async () => {
    if (!summary.data) return;
    setExporting(true);
    try {
      await downloadReleaseSummary(projectId, query, summary.data.release.name);
    } catch (err) {
      notifyError(err, 'Could not download the workbook');
    } finally {
      setExporting(false);
    }
  };

  const noReleases = releases.isSuccess && releases.data.length === 0;
  return (
    <>
      <ReleaseSummaryToolbar
        releases={releases.data ?? []}
        releaseId={releaseId}
        onRelease={(id) => set({ release: String(id), builds: null })}
        data={summary.data}
        statuses={statuses}
        onBuilds={(ids) => set({ builds: ids.length ? ids.join(',') : null })}
        onNotCounted={(s) => set({ exclude: excludeValue(s) })}
        onExcel={() => void exportExcel()}
        exporting={exporting}
        canExport={can('export')}
      />
      {noReleases ? (
        <EmptyState
          icon={<Flag className="size-6" strokeWidth={1.6} />}
          title={t('No releases yet')}
          description={t('Create a release with its builds to see its summary here.')}
        />
      ) : (
        <ReportState query={summary} className="min-h-80">
          {summary.data && (
            <SummaryContent
              data={summary.data}
              projectId={projectId}
              canEdit={can('manageMembers')}
            />
          )}
        </ReportState>
      )}
    </>
  );
}

function SummaryContent({
  data,
  projectId,
  canEdit,
}: {
  data: ReleaseSummaryDTO;
  projectId: number;
  canEdit: boolean;
}) {
  const t = useT();
  const { progress, defects, gate } = data;
  const parts = progressParts(progress, {
    ok: t('OK (incl. OK w/ cond.)'),
    ng: RESULT_LABELS.ng,
    blocked: RESULT_LABELS.blocked,
  });
  const { maxOpenCritical, maxOpenMajor } = gate.settings;
  const openOk = defects.openCritical <= maxOpenCritical && defects.openMajor <= maxOpenMajor;
  return (
    <div className="flex flex-col gap-6">
      <ReleaseGatePanel data={data} projectId={projectId} canEdit={canEdit} />

      <div className="grid grid-cols-1 gap-4 min-[576px]:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={t('Test progress')}
          value={progress.total === 0 ? '—' : wholePercent(progress.executed / progress.total)}
        >
          <StackedProgress counts={progress.counts} />
          <p className="text-sm text-muted-foreground">
            {[
              t('{executed} of {total} cases', {
                executed: formatNumber(progress.executed),
                total: formatNumber(progress.total),
              }),
              ...parts,
            ].join(' · ')}
          </p>
        </StatTile>
        <StatTile label={t('Defects found')} value={formatNumber(defects.found)}>
          <p className="text-sm text-muted-foreground">
            {t('in {count} builds', { count: defects.buildsWithDefects })}
            {defects.excluded > 0 && ` · ${t('{count} not counted', { count: defects.excluded })}`}
          </p>
        </StatTile>
        <StatTile
          label={t('Open Critical / Major')}
          value={
            <span className={cn(openOk ? GOOD : 'text-destructive')}>
              {defects.openCritical} / {defects.openMajor}
            </span>
          }
        >
          <p className="text-sm text-muted-foreground">
            {t('gate: at most {critical} / {major}', {
              critical: maxOpenCritical,
              major: maxOpenMajor,
            })}
          </p>
        </StatTile>
        <StatTile
          label={t('Closure rate')}
          value={
            <span className={cn(defects.closureRate === 1 && GOOD)}>
              {formatPercent(defects.closureRate)}
            </span>
          }
        >
          <p className="text-sm text-muted-foreground">
            {t('{closed} of {found} closed', { closed: defects.closed, found: defects.found })}
          </p>
        </StatTile>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <ReleaseDefectsChart data={data} />
        <ReleaseSourceCard data={data} />
      </div>

      <ReleaseBuildTable data={data} />
    </div>
  );
}
