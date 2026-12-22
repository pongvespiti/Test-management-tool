import {
  DEFECT_SEVERITIES,
  executedOf,
  formatPercent,
  passRateOf,
  progressOf,
  totalOf,
  type DashboardDTO,
  type DashboardRequirementsDTO,
} from '@tmt/shared';
import { DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import Link from 'next/link';
import { StackedProgress } from '@/components/common/stacked-progress';
import { reportLink } from '@/features/reports/report-format';
import { StatTile } from '@/features/reports/report-ui';
import { formatNumber } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { SEVERITY_DOTS } from '@/lib/status';
import { planStatusParts } from './dashboard-format';

/** "14 passing · 2 failing · 1 not covered" (zero parts left out). */
export function requirementParts(r: DashboardRequirementsDTO): string[] {
  return (
    [
      [r.passing, 'passing'],
      [r.failing, 'failing'],
      [r.inProgress, 'in progress'],
      [r.notCovered, 'not covered'],
    ] as const
  )
    .filter(([n]) => n > 0)
    .map(([n, label]) => `${formatNumber(n)} ${translateNow(label)}`);
}

/**
 * Plans by status, execution progress, pass rate, open defects by severity and the requirement
 * coverage (linked to the traceability report).
 */
export function KpiTiles({
  kpis,
  requirements,
  projectId,
  releaseId,
}: {
  kpis: DashboardDTO['kpis'];
  requirements: DashboardRequirementsDTO;
  projectId: number;
  releaseId: number | null;
}) {
  const t = useT();
  const covered = requirements.total - requirements.notCovered;
  const total = totalOf(kpis.counts);
  const executed = executedOf(kpis.counts);
  const planParts = planStatusParts(kpis.plansByStatus);
  const severities = DEFECT_SEVERITIES.filter((s) => kpis.openDefectsBySeverity[s] > 0);

  return (
    <section
      aria-label={t('Key figures')}
      className="grid grid-cols-1 gap-4 min-[576px]:grid-cols-2 xl:grid-cols-5 [&>*:last-child]:min-[576px]:max-xl:col-span-2"
    >
      <StatTile label={t('Test plans')} value={formatNumber(kpis.planCount)}>
        <p className="text-sm text-muted-foreground">
          {planParts.length ? planParts.join(' · ') : t('No test plans yet')}
        </p>
      </StatTile>
      <StatTile
        label={t('Execution progress')}
        value={total === 0 ? '—' : formatPercent(progressOf(kpis.counts))}
      >
        <StackedProgress counts={kpis.counts} height={6} showSummary />
        <p className="text-sm text-muted-foreground">
          {total === 0
            ? t('No run cases yet')
            : t('{done} of {total} run cases executed', {
                done: formatNumber(executed),
                total: formatNumber(total),
              })}
        </p>
      </StatTile>
      <StatTile label={t('Pass rate')} value={formatPercent(passRateOf(kpis.counts), 1)}>
        <p className="text-sm text-muted-foreground">
          {t('Passed ÷ (passed + NG + blocked) · N/A and N/T excluded')}
        </p>
      </StatTile>
      <StatTile label={t('Open defects')} value={formatNumber(kpis.openDefects)}>
        {severities.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('No open defects')}</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {severities.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 text-sm">
                <span
                  aria-hidden
                  className="size-[9px] rounded-full"
                  style={{ background: SEVERITY_DOTS[s] }}
                />
                {kpis.openDefectsBySeverity[s]} {DEFECT_SEVERITY_LABELS[s].toLowerCase()}
              </span>
            ))}
          </div>
        )}
      </StatTile>
      <StatTile
        label={t('Requirements covered')}
        value={
          requirements.total === 0
            ? '—'
            : `${formatNumber(covered)} / ${formatNumber(requirements.total)}`
        }
      >
        <p className="text-sm text-muted-foreground">
          {requirements.total === 0
            ? t('No requirements yet')
            : requirementParts(requirements).join(' · ')}
        </p>
        {requirements.needsReview > 0 && (
          <p className="text-sm font-medium text-[#B45309]">
            {formatNumber(requirements.needsReview)} {t('changed — review the cases')}
          </p>
        )}
        <Link
          href={reportLink(projectId, 'traceability', releaseId)}
          className="text-sm font-semibold text-primary hover:underline"
        >
          {t('Traceability')}
        </Link>
      </StatTile>
    </section>
  );
}
