'use client';

import {
  EXECUTED_STATUSES,
  type ExecutedStatus,
  type ResultStatus,
  type RunCaseDTO,
} from '@tmt/shared';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { KeptDraft } from './unsent/kept-draft';
import { ResultButtons } from '@/components/common/result-buttons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { RESULT_BAR_ORDER } from '@/lib/status';
import { FIELD_LABEL, FieldLabel } from './run-ui';
import type { ResultFormState } from './use-result-form';

const isExecuted = (s: ResultStatus): s is ExecutedStatus =>
  (EXECUTED_STATUSES as readonly string[]).includes(s);

/**
 * Result buttons with the keys hint (and the suggestion once every step is judged), Actual result
 * and Remark: the fields a tester fills to record a case. Used by the Result tab and the GUI-test
 * panel.
 */
export function ResultFields({
  form,
  rc,
  suggestionStyle = 'alert',
}: {
  form: Pick<
    ResultFormState,
    | 'draft'
    | 'update'
    | 'setStatus'
    | 'suggested'
    | 'needsResult'
    | 'textAsked'
    | 'unsent'
    | 'applyKept'
    | 'dropKept'
  >;
  rc: Pick<RunCaseDTO, 'id' | 'steps'>;
  /**
   * How the result suggested by the steps shows: a line with Apply (GUI-test panel) or the
   * suggested button highlighted in the bar (normal panel, whose steps table shows the line).
   */
  suggestionStyle?: 'alert' | 'highlight';
}) {
  const t = useT();
  const { draft, update, setStatus } = form;
  const rcId = rc.id;
  const suggestion = form.suggested;
  const actualRef = useRef<HTMLTextAreaElement>(null);
  const { textAsked } = form;
  useEffect(() => {
    if (textAsked > 0) actualRef.current?.focus();
  }, [textAsked]);

  const highlighted =
    suggestionStyle === 'highlight' && suggestion && suggestion !== draft.status
      ? suggestion
      : null;

  return (
    <div className="flex flex-col gap-4">
      <KeptDraft form={form} />
      <div className="flex flex-col gap-2">
        <FieldLabel id={`result-label-${rcId}`}>{t('Result')}</FieldLabel>
        {suggestionStyle === 'alert' && suggestion && suggestion !== draft.status && (
          <Alert variant="info" className="py-2">
            <Sparkles />
            <AlertDescription className="flex flex-row flex-wrap items-center gap-2 text-[13px]">
              <span>{t('Suggested result')}</span>
              <ResultBadge status={suggestion} />
              <Button
                size="sm"
                variant="secondary"
                className="h-6 px-2 text-xs"
                onClick={() => update({ status: suggestion })}
              >
                {t('Apply')}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-2">
          <ResultButtons
            value={draft.status === 'untested' ? null : draft.status}
            onChange={setStatus}
            suggested={highlighted}
            required={form.needsResult}
            statuses={RESULT_BAR_ORDER.filter(isExecuted)}
            fill
          />
          {highlighted && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              <Sparkles aria-hidden className="size-4" />
              {t('Suggested')}
            </span>
          )}
        </div>
        <p className="text-xs leading-6 text-muted-foreground">
          {t('Keys:')} <Kbd>O</Kbd> {t('OK ·')} <Kbd>C</Kbd> {t('OK w/ cond. ·')} <Kbd>N</Kbd>{' '}
          {t('NG ·')} <Kbd>B</Kbd> {t('Blocked ·')} <Kbd>T</Kbd> N/T · <Kbd>A</Kbd> N/A ·{' '}
          <Kbd>J</Kbd>/<Kbd>K</Kbd> {t('next/previous ·')} <Kbd>Enter</Kbd> {t('save & next')}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`actual-${rcId}`} className={FIELD_LABEL}>
          {t('Actual result')}
        </label>
        <Textarea
          ref={actualRef}
          id={`actual-${rcId}`}
          rows={2}
          maxLength={20000}
          placeholder={t('What happened? (required for NG)')}
          className="max-h-72"
          value={draft.actualResult}
          onChange={(e) => update({ actualResult: e.currentTarget.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`remark-${rcId}`} className={FIELD_LABEL}>
          {t('Remark')}
        </label>
        <Textarea
          id={`remark-${rcId}`}
          rows={1}
          maxLength={20000}
          placeholder={t('Optional — e.g. reproduced 3/3 times')}
          className="max-h-48 min-h-9"
          value={draft.remark}
          onChange={(e) => update({ remark: e.currentTarget.value })}
        />
      </div>
    </div>
  );
}
