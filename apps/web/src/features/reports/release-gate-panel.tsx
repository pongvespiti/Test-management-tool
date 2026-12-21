'use client';

import type { ReleaseGateCriterion, ReleaseGateKey, ReleaseSummaryDTO } from '@tmt/shared';
import { Check, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import {
  buildScope,
  gateActual,
  gateSign,
  gateThreshold,
  verdictCounts,
} from './release-summary-format';

/** Name of a criterion in the language in use. */
function criterionName(key: ReleaseGateKey, t: ReturnType<typeof useT>): string {
  if (key === 'openCritical') return t('Open Critical');
  if (key === 'openMajor') return t('Open Major');
  if (key === 'executedPct') return t('Cases executed');
  return t('Pass rate');
}

/** "All builds" or "1 of 3 builds": which builds the figures cover. */
function scopeText(data: ReleaseSummaryDTO, t: ReturnType<typeof useT>): string {
  const scope = buildScope(data);
  return scope.all
    ? t('All builds')
    : t('{shown} of {count} builds', {
        shown: formatNumber(scope.shown),
        count: formatNumber(scope.count),
      });
}

const PASS = 'border-[#b2f2bb] bg-[#ebfbee] text-[#2b8a3e]';
const FAIL = 'border-[#ffc9c9] bg-[#fff5f5] text-[#c92a2a]';

/** What the pass rate is made of, in plain words (only when it has a figure). */
function PassRateBasis({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  const { passed, verdicts } = verdictCounts(data.progress.counts);
  if (verdicts === 0) return null;
  return (
    <p className="mt-1 text-xs text-foreground/70">
      {scopeText(data, t)} ·{' '}
      {t('OK + OK w/ cond. · {passed} of {verdicts} tested cases', {
        passed: formatNumber(passed),
        verdicts: formatNumber(verdicts),
      })}
    </p>
  );
}

function Criterion({ c, data }: { c: ReleaseGateCriterion; data: ReleaseSummaryDTO }) {
  const t = useT();
  return (
    <li className={cn('rounded-lg border px-4 py-3', c.passed ? PASS : FAIL)}>
      <p className="text-sm text-foreground/80">
        {criterionName(c.key, t)} {gateSign(c)} {gateThreshold(c)}
      </p>
      <p className="mt-0.5 flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums">{gateActual(c)}</span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold">
          {c.passed ? (
            <Check aria-hidden className="size-4" />
          ) : (
            <X aria-hidden className="size-4" />
          )}
          {c.passed ? t('passed') : t('failed')}
        </span>
      </p>
      {c.key === 'passRatePct' && c.actual !== null && <PassRateBasis data={data} />}
    </li>
  );
}

/** Quality gate: READY / NOT READY and the four criteria from the project settings. */
export function ReleaseGatePanel({
  data,
  projectId,
  canEdit,
}: {
  data: ReleaseSummaryDTO;
  projectId: number;
  canEdit: boolean;
}) {
  const t = useT();
  const { gate } = data;
  return (
    <Card
      aria-labelledby="release-gate-title"
      className={cn(
        'gap-3 border-l-4 px-6 py-5',
        gate.ready ? 'border-l-[#2f9e44]' : 'border-l-[#e03131]',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="release-gate-title" className="text-lg font-semibold">
          {t('Quality gate · release {name}', { name: data.release.name })}
        </h2>
        <Badge
          variant="outline"
          className={cn('h-7 gap-1 px-2.5 text-sm font-semibold', gate.ready ? PASS : FAIL)}
        >
          {gate.ready ? <Check aria-hidden /> : <X aria-hidden />}
          {gate.ready ? t('READY to release') : t('NOT READY')}
        </Badge>
        <p className="text-sm text-muted-foreground">
          {t('{met} of {total} criteria met', { met: gate.met, total: gate.criteria.length })}
          {data.lastBuild &&
            ` · ${t('{scope}, newest {name}', { scope: scopeText(data, t), name: data.lastBuild.name })}`}
        </p>
        {canEdit && (
          <Link
            href={`${routes.settingsGeneral(projectId)}#release-gate`}
            className="no-print ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            <Settings aria-hidden className="size-4" />
            {t('Set the criteria')}
          </Link>
        )}
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[576px]:grid-cols-2 xl:grid-cols-4">
        {gate.criteria.map((c) => (
          <Criterion key={c.key} c={c} data={data} />
        ))}
      </ul>
    </Card>
  );
}
