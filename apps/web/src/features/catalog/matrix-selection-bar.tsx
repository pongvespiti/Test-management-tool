'use client';

import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/** Over the table while models are ticked. */
export function MatrixSelectionBar({
  count,
  hidden,
  onEdit,
  onClear,
}: {
  count: number;
  /** Ticked models that the filters do not show. */
  hidden: number;
  onEdit: () => void;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t('Selected rows')}
      className="flex min-h-12 flex-none flex-wrap items-center gap-3 border-t border-[#c5d2f6] bg-accent px-4 py-1.5 text-sm text-accent-foreground"
    >
      <b role="status" className="font-semibold">
        {t('{models} selected', { models: pluralize(count, 'model') })}
        {hidden > 0 && `, ${t('{n} not shown', { n: hidden })}`}
      </b>
      <Button size="sm" variant="outline" disabled>
        {t('Compare')}
      </Button>
      <span className="text-muted-foreground">{t('comes later')}</span>
      <Button size="sm" onClick={onEdit}>
        <Pencil />
        {t('Edit spec')}
      </Button>
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="font-semibold hover:bg-card/60 hover:text-accent-foreground"
        onClick={onClear}
      >
        {t('Clear selection')}
      </Button>
    </div>
  );
}
