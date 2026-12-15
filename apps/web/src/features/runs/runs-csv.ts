import { formatPercent, passRateOf, type RunDTO } from '@tmt/shared';
import { translateNow } from '@/lib/i18n';
import { JUDGEMENT_LABELS, PLAN_STATUS_LABELS, RESULT_LABELS } from '@/lib/labels';
import { toCsv } from '@/lib/save-file';
import { RESULT_BAR_ORDER } from '@/lib/status';
import { runDue } from './due';
import { topicOf } from './run-group-layout';

/** CSV of a run list: one row per run with its plan, tester, dates, build, results and judgement. */
export function runsCsv(runs: readonly RunDTO[]): string {
  const head = [
    translateNow('Test ID'),
    translateNow('Topic'),
    translateNow('Sub topic'),
    translateNow('Plan'),
    translateNow('Plan title'),
    translateNow('Plan status'),
    translateNow('Tester'),
    translateNow('Tested date'),
    translateNow('Due date'),
    translateNow('Build'),
    ...RESULT_BAR_ORDER.map((s) =>
      s === 'untested' ? translateNow('untested') : RESULT_LABELS[s],
    ),
    translateNow('Pass rate'),
    translateNow('Judgement'),
  ];
  const rows = runs.map((r) => [
    r.code,
    topicOf(r),
    r.suite.name,
    r.planDocNo,
    r.planTitle,
    PLAN_STATUS_LABELS[r.planStatus],
    r.tester?.displayName ?? '',
    r.testedDate ?? '',
    runDue(r)?.date ?? '',
    r.build?.name ?? '',
    ...RESULT_BAR_ORDER.map((s) => r.counts[s]),
    formatPercent(passRateOf(r.counts), 1),
    r.judgement ? JUDGEMENT_LABELS[r.judgement] : '',
  ]);
  return toCsv([head, ...rows]);
}
