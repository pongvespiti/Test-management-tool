'use client';

import type { CatalogFunctionRefDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ChangedNotice } from './changed-notice';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import type { SpecEdit } from './use-spec-edit';

/** Stays in view while the spec is edited: what is not saved, Save and Cancel. */
export function SpecSaveBar({
  edit,
  functions,
}: {
  edit: SpecEdit;
  functions: readonly CatalogFunctionRefDTO[];
}) {
  const t = useT();
  const newValues = edit.stale.map(({ functionId, controlPath, now }) => ({
    label: t(CONTROL_PATH_TEXTS[controlPath].cell, {
      name: functions.find((f) => f.id === functionId)?.name ?? '',
    }),
    value: t(SPEC_VALUE_TEXTS[now].label),
  }));
  return (
    <div className="sticky bottom-0 z-10 mt-3 flex flex-col gap-3 rounded-xl border bg-card px-5 py-3 shadow-md">
      {edit.conflict && (
        <ChangedNotice
          details={edit.conflict}
          newValues={newValues}
          busy={edit.saving}
          onApply={() => void edit.saveMineAgain()}
        />
      )}
      <ErrorAlert title="Could not save the spec" error={edit.failure} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p role="status" className="mr-auto text-sm font-medium">
          {edit.count === 0
            ? t('No changes to save')
            : t('{changes} not saved', { changes: pluralize(edit.count, 'change') })}
        </p>
        <Button variant="outline" disabled={edit.saving} onClick={edit.cancel}>
          {t('Cancel')}
        </Button>
        <Button
          loading={edit.saving && !edit.conflict}
          disabled={edit.count === 0 || edit.conflict !== null}
          onClick={() => void edit.save()}
        >
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}
