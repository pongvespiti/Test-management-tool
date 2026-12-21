'use client';

import type { DefectDTO, DefectLinkDTO, ResultStatus } from '@tmt/shared';
import { ChevronRight, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { ResultBadge } from '@/components/common/badges';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { RESULT_LABELS } from '@/lib/labels';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useRun, useRunCase } from '@/services/runs';
import { UserAvatar } from '../collab/user-avatar';
import { Property } from '../runs/run-ui';
import { STEP_TONES } from '../runs/step-tones';
import { sourceLink } from './defect-screens-model';

/** Link to the run page with the case open and, for a step defect, that step current. */
export function useRunStepHref(
  link: DefectLinkDTO | null,
  stepIndex: number | null,
): string | null {
  const { projectId } = useProject();
  if (!link || link.runId === null || link.runCaseId === null) return null;
  return routes.run(projectId, link.runId, {
    case: link.runCaseId,
    step: stepIndex === null ? null : stepIndex + 1,
  });
}

/** Label of the "open in the run" button: the step when the defect came from one. */
export function OpenInRunButton({ href, step }: { href: string; step: boolean }) {
  const t = useT();
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={href}>
        <ExternalLink aria-hidden />
        {step ? t('Open this step in the run') : t('Open this case in the run')}
      </Link>
    </Button>
  );
}

/** "Step 2 (NG)": the failing step and how it was judged, tinted like the step row. */
function StepChip({ number, status }: { number: number; status: ResultStatus | null }) {
  const t = useT();
  const tone = status ? STEP_TONES[status] : undefined;
  const Icon = tone?.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-semibold',
        tone ? `${tone.tint} ${tone.text}` : 'bg-muted text-muted-foreground',
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5" strokeWidth={3} />}
      {status
        ? t('Step {n} ({result})', { n: number, result: RESULT_LABELS[status] })
        : t('Step {number}', { number })}
    </span>
  );
}

/**
 * "Found in run": where the defect was logged from. The run, test case and step as a path, then
 * who ran it, when, the case result and the build, with a button that opens the step in the run.
 * Tester, time and build come from the run and its case; the card still shows the path while they
 * load or if the viewer cannot read them. Nothing is shown when the run case no longer exists.
 */
export function FoundInRunCard({ defect }: { defect: DefectDTO }) {
  const t = useT();
  const { projectId } = useProject();
  const link = sourceLink(defect);
  const run = useRun(projectId, link?.runId ?? null);
  const runCase = useRunCase(projectId, link?.runCaseId ?? null);
  const stepIndex = link?.sourceStepIndex ?? null;
  const href = useRunStepHref(link, stepIndex);
  if (!link || link.runId === null || !href) return null;

  const rc = runCase.data;
  const result = rc?.status ?? link.resultStatus;
  // The defect was logged from an NG step; the saved step result (if any) is the current truth.
  const stepStatus: ResultStatus | null =
    stepIndex === null ? null : (rc?.stepResults?.[stepIndex]?.status ?? 'ng');
  return (
    <Card className="gap-3 px-5" role="region" aria-label={t('Found in run')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t('Found in run')}</h2>
        <OpenInRunButton href={href} step={stepIndex !== null} />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
        <Link
          href={routes.run(projectId, link.runId)}
          className="inline-flex items-baseline gap-1.5 text-primary hover:underline"
        >
          <MonoId className="font-semibold">{link.runCode ?? `#${link.runId}`}</MonoId>
          {run.data?.scenario && <span className="text-foreground">{run.data.scenario}</span>}
        </Link>
        <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
        <Link
          href={routes.run(projectId, link.runId, { case: link.runCaseId })}
          className="inline-flex items-baseline gap-1.5 text-primary hover:underline"
        >
          <MonoId className="font-semibold">{link.caseDisplayId ?? '—'}</MonoId>
          <span className="text-foreground">{link.caseTitle}</span>
        </Link>
        {stepIndex !== null && (
          <>
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
            <StepChip number={stepIndex + 1} status={stepStatus} />
          </>
        )}
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <Property label={t('Tester')}>
          {rc?.executedBy ? (
            <span className="flex items-center gap-1.5">
              <UserAvatar user={rc.executedBy} size={22} />
              {rc.executedBy.displayName}
            </span>
          ) : (
            '—'
          )}
        </Property>
        <Property label={t('Executed|when')}>{formatDateTime(rc?.executedAt)}</Property>
        <Property label={t('Case result')}>
          {result ? <ResultBadge status={result} /> : '—'}
        </Property>
        <Property label={t('Build')}>
          {run.data?.build ? <MonoId>{run.data.build.name}</MonoId> : '—'}
        </Property>
      </dl>
    </Card>
  );
}
