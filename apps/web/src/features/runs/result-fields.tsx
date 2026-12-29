'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { useEffect, useRef } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { FIELD_LABEL } from './run-ui';
import type { ResultFormState } from './use-result-form';

/**
 * Actual result and Remark of a case (the result itself is chosen in the bar). Used by the Result
 * tab and the GUI-test panel.
 */
export function ResultFields({
  form,
  rc,
}: {
  form: Pick<ResultFormState, 'draft' | 'update' | 'textAsked'>;
  rc: Pick<RunCaseDTO, 'id'>;
}) {
  const t = useT();
  const { draft, update } = form;
  const rcId = rc.id;
  const actualRef = useRef<HTMLTextAreaElement>(null);
  const { textAsked } = form;
  useEffect(() => {
    if (textAsked > 0) actualRef.current?.focus();
  }, [textAsked]);

  return (
    <div className="flex flex-col gap-4">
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
