'use client';

import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { ResultFormState } from './use-result-form';

/**
 * Amber strip under the tab bar while another tab than Result is open and the draft has unsaved
 * changes: it says where they are and offers a way back or the same save as the save bar.
 */
export function UnsavedStrip({
  form,
  onGoToResult,
}: {
  form: Pick<ResultFormState, 'saving' | 'save'>;
  onGoToResult: () => void;
}) {
  const t = useT();
  return (
    <div
      role="status"
      className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-1 text-sm"
    >
      <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />
      <span className="min-w-0 flex-1">
        {t('Unsaved changes in the Result tab. Save them or go back to the Result tab.')}
      </span>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button type="button" size="sm" variant="outline" className="h-7" onClick={onGoToResult}>
          {t('Go to Result')}
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-7"
          loading={form.saving}
          onClick={() => form.save(false)}
        >
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}
