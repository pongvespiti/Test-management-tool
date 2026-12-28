'use client';

import { ResultBadge } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { ResultFormState } from '../use-result-form';

/** Above the result fields: typed work that was kept when the other result was chosen. */
export function KeptDraft({
  form,
}: {
  form: Pick<ResultFormState, 'unsent' | 'applyKept' | 'dropKept'>;
}) {
  const t = useT();
  const kept = form.unsent?.kept;
  if (!kept) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-sm"
    >
      <span>{t('There is a draft on this computer')}</span>
      <ResultBadge status={kept.status} />
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{kept.actualResult}</span>
      <Button type="button" size="sm" variant="outline" onClick={form.applyKept}>
        {t('Use the draft')}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={form.dropKept}>
        {t('Delete the draft')}
      </Button>
    </div>
  );
}
