'use client';

import { Button } from '@/components/ui/button';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useT } from '@/lib/i18n';
import { AppVersionsDialog } from '../app-support/app-versions-dialog';
import { useCanEditCatalog } from '../use-catalog-rights';

/** Who adds a version that is not in From; the button is for people who may do it. */
export function MissingVersion({
  onListClosed,
}: {
  /** App versions was open, so the list may be another one now. */
  onListClosed?: () => void;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const [opened, dialog] = useDisclosure();
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
      {canEdit ? (
        <>
          {t('Is a version missing? Add it to the list.')}
          <Button size="sm" variant="outline" onClick={dialog.open}>
            {t('App versions')}
          </Button>
        </>
      ) : (
        t('Is a version missing? A lead, a manager or an administrator adds it under App versions.')
      )}
      {opened && (
        <AppVersionsDialog
          onClose={() => {
            dialog.close();
            onListClosed?.();
          }}
        />
      )}
    </div>
  );
}
