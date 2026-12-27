'use client';

import type { AppVersionDTO } from '@tmt/shared';
import { Info } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { askToClose } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { useAppVersions } from '@/services/app-versions';
import { useOptions } from '@/services/options';
import { ChangedNotice } from '../changed-notice';
import { NOTICE_FOCUS } from '../focus-notice';
import { todayHere } from '../set-form-model';
import { newDateText } from './app-version-form-model';
import { VersionDateField, VersionTextField } from './app-version-fields';
import { useTypedWork, type TypedWork } from './use-typed-work';
import { useVersionEdit } from './use-version-edit';

/** The values of one version, in the row below it (picture 4c). */
export function AppVersionEditor({
  version,
  release,
  onWork,
  onClose,
}: {
  version: AppVersionDTO;
  /** Opened by "Mark as released": the person is taken to Released on. */
  release: boolean;
  onWork: (work: TypedWork) => void;
  onClose: () => void;
}) {
  const t = useT();
  const limits = useOptions().data?.limits.catalog;
  const list = useAppVersions();
  const edit = useVersionEdit(version, onClose);
  const { base, values, conflict } = edit;
  useTypedWork(onWork, { changed: edit.changed, saving: edit.busy });

  const released = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (release) released.current?.querySelector('button')?.focus();
  }, [release]);

  const newDate = newDateText(base, values.targetOn, t);
  const waiting = base.plannedModels > 0 && !base.releasedOn;
  return (
    <Form {...edit.form}>
      <form
        noValidate
        className="flex flex-col gap-3"
        aria-label={t('Edit {name}', { name: base.name })}
        onSubmit={(e) => void edit.submit(e)}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_190px_190px_minmax(0,1fr)]">
          <VersionTextField name="name" label="Version" required autoFocus={!release} />
          <VersionDateField
            name="targetOn"
            label="Planned release"
            required
            min={limits?.minStartDate}
          />
          <div ref={released}>
            <VersionDateField
              name="releasedOn"
              label="Released on"
              placeholder="Not yet|released"
              min={limits?.minStartDate}
              max={todayHere()}
            />
          </div>
          <VersionTextField name="note" label="Note" maxLength={limits?.maxRemark} />
        </div>
        <div aria-live="polite">
          {(newDate || waiting) && (
            <div className="flex gap-2 text-[13px] text-muted-foreground">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
              <div>
                {newDate && <p>{newDate}</p>}
                {waiting && (
                  <p>
                    {base.plannedModels === 1
                      ? t(
                          'Once a release date is filled in, this model waits for someone to confirm support. It does not become Supported by itself.',
                        )
                      : t(
                          'Once a release date is filled in, these models wait for someone to confirm support. None becomes Supported by itself.',
                        )}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        {conflict && (
          <ChangedNotice
            details={conflict}
            newValues={edit.newValues}
            busy={edit.busy}
            onApply={edit.applyMine}
          />
        )}
        {conflict && !edit.newValues && (
          <ErrorAlert error={list.error} onRetry={() => void list.refetch()} />
        )}
        {edit.refusal && (
          <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
            <AlertDescription>{edit.refusal}</AlertDescription>
          </Alert>
        )}
        <ErrorAlert title="Could not save the version" error={edit.failure} />
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-60 flex-1">
            <VersionTextField
              name="reason"
              label="Reason"
              required={edit.needsReason}
              optional={!edit.needsReason}
              maxLength={limits?.maxReason}
            />
          </div>
          <div className="mt-[22px] flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={edit.busy}
              onClick={() => (edit.changed ? askToClose(onClose) : onClose())}
            >
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              variant="outline"
              loading={edit.busy && !conflict}
              disabled={!edit.canSave}
            >
              {t('Save')}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
