'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { TextBlock } from './run-ui';

/** Test procedure and expected result of a text case (a case with steps shows its steps below). */
export function TextCaseBlocks({ rc }: { rc: RunCaseDTO }) {
  const t = useT();
  if (rc.steps.length > 0) return null;
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
      <TextBlock label={t('Test procedure')} value={rc.procedure} rich />
      <TextBlock label={t('Expected result')} value={rc.expected} rich />
    </div>
  );
}
