'use client';

import { emptyCounts, type RequirementSource, type TraceabilityRowDTO } from '@tmt/shared';
import { REQUIREMENT_SOURCE_LABELS } from '@/lib/labels';
import { Download, Link2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DefectStatusBadge, ResultBadge } from '@/components/common/badges';
import { EmptyState } from '@/components/common/empty-state';
import { MonoId } from '@/components/common/mono-id';
import { SearchInput } from '@/components/common/list-controls';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { toId } from '@/lib/forms';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import { RequirementSourceBadge } from '@/features/requirements/requirement-badges';
import { VIA_LABELS } from '@/features/requirements/requirement-dialog';
import { useT } from '@/lib/i18n';
import { useTraceabilityReport } from '@/services/reports';
import { formatNumber } from '@/lib/format';
import { routes } from '@/lib/routes';
import { saveTextFile } from '@/lib/save-file';
import { ReportState, SectionCard, StatTile } from './report-ui';
import {
  filterTraceRows,
  needsAttention,
  parseTraceState,
  TRACE_STATE_LABELS,
  TRACE_STATES,
  traceabilityCsv,
  traceChoices,
} from './traceability-format';
import { ExpandToggle } from '@/components/common/expand-toggle';

const ONLY_IN_CASES = 'Only written in cases';
const sourceLabel = (s: string) =>
  s === 'none' ? ONLY_IN_CASES : REQUIREMENT_SOURCE_LABELS[s as RequirementSource];

/** Requirement / Jira key / spec references with their cases, latest results and defects. */
export function TraceabilityTab({
  projectId,
  releaseId,
}: {
  projectId: number;
  releaseId: number | null;
}) {
  const t = useT();
  const query = useTraceabilityReport(projectId, { releaseId });
  const [params, setParams] = useUrlSearchParams();
  const filters = {
    q: params.get('tq') ?? '',
    suiteId: toId(params.get('tsuite')),
    source: params.get('tsource'),
    state: parseTraceState(params.get('tstate')),
  };
  const setFilter = (key: 'tq' | 'tsuite' | 'tsource' | 'tstate', value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value && value !== 'all') next.set(key, value);
      else next.delete(key);
      return next;
    });
  const data = query.data;
  const choices = useMemo(() => traceChoices(data?.rows ?? []), [data]);
  const rows = filterTraceRows(data?.rows ?? [], filters);
  const filtered =
    filters.q.trim() !== '' ||
    filters.suiteId !== null ||
    filters.source !== null ||
    filters.state !== 'all';

  return (
    <ReportState query={query} className="min-h-80">
      {!data || data.rows.length === 0 ? (
        <EmptyState
          icon={<Link2 className="size-6" strokeWidth={1.6} />}
          title={t('No references yet')}
          description={t(
            'Add requirements (Excel, Jira or by hand) and link cases to them, or write requirement ids, Jira keys or spec numbers in the References field of a test case.',
          )}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 min-[576px]:grid-cols-3">
            <StatTile label={t('References')} value={formatNumber(data.rows.length)}>
              <p className="text-sm text-muted-foreground">
                {t('Written in the cases of the project')}
              </p>
            </StatTile>
            <StatTile
              label={t('Need attention')}
              value={formatNumber(data.rows.filter(needsAttention).length)}
            >
              <p className="text-sm text-muted-foreground">
                {t('No case, failed, open defect, or never run')}
              </p>
            </StatTile>
            <StatTile
              label={t('Cases without reference')}
              value={formatNumber(data.casesWithoutReference)}
            >
              <p className="text-sm text-muted-foreground">
                {t('Out of')} {formatNumber(data.totalCases)} {t('cases')}
              </p>
            </StatTile>
          </div>
          <SectionCard
            title={t('Reference → cases → latest result → defects')}
            subtitle={t('Spellings such as “req 1” and “REQ-1” count as one reference.')}
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() => saveTextFile('traceability.csv', traceabilityCsv({ rows }))}
              >
                <Download className="size-4" /> {t('Export CSV')}
              </Button>
            }
          >
            <div
              role="group"
              aria-label={t('Filter references')}
              className="flex flex-wrap items-center gap-2 px-5 pb-3"
            >
              <SearchInput
                placeholder={t('Search references, requirements and cases')}
                aria-label={t('Search references')}
                className="max-w-[320px] flex-[1_1_220px]"
                value={filters.q}
                onValueChange={(v) => setFilter('tq', v)}
              />
              <ComboboxSelect
                aria-label={t('Suite')}
                className="w-[200px]"
                options={choices.suites}
                value={filters.suiteId === null ? null : String(filters.suiteId)}
                onChange={(v) => setFilter('tsuite', v)}
                placeholder={t('All suites')}
                clearLabel={t('All suites')}
                emptyText={t('No suites')}
              />
              <ComboboxSelect
                aria-label={t('Source')}
                className="w-[200px]"
                options={choices.sources.map((v) => ({ value: v, label: t(sourceLabel(v)) }))}
                value={filters.source}
                onChange={(v) => setFilter('tsource', v)}
                placeholder={t('All sources')}
                clearLabel={t('All sources')}
                searchable={false}
              />
              <ComboboxSelect
                aria-label={t('Show')}
                className="w-[210px]"
                options={TRACE_STATES.map((v) => ({ value: v, label: t(TRACE_STATE_LABELS[v]) }))}
                value={filters.state}
                onChange={(v) => setFilter('tstate', v)}
                searchable={false}
              />
              {filtered && (
                <span className="text-sm text-muted-foreground" aria-live="polite">
                  {t('{shown} of {total}', { shown: rows.length, total: data.rows.length })}
                </span>
              )}
            </div>
            <ul className="divide-y" aria-label={t('References')}>
              {rows.map((row) => (
                <ReferenceRow key={row.reference} row={row} projectId={projectId} />
              ))}
            </ul>
            {rows.length === 0 && (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                {t('No reference matches these filters.')}
              </p>
            )}
          </SectionCard>
        </div>
      )}
    </ReportState>
  );
}

function ReferenceRow({ row, projectId }: { row: TraceabilityRowDTO; projectId: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { counts } = row;
  return (
    <li className="px-5 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <ExpandToggle
          open={open}
          label={t(open ? 'Hide cases of {reference}' : 'Show cases of {reference}', {
            reference: row.reference,
          })}
          onClick={() => setOpen((v) => !v)}
        />
        <span className="min-w-[140px] font-medium">{row.reference}</span>
        {row.requirement && (
          <>
            <span className="min-w-0 max-w-72 truncate text-sm">{row.requirement.title}</span>
            <RequirementSourceBadge source={row.requirement.source} />
            {row.requirement.needsReview && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                {t('Review')}
              </span>
            )}
            {row.requirement.externalStatus && (
              <span className="text-sm text-muted-foreground">
                {row.requirement.externalStatus}
              </span>
            )}
          </>
        )}
        {counts.total === 0 ? (
          <span className="text-sm font-semibold text-destructive">{t('No case tests it')}</span>
        ) : (
          <span className="text-sm text-muted-foreground">
            {counts.total} {counts.total === 1 ? 'case' : 'cases'}
          </span>
        )}
        {counts.total > 0 && (
          <div className="w-40">
            <StackedProgress
              counts={{
                ...emptyCounts(),
                ok: counts.passed,
                ng: counts.failed,
                untested: counts.notExecuted + counts.neverRun,
              }}
            />
          </div>
        )}
        {counts.total > 0 && (
          <span className="text-sm text-muted-foreground">
            {counts.passed} {t('passed ·')} {counts.failed} {t('failed ·')}{' '}
            {counts.notExecuted + counts.neverRun} {t('not run')}
          </span>
        )}
        {row.defects.length > 0 && (
          <span className="ml-auto text-sm">
            {row.defects.length} {row.defects.length === 1 ? 'defect' : 'defects'}
            {row.openDefects > 0 && ` (${row.openDefects} open)`}
          </span>
        )}
      </div>
      {open && (
        <div className="mt-3 ml-9 flex flex-col gap-3">
          {row.cases.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('No case is linked to {reference} or cites it in its References.', {
                reference: row.reference,
              })}
            </p>
          )}
          <ul
            aria-label={t('Cases of {reference}', { reference: row.reference })}
            className="flex flex-col gap-1.5"
          >
            {row.cases.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 text-sm">
                <Link
                  href={routes.cases(projectId, { case: c.id })}
                  className="text-primary hover:underline"
                >
                  <MonoId>{c.displayId}</MonoId>
                </Link>
                <span className="min-w-0 flex-1">{c.title}</span>
                <span className="text-muted-foreground">{c.suite.name}</span>
                {row.requirement && (
                  <span className="text-xs text-muted-foreground">{VIA_LABELS[c.via]}</span>
                )}
                {c.status ? (
                  <ResultBadge status={c.status} />
                ) : (
                  <span className="text-muted-foreground">{t('Never run')}</span>
                )}
              </li>
            ))}
          </ul>
          {row.defects.length > 0 && (
            <ul
              aria-label={t('Defects of {reference}', { reference: row.reference })}
              className="flex flex-col gap-1.5"
            >
              {row.defects.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 text-sm">
                  <Link
                    href={routes.defect(projectId, d.id)}
                    className="text-primary hover:underline"
                  >
                    <MonoId>{d.key}</MonoId>
                  </Link>
                  <span className="min-w-0 flex-1">{d.title}</span>
                  <DefectStatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
