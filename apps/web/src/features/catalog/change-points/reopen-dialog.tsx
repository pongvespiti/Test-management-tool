'use client';

import type { CatalogChangedDetails, CatalogSetDetailDTO } from '@tmt/shared';
import { hasSavableCharacters } from '@tmt/shared';
import { useId, useState } from 'react';
import { ErrorAlert, QueryState } from '@/components/common/error-alert';
import { RichText } from '@/components/common/rich-text';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useRefreshCatalog, useReopenCatalogSet } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { changedDetails, isSetStateChanged } from '../catalog-errors';
import { ChangedNotice } from '../changed-notice';
import { RunNames } from '../run-names';
import { FieldName } from './point-card';
import type { OpenedSet } from './review-dialog';
import { isCorrectedAway } from './review-form';
import { WarningNotice } from './review-notices';
import { setDifferences, usersName } from './review-texts';
import { SetIdsLine, SetUsers } from './set-head';
import { useSetAsSeen } from './use-set-as-seen';

/** Back to Develop: a Final label that was wrong, or a unit that changes again. */
export function ReopenDialog({ opened, onClose }: { opened: OpenedSet; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const { query, seen, now, setSeen } = useSetAsSeen(opened.setId);
  const maxReason = useOptions().data?.limits.catalog.maxReason;
  const reopen = useReopenCatalogSet();
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const name = (seen && usersName(seen)) ?? opened.code;
  /** Somebody else did it meanwhile. */
  const latest = conflict ? now : seen;
  const corrected = latest ? isCorrectedAway(latest) : false;
  const done = !corrected && latest?.label === 'develop';
  const finalRuns = (latest?.runs ?? []).filter((run) => run.label === 'final');
  const refused = !hasSavableCharacters(reason);
  const canSave =
    seen !== null && !done && !corrected && !conflict && reason.trim() !== '' && !refused;

  const send = async (set: CatalogSetDetailDTO) => {
    setFailure(null);
    try {
      await reopen.mutateAsync({
        setId: set.id,
        body: { reason: reason.trim(), updatedAt: set.updatedAt },
      });
      notifySuccess(translateNow('{name} is Develop again.', { name }));
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (changed) setConflict(changed);
      else if (isSetStateChanged(error)) setConflict({});
      else setFailure(error);
    }
  };
  const refresh = useRefreshCatalog();
  const close = () => {
    // The page behind it offered something that is no longer possible.
    if (done || corrected) refresh();
    onClose();
  };
  const applyMine = () => {
    if (!now) return;
    setSeen(now);
    setConflict(null);
    void send(now);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !reopen.isPending && close()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader className="pr-6">
          <DialogTitle>{t('Back to Develop: {name}', { name })}</DialogTitle>
          <DialogDescription>
            {t(
              'The change points are withdrawn and stay readable in History. The next change to Final starts with an empty list.',
            )}
          </DialogDescription>
        </DialogHeader>
        {seen ? (
          <form
            noValidate
            className="flex min-w-0 flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSave) void send(seen);
            }}
          >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
              <SetIdsLine set={seen} />
            </div>
            <div className="text-sm text-muted-foreground">
              <SetUsers set={seen} />
            </div>
            {finalRuns.length > 0 && (
              <p className="text-sm">
                <RichText
                  text={
                    finalRuns.length === 1
                      ? '{n} run tested this set as Final and becomes Develop: {runs}.'
                      : '{n} runs tested this set as Final and become Develop: {runs}.'
                  }
                  values={{ n: finalRuns.length, runs: <RunNames runs={finalRuns} /> }}
                />
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <FieldName htmlFor={`${id}-reason`} required>
                {t('Reason')}
              </FieldName>
              <Input
                id={`${id}-reason`}
                required
                autoFocus
                autoComplete="off"
                maxLength={maxReason}
                aria-invalid={refused}
                aria-describedby={`${id}-refused`}
                value={reason}
                onChange={(e) => setReason(e.currentTarget.value)}
              />
              <p
                id={`${id}-refused`}
                role="status"
                className="text-[13px] text-destructive empty:hidden"
              >
                {refused && t('The text has a character that cannot be saved')}
              </p>
            </div>
            {corrected ? (
              <WarningNotice
                title={t('The IDs of this set were corrected')}
                text={t('No class has this set any more. Close this and open the class again.')}
              />
            ) : done ? (
              <WarningNotice
                title={t('The set is Develop already')}
                text={t('Somebody else changed it back. Nothing more has to be done.')}
              />
            ) : (
              conflict && (
                <ChangedNotice
                  details={conflict}
                  newValues={now ? setDifferences(seen, now, t) : null}
                  busy={reopen.isPending}
                  onApply={applyMine}
                />
              )
            )}
            <ErrorAlert title={t('Could not change the set back to Develop')} error={failure} />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={reopen.isPending} onClick={close}>
                {t('Cancel')}
              </Button>
              <Button type="submit" loading={reopen.isPending && !conflict} disabled={!canSave}>
                {t('Back to Develop')}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <QueryState query={{ ...query, isPending: query.isFetching }}>{null}</QueryState>
        )}
      </DialogContent>
    </Dialog>
  );
}
