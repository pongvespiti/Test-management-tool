'use client';

import type { CatalogChangedDetails, CatalogSetLabelDetails } from '@tmt/shared';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useT } from '@/lib/i18n';
import {
  changedDetails,
  isClassRetired,
  isNothingToCorrect,
  isSameSet,
  isStartRequired,
  periodOverlapText,
  setLabelDetails,
} from './catalog-errors';
import {
  IDS_ERROR_FIELD,
  idsKey,
  SAME_SET,
  START_MISSING,
  type SetFormValues,
} from './set-form-model';

/** A refusal because the IDs have another label; it holds only while those IDs are in the form. */
interface LabelRefusal {
  key: string;
  details: Partial<CatalogSetLabelDetails>;
}

/** What the two dialogs of an SW/EEPROM set do with the answers of the server. */
export function useSetSave(form: UseFormReturn<SetFormValues>, onClose: () => void) {
  const t = useT();
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [refusal, setRefusal] = useState<LabelRefusal | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  const fail = (error: unknown) => {
    const changed = changedDetails(error);
    const label = setLabelDetails(error);
    const overlap = periodOverlapText(error, t);
    if (changed) setConflict(changed);
    else if (label) setRefusal({ key: idsKey(form.getValues()), details: label });
    else if (overlap) form.setError('start', { message: overlap });
    else if (isStartRequired(error)) form.setError('start', { message: START_MISSING });
    else if (isSameSet(error)) form.setError(IDS_ERROR_FIELD, { message: SAME_SET });
    // The form checks that something changes, so somebody else put the record right meanwhile.
    else if (isNothingToCorrect(error)) setConflict({});
    else if (isClassRetired(error))
      setFailure(new Error(t('The class was retired meanwhile. Restore it first.')));
    else setFailure(error);
  };

  return {
    conflict,
    failure,
    /** The person has seen the newest record; the next save counts from there. */
    clearConflict: () => setConflict(null),
    /** The label the typed IDs have already, or `null`. */
    refusedLabel: (values: SetFormValues) =>
      refusal?.key === idsKey(values) ? refusal.details : null,
    forgetLabel: () => setRefusal(null),
    /** Sends; a refusal keeps the dialog and its values. */
    run: async (send: () => Promise<void>) => {
      setFailure(null);
      try {
        await send();
        onClose();
      } catch (error) {
        fail(error);
      }
    },
  };
}
