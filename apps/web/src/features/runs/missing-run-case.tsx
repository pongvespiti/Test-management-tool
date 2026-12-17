'use client';

import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/** Notice when the selected case id is not in this run. */
export function MissingRunCase({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <ErrorAlert
        title={t('Case not in this run')}
        error={new Error('This run case does not exist in the run (it may have been removed).')}
      />
      <Button variant="outline" className="w-fit" onClick={onClose}>
        {t('Close')}
      </Button>
    </div>
  );
}
