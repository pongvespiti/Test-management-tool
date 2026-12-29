'use client';

import type { CaseRunHistoryItem, ResultHistoryDTO, RunCaseDTO } from '@tmt/shared';
import { Clock, History } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { ErrorAlert } from '@/components/common/error-alert';
import { StepsView } from '@/components/common/steps-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { RESULT_SOURCE_LABELS } from '@/lib/labels';
import { formatDateTime, formatRelative } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useRunCase } from '@/services/runs';
import { formatClock } from './time';

/** Earlier results of a run case, newest first (the History tab). */
export function CaseHistory({ rc }: { rc: RunCaseDTO }) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const history = detail.data?.history ?? [];
  if (detail.isError)
    return <ErrorAlert error={detail.error} onRetry={() => void detail.refetch()} />;
  if (detail.isPending)
    return <p className="text-sm text-muted-foreground">{t('Loading history…')}</p>;
  if (history.length === 0)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <History className="size-4" aria-hidden />

        {t('No results recorded yet.')}
      </p>
    );
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {history.map((h) => (
        <HistoryItem key={h.id} item={h} rc={rc} />
      ))}
    </ul>
  );
}

/** The same library case in other runs (the Other runs tab). */
export function CaseOtherRuns({ rc }: { rc: RunCaseDTO }) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const otherRuns = detail.data?.otherRuns ?? [];
  if (otherRuns.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        {detail.isPending ? t('Loading…') : t('This case has not been run elsewhere.')}
      </p>
    );
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {otherRuns.map((r) => (
        <OtherRun key={r.runCaseId} item={r} projectId={projectId} />
      ))}
    </ul>
  );
}

function HistoryItem({ item: h, rc }: { item: ResultHistoryDTO; rc: RunCaseDTO }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const hasSteps = Boolean(h.stepResults?.length) && rc.steps.length > 0;
  return (
    <li className="border-b border-[#edf0f2] pb-2">
      <div className="flex flex-wrap items-center gap-2">
        <ResultBadge status={h.status} />
        <span className="text-sm">
          {h.executedBy?.displayName ?? t('Unknown')}{' '}
          <span className="text-xs text-muted-foreground" title={formatDateTime(h.executedAt)}>
            · {formatDateTime(h.executedAt)}
          </span>
        </span>
        <Badge variant="secondary">{RESULT_SOURCE_LABELS[h.source]}</Badge>
        {h.undoneAt && <Badge variant="outline">{t('Undone')}</Badge>}
        {h.elapsedSec ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3" aria-hidden />
            {formatClock(h.elapsedSec)}
          </span>
        ) : null}
      </div>
      {h.actualResult && (
        <p className={`mt-1 text-sm whitespace-multiline ${open ? '' : 'line-clamp-3'}`}>
          {h.actualResult}
        </p>
      )}
      {h.remark && (
        <p className="mt-0.5 text-xs whitespace-multiline text-muted-foreground">
          {t('Remark: {remark}', { remark: h.remark })}
        </p>
      )}
      {hasSteps && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="mt-1 h-6 px-2 text-xs"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? t('Hide step results') : t('Show step results')}
          </Button>
          {open && (
            <div className="mt-1.5">
              <StepsView steps={rc.steps} results={h.stepResults} />
            </div>
          )}
        </>
      )}
    </li>
  );
}

function OtherRun({ item: r, projectId }: { item: CaseRunHistoryItem; projectId: number }) {
  const t = useT();
  return (
    <li className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm">
          <Link
            href={routes.run(projectId, r.runId, { case: r.runCaseId })}
            className="text-primary hover:underline"
          >
            {t('Run {runCode}', { runCode: r.runCode })}
          </Link>{' '}
          <span className="font-mono text-xs text-muted-foreground">{r.planDocNo}</span>
        </p>
        <p className="truncate text-xs text-muted-foreground" title={r.planTitle}>
          {r.releaseName ? `${r.releaseName} · ` : ''}
          {r.executedAt
            ? `${formatRelative(r.executedAt)}${r.executedBy ? ` · ${r.executedBy.displayName}` : ''}`
            : t('Not executed')}
        </p>
      </div>
      <ResultBadge status={r.status} />
    </li>
  );
}
