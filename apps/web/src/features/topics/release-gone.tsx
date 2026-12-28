'use client';

import { SearchX } from 'lucide-react';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { isApiError } from '@/services/client';

/** The release asked for was deleted or is of another project. */
export function isReleaseGone(error: unknown): boolean {
  return isApiError(error) && error.code === 'BAD_RELEASE';
}

/** There is no list of releases to choose from then: offers the way out, the current release. */
export function ReleaseGone({ onShowCurrent }: { onShowCurrent: () => void }) {
  const t = useT();
  return (
    <EmptyState
      icon={<SearchX className="size-6" strokeWidth={1.6} />}
      title={t('This release is not in the project')}
      description={t('It may have been deleted, or the link is from another project.')}
      action={
        <Button
          onClick={() => {
            // The button goes away with the message: the focus stays in the page.
            document.querySelector('main')?.focus({ preventScroll: true });
            onShowCurrent();
          }}
        >
          {t('Show the current release')}
        </Button>
      }
    />
  );
}
