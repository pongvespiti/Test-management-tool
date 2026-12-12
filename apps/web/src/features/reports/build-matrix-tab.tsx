'use client';

import type { BuildMatrixDTO, CompareChange } from '@tmt/shared';
import { Download, Layers3 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { EmptyState } from '@/components/common/empty-state';
import { FieldCaption, SegmentedControl } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import { MultiSelect } from '@/components/common/multi-select';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { toId } from '@/lib/forms';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { saveTextFile } from '@/lib/save-file';
import { cn } from '@/lib/utils';
import { useBuilds } from '@/services/builds';
import { useSuites } from '@/services/library';
import { useOptions } from '@/services/options';
import { useReleases } from '@/services/projects';
import { useBuildMatrix } from '@/services/reports';
import {
  filterMatrixRows,
  formatRate,
  MATRIX_FILTERS,
  matrixCsv,
  parseBuildIds,
  parseMatrixFilter,
  type MatrixFilter,
} from './build-matrix-format';
import { CHANGE_LABELS } from './compare-format';
import { HEAD_ROW, ReportState, SectionCard, StatTile, TH } from './report-ui';

const CHANGE_TEXT: Partial<Record<CompareChange, string>> = {
  regression: 'font-semibold text-destructive',
  fixed: 'font-semibold text-emerald-700 dark:text-emerald-400',
};

/** The latest result of every case over several builds, side by side (newest result per build). */
export function BuildMatrixTab({
  projectId,
  releaseId,
}: {
  projectId: number;
  releaseId: number | null;
}) {
  const t = useT();
  const [params, setParams] = useUrlSearchParams();
  const max = useOptions().data?.limits.maxMatrixBuilds;
  const selected = useMemo(
    () => (max ? parseBuildIds(params.get('builds'), max) : []),
    [params, max],
  );
  const suiteId = toId(params.get('suite'));
  const builds = useBuilds(projectId, releaseId);
  const releases = useReleases(projectId);
  const suites = useSuites(projectId);
  const query = useBuildMatrix(projectId, selected, suiteId ?? undefined);

  const releaseName = useMemo(
    () => new Map((releases.data ?? []).map((r) => [r.id, r.name])),
    [releases.data],
  );
  const buildOptions = (builds.data ?? []).map((b) => ({
    value: String(b.id),
    label: `${releaseName.get(b.releaseId) ?? ''} / ${b.name}`.replace(/^ \/ /, ''),
    hint: t('{runs} runs', { runs: b.runCount }),
  }));

  const set = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title={t('Choose the builds')}
        subtitle={t(
          'The latest result of each case on every chosen build, over all its runs. Pick two or more, oldest first.',
        )}
      >
        <div className="grid grid-cols-1 items-end gap-3 min-[768px]:grid-cols-[2fr_1fr]">
          <div>
            <FieldCaption>{t('Builds')}</FieldCaption>
            <MultiSelect
              aria-label={t('Builds to compare')}
              options={buildOptions}
              value={selected.map(String)}
              maxValues={max}
              disabled={max === undefined}
              onChange={(v) => set({ builds: v.length ? v.join(',') : null })}
              placeholder={t('Pick builds')}
              emptyText={t('No builds')}
            />
            {max !== undefined && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('Up to {max} builds, shown in the order you picked them.', { max })}
              </p>
            )}
          </div>
          <div>
            <FieldCaption>{t('Suite')}</FieldCaption>
            <ComboboxSelect
              aria-label={t('Suite')}
              options={(suites.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
              value={suiteId === null ? null : String(suiteId)}
              onChange={(v) => set({ suite: v })}
              placeholder={t('All suites')}
              clearLabel={t('All suites')}
              emptyText={t('No suites')}
            />
          </div>
        </div>
      </SectionCard>

      {selected.length < 2 ? (
        <EmptyState
          icon={<Layers3 className="size-6" strokeWidth={1.6} />}
          title={t('Pick two or more builds')}
          description={t(
            'You will see, for every case, the latest result on each build and whether it got worse or was fixed.',
          )}
        />
      ) : (
        <ReportState query={query} className="min-h-60">
          {query.data && <MatrixResult data={query.data} />}
        </ReportState>
      )}
    </div>
  );
}

function MatrixResult({ data }: { data: BuildMatrixDTO }) {
  const t = useT();
  const [filter, setFilter] = useState<MatrixFilter>('all');
  const rows = filterMatrixRows(data.rows, filter);
  return (
    <div className="flex flex-col gap-6">
      <div
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        role="list"
        aria-label={t('Pass rate per build')}
      >
        {data.builds.map((b) => (
          <div key={b.id} role="listitem">
            <StatTile label={b.name} value={formatRate(b.passRate)}>
              <p className="text-sm text-muted-foreground">
                {t('{ok} OK · {ng} NG · {blocked} Blocked', {
                  ok: b.counts.ok + b.counts.ok_cond,
                  ng: b.counts.ng,
                  blocked: b.counts.blocked,
                })}
              </p>
            </StatTile>
          </div>
        ))}
      </div>
      <SectionCard
        title={t('Latest result per build')}
        subtitle={t('{cases} cases · {regression} regressions · {fixed} fixed', {
          cases: formatNumber(data.rows.length),
          regression: formatNumber(data.summary.regression),
          fixed: formatNumber(data.summary.fixed),
        })}
        flush
        actions={
          <>
            <SegmentedControl
              aria-label={t('Show')}
              value={filter}
              onChange={(v) => setFilter(parseMatrixFilter(v))}
              options={MATRIX_FILTERS}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => saveTextFile('build-matrix.csv', matrixCsv(data, rows))}
            >
              <Download className="size-4" /> {t('Export CSV')}
            </Button>
          </>
        }
      >
        {rows.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">
            {t('No case matches this filter.')}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className={HEAD_ROW}>
                <TableHead className={cn(TH, 'pl-5')}>{t('Case')}</TableHead>
                <TableHead className={TH}>{t('Suite')}</TableHead>
                {data.builds.map((b) => (
                  <TableHead key={b.id} className={TH}>
                    {b.name}
                  </TableHead>
                ))}
                <TableHead className={cn(TH, 'pr-5 text-right')}>{t('Change')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.testCaseId}>
                  <TableCell className="pl-5">
                    <MonoId>{r.displayId}</MonoId> {r.title}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.suite}</TableCell>
                  {r.results.map((s, i) => (
                    <TableCell key={data.builds[i]!.id}>
                      {s ? <ResultBadge status={s} /> : <span>—</span>}
                    </TableCell>
                  ))}
                  <TableCell className={cn('pr-5 text-right text-sm', CHANGE_TEXT[r.change])}>
                    {CHANGE_LABELS[r.change]}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>
    </div>
  );
}
