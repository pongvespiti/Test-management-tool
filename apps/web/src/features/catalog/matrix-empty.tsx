'use client';

import type { ReactNode, Ref } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/** In place of rows or of the whole table: what is missing, and the button that brings it back. */
export function MatrixEmpty({
  icon,
  title,
  onShowColumns,
  onClear,
  buttonRef,
}: {
  icon: ReactNode;
  title: string;
  /** Given when only the hidden columns are in the way; else the filters are. */
  onShowColumns?: () => void;
  onClear: () => void;
  /** Of the button that shows the columns again. */
  buttonRef: Ref<HTMLButtonElement>;
}) {
  const t = useT();
  return (
    <div className="border-t">
      <EmptyState
        compact
        icon={icon}
        title={title}
        action={
          onShowColumns ? (
            <Button ref={buttonRef} variant="outline" onClick={onShowColumns}>
              {t('Show these columns')}
            </Button>
          ) : (
            <Button variant="outline" onClick={onClear}>
              {t('Clear filters')}
            </Button>
          )
        }
      />
    </div>
  );
}
