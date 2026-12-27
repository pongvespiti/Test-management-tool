'use client';

import { History, Tag } from 'lucide-react';
import { useId, useState, type RefObject } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { useAppVersions } from '@/services/app-versions';
import { ListHistory } from '../list-history';
import { useCanEditCatalog } from '../use-catalog-rights';
import { AddVersionForm } from './add-version-form';
import { AppVersionList } from './app-version-list';
import { NO_WORK } from './use-typed-work';

/**
 * The list of app versions (picture 4c). Everybody reads it and its history; editors of the
 * catalog change it here. Mounted only while it is open, and never inside a `<form>`: a submit
 * here would reach that form too.
 */
export function AppVersionsDialog({
  onClose,
  focusAfter,
}: {
  onClose: () => void;
  /** Gets the focus on closing where the button that opened the list goes away. */
  focusAfter?: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const query = useAppVersions();
  const historyId = useId();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editing, setEditing] = useState(NO_WORK);
  const [adding, setAdding] = useState(NO_WORK);
  const requestClose = useCloseGuard({
    changed: editing.changed || adding.changed,
    saving: editing.saving || adding.saving,
    onClose,
  });
  const versions = query.data;
  const { isPending, isError, error, refetch } = query;
  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        className="bg-card sm:max-w-[75rem] md:flex md:flex-col"
        onCloseAutoFocus={(event) => {
          if (!focusAfter?.current) return;
          event.preventDefault();
          focusAfter.current.focus();
        }}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>{t('App versions')}</DialogTitle>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogDescription>
              {t('One list for all projects, apart from the releases of each project.')}
            </DialogDescription>
            <Button
              variant="link"
              size="sm"
              aria-expanded={historyOpen}
              aria-controls={historyId}
              onClick={() => setHistoryOpen((v) => !v)}
            >
              <History /> {t('History of this list')}
            </Button>
          </div>
        </DialogHeader>
        {/* The list scrolls between the title and the form, so both stay in view. */}
        <div className="flex min-w-0 flex-col gap-4 md:min-h-40 md:overflow-y-auto">
          <div id={historyId} className="empty:hidden">
            {historyOpen && (
              <ListHistory
                entityType="app_version"
                className="rounded-lg border bg-muted/40 p-4 md:pl-4"
              />
            )}
          </div>
          {/* With a list there, a failed refresh must not take the open editor away. */}
          <QueryState query={{ isPending, isError: isError && !versions, error, refetch }}>
            <ErrorAlert error={error} onRetry={() => void refetch()} />
            {versions?.length === 0 && !editing.changed ? (
              <EmptyState
                icon={<Tag className="size-6" strokeWidth={1.6} />}
                title={t('No app versions yet')}
                description={
                  canEdit
                    ? t('Add the first one below.')
                    : t('A lead or manager adds the versions.')
                }
              />
            ) : (
              <AppVersionList
                versions={versions ?? []}
                canEdit={canEdit}
                work={editing}
                onWork={setEditing}
              />
            )}
          </QueryState>
        </div>
        {canEdit && (
          <div className="shrink-0">
            <AddVersionForm onWork={setAdding} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
