'use client';

import { Info } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { useRunUnit } from '@/services/run-unit';

/** What a copy or re-run takes of the unit of its source; nothing when that has none. */
export function CopiedUnitLine({
  projectId,
  runId,
  isCopied,
}: {
  projectId: number;
  runId: number;
  /** A re-run without the environment takes no unit. */
  isCopied: boolean;
}) {
  const t = useT();
  const cls = useRunUnit(projectId, runId).data?.class;
  if (!cls) return null;
  return (
    <p className="flex items-start gap-2 text-sm" aria-live="polite">
      <Info aria-hidden className="mt-0.5 size-4 flex-none text-primary" />
      {isCopied
        ? t('{code} is copied without its IDs. Confirm them on the page of the new run.', {
            code: cls.code,
          })
        : t('The unit is not copied.')}
    </p>
  );
}
