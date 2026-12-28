'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/** The bar over a list of AC models while some are ticked: how many, what to do, Clear selection. */
export function ModelSelectionBar({
  count,
  hidden,
  onClear,
  children,
}: {
  count: number;
  /** Ticked models that the page does not show now. */
  hidden: number;
  onClear: () => void;
  /** The buttons. */
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t('Selected rows')}
      className="flex min-h-12 flex-none flex-wrap items-center gap-3 border-t border-primary/25 bg-accent px-4 py-1.5 text-sm text-accent-foreground"
    >
      <b role="status" className="font-semibold">
        {t('{models} selected', { models: pluralize(count, 'model') })}
        {hidden > 0 && `, ${t('{n} not shown', { n: hidden })}`}
      </b>
      {children}
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="font-semibold hover:bg-card/60 hover:text-accent-foreground"
        onClick={() => {
          onClear();
          // The bar goes with this button.
          document.querySelector('main')?.focus({ preventScroll: true });
        }}
      >
        {t('Clear selection')}
      </Button>
    </div>
  );
}
