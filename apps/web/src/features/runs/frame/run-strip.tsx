'use client';

import {
  executedOf,
  formatMinutes,
  formatPercent,
  passRateOf,
  pinnedEnv,
  totalOf,
  type ResultStatus,
  type RunDTO,
} from '@tmt/shared';
import { Bug, Clock, MonitorSmartphone, TriangleAlert } from 'lucide-react';
import { JudgementBadge } from '@/components/common/badges';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/common/copy-button';
import { Kbd } from '@/components/ui/kbd';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { JUDGEMENT_LABELS, RESULT_LABELS } from '@/lib/labels';
import { RESULT_BAR_ORDER, RESULT_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useDefects } from '@/services/defects';
import { useOptions } from '@/services/options';
import { useRunUnit } from '@/services/run-unit';
import { statusLabelOf } from '../run-cases';
import { formatDuration } from '../time';
import { UnitLabelPill } from '../unit/unit-box';
import { UnitPill } from '../unit/unit-pill';
import type { SideTab } from './side-panel';

/**
 * Two lines about the run: tested, results (each filters the list), pass rate and judgement; then
 * the unit, the pinned environment values, the time and the defects, each opening its tab of the
 * left panel.
 */
export function RunStrip({
  run,
  statusFilter,
  onStatusFilter,
  tab,
  onTab,
  variant = 'normal',
}: {
  run: RunDTO;
  statusFilter: ResultStatus[];
  onStatusFilter: (status: ResultStatus[]) => void;
  tab: SideTab;
  onTab: (tab: SideTab) => void;
  /** `focus`: one line of 44 px with the values, all of them (E), copy, time and defects. */
  variant?: 'normal' | 'focus';
}) {
  const t = useT();
  const { projectId } = useProject();
  const unit = useRunUnit(projectId, run.id).data;
  const defects = useDefects(projectId, { runId: run.id }).data;
  const limit = useOptions().data?.limits.maxEnvPins;
  const counts = run.counts;
  const total = totalOf(counts);
  const shown = RESULT_BAR_ORDER.filter((s) => counts[s] > 0);
  const values = limit === undefined ? [] : pinnedEnv(run.environment, run.suite.envPins, limit);
  const more = run.environment.length - values.length;
  const spent = run.time.elapsedSec + run.time.waitingSec + run.time.loggedSec;
  const left = formatMinutes(run.estimate.remainingMinutes);

  const focus = variant === 'focus';
  const all = run.environment.map((e) => `${e.label}: ${e.value}`).join('\n');

  return (
    <Card data-run-strip className={cn('gap-1.5 px-4', focus ? 'min-h-11 py-1' : 'py-2')}>
      <div hidden={focus} className={cn(!focus && 'flex flex-wrap items-center gap-x-4 gap-y-1')}>
        <span className="text-sm font-bold">
          {`${executedOf(counts)} / ${total}`}
          <span className="sr-only"> {t('cases tested')}</span>
        </span>
        <div className="w-40">
          <StackedProgress counts={counts} height={8} />
        </div>
        <div role="group" aria-label={t('Filter by result')} className="flex flex-wrap gap-0.5">
          {shown.map((s) => {
            const only = statusFilter.length === 1 && statusFilter[0] === s;
            const label = statusLabelOf(s, RESULT_LABELS);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={only}
                title={only ? t('Show all results') : t('Show only {label}', { label })}
                onClick={() => onStatusFilter(only ? [] : [s])}
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <span
                  aria-hidden
                  className={cn('size-2.5 rounded-[3px]', s === 'untested' && 'border')}
                  style={{ background: RESULT_TONES[s].bar }}
                />
                <strong>{counts[s]}</strong> {label}
              </button>
            );
          })}
          {total === 0 && (
            <span className="text-xs text-muted-foreground">{t('No cases yet')}</span>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-x-4 text-sm">
          <span title={t('OK and OK w/ cond. of the cases that have a verdict')}>
            {t('Pass rate')} <strong>{formatPercent(passRateOf(counts))}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            {t('Judgement')} <JudgementBadge judgement={run.judgement} />
            {run.suggestedJudgement && run.suggestedJudgement !== run.judgement && (
              <span className="text-muted-foreground">
                {t('Suggested: {judgement}', {
                  judgement: JUDGEMENT_LABELS[run.suggestedJudgement],
                })}
              </span>
            )}
          </span>
        </div>
      </div>
      {/* The values wrap inside their own space, so the buttons stay on this line on a wide screen. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-[1200px]:flex-nowrap">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={tab === 'unit'}
          className="h-auto min-h-8 flex-wrap py-1 aria-pressed:bg-accent"
          onClick={() => onTab(tab === 'unit' ? 'cases' : 'unit')}
        >
          <MonitorSmartphone />
          {t('Unit|run')}
          {unit?.class && (
            <>
              <MonoId className="text-sm">{unit.reading?.classCode ?? unit.class.code}</MonoId>
              <UnitLabelPill unit={unit} />
              {unit.differences.length > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-warning">
                  <TriangleAlert aria-hidden />
                  {t('{count} differences', { count: unit.differences.length })}
                </span>
              )}
              <UnitPill state={unit.state} />
            </>
          )}
        </Button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4">
          {/* Two lines at most on a wide screen; every value is whole in the Unit tab. */}
          <div
            className={cn(
              'flex min-w-0 flex-wrap items-center gap-x-4 min-[1200px]:overflow-hidden',
              focus ? 'min-[1200px]:max-h-5' : 'min-[1200px]:max-h-10',
            )}
          >
            {values.map((e, i) => (
              <span
                key={`${e.label}-${i}`}
                title={`${e.label}: ${e.value || '—'}`}
                className="max-w-[min(100%,30ch)] truncate text-sm leading-5"
              >
                <span className="text-muted-foreground">{e.label}</span>{' '}
                <strong>{e.value || '—'}</strong>
              </span>
            ))}
          </div>
          {focus && run.environment.length > 0 && (
            <>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-5 px-0"
                onClick={() => onTab(tab === 'unit' ? 'cases' : 'unit')}
              >
                {t('View all {count} values', { count: run.environment.length })}
                <Kbd aria-hidden>E</Kbd>
              </Button>
              <CopyButton value={all} label={t('Copy all values')} />
            </>
          )}
          {!focus && more > 0 && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-5 px-0"
              onClick={() => onTab(tab === 'unit' ? 'cases' : 'unit')}
            >
              {t('+{count} more values', { count: more })}
            </Button>
          )}
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={tab === 'time'}
            className="aria-pressed:bg-accent"
            onClick={() => onTab(tab === 'time' ? 'cases' : 'time')}
          >
            <Clock />
            {t('Time')}
            <strong>{formatDuration(spent)}</strong>
            {left && (
              <span className="text-muted-foreground">{t('{time} left', { time: left })}</span>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={tab === 'defects'}
            className="aria-pressed:bg-accent"
            onClick={() => onTab(tab === 'defects' ? 'cases' : 'defects')}
          >
            <Bug />
            {t('Defects')} <strong>{defects?.total ?? ''}</strong>
          </Button>
        </div>
      </div>
    </Card>
  );
}
