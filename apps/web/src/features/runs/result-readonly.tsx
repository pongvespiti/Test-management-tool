'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { ResultBadge } from '@/components/common/badges';
import { MultilineText } from '@/components/common/multiline-text';
import { useT } from '@/lib/i18n';
import type { ResultDraft } from './drafts';
import { FieldLabel } from './run-ui';
import { StepsSection } from './steps-section';
import { formatClock } from './time';

/** The saved result of a case for someone who may not record results (viewer, completed plan). */
export function ResultReadOnly({ rc, draft }: { rc: RunCaseDTO; draft: ResultDraft }) {
  return (
    <div className="flex flex-col gap-4">
      <StepsSection
        rc={rc}
        results={draft.stepResults}
        editable={false}
        onChange={() => undefined}
      />
      <ResultReadOnlyFields rc={rc} />
    </div>
  );
}

/** Result, times, Actual result and Remark as saved (no steps). */
export function ResultReadOnlyFields({ rc }: { rc: RunCaseDTO }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <FieldLabel as="div">{t('Result')}</FieldLabel>
        <ResultBadge status={rc.status} size="md" />
        {rc.elapsedSec ? (
          <span className="text-sm text-muted-foreground">
            {t('Elapsed')} {formatClock(rc.elapsedSec)}
          </span>
        ) : null}
        {rc.waitingSec ? (
          <span className="text-sm text-muted-foreground">
            {t('Waiting')} {formatClock(rc.waitingSec)}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <FieldLabel as="div">{t('Actual result')}</FieldLabel>
        <MultilineText value={rc.actualResult} />
      </div>
      <div className="flex flex-col gap-1.5">
        <FieldLabel as="div">{t('Remark')}</FieldLabel>
        <MultilineText value={rc.resultRemark} />
      </div>
    </div>
  );
}
