import type { AppVersionDTO, CatalogChangedDetails } from '@tmt/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { flatResolver } from '@/lib/form-errors';
import { useT } from '@/lib/i18n';
import { notifySuccess, notifyWarning } from '@/lib/notify';
import { useUpdateAppVersion } from '@/services/app-versions';
import { changedDetails } from '../catalog-errors';
import { versionEditRefusal, versionSupportedText, versionTakenText } from './app-version-errors';
import {
  applyMyVersion,
  lacksReason,
  needsReason,
  versionBody,
  versionChangedByOthers,
  versionChanges,
  versionErrors,
  versionValues,
  type VersionValues,
} from './app-version-form-model';

/**
 * The state of the editor of one version. It starts from the version as it was opened and keeps
 * its `updatedAt`: a refresh behind it changes nothing here, so a save of somebody else is answered
 * with a 409. `version` is the record as the list has it now.
 */
export function useVersionEdit(version: AppVersionDTO, onSaved: () => void) {
  const t = useT();
  const update = useUpdateAppVersion();
  const [base, setBase] = useState(version);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<VersionValues>({
    defaultValues: versionValues(version),
    resolver: flatResolver((values) => versionErrors(base, values)),
  });
  const values = useWatch({ control: form.control }) as VersionValues;
  const changes = Object.keys(versionChanges(base, values)).length;
  // Every refused save reads the list again, so `version` becomes the record of the other person.
  const fresh = conflict && version.updatedAt !== base.updatedAt ? version : null;

  const send = async (from: AppVersionDTO, typed: VersionValues) => {
    setRefusal(null);
    setFailure(null);
    try {
      const saved = await update.mutateAsync({ id: from.id, body: versionBody(from, typed) });
      notifySuccess(t('{code} saved.', { code: saved.name }));
      onSaved();
    } catch (error) {
      const changed = changedDetails(error);
      const taken = versionTakenText(error, t);
      const supported = versionSupportedText(error, t);
      const refused = versionEditRefusal(error, t);
      if (changed) setConflict(changed);
      else if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else if (supported)
        form.setError('releasedOn', { message: supported }, { shouldFocus: true });
      else if (refused) setRefusal(refused);
      else setFailure(error);
    }
  };

  /** "Apply mine again": the own changes on top of what is there now, if they may be saved. */
  const applyMine = () => {
    if (!fresh) return;
    const mine = applyMyVersion(base, fresh, form.getValues());
    form.reset(mine);
    setBase(fresh);
    setConflict(null);
    if (fresh.retired)
      return setRefusal(
        t('This version was retired meanwhile. Restore it first; nothing was saved.'),
      );
    if (Object.keys(versionChanges(fresh, mine)).length === 0) {
      // Somebody else saved the same: close, but say that the typed reason went nowhere.
      notifyWarning(
        t('{codes}: already as you chose. Nothing of yours was saved.', { codes: fresh.name }),
      );
      return onSaved();
    }
    if (lacksReason(fresh, mine)) return setRefusal(t('This change needs a reason.'));
    void send(fresh, mine);
  };

  return {
    form,
    base,
    values,
    changed: changes > 0 || values.reason.trim() !== '',
    needsReason: needsReason(base, values),
    canSave: changes > 0 && !lacksReason(base, values) && !conflict,
    submit: form.handleSubmit((typed) => (conflict ? undefined : send(base, typed))),
    busy: update.isPending,
    conflict,
    newValues: fresh && versionChangedByOthers(base, fresh, t),
    applyMine,
    refusal,
    failure,
  };
}
