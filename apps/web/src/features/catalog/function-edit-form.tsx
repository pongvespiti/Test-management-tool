'use client';

import { updateCatalogFunctionSchema, type CatalogFunctionDTO } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { useUpdateCatalogFunction } from '@/services/catalog-functions';
import { functionNameTakenText } from './catalog-errors';
import { NamesEditForm } from './names-edit-form';

/** The names of one function, in the row below it. */
export function FunctionEditForm({ fn, onClose }: { fn: CatalogFunctionDTO; onClose: () => void }) {
  const t = useT();
  const update = useUpdateCatalogFunction();
  return (
    <NamesEditForm
      record={fn}
      schema={updateCatalogFunctionSchema}
      save={(id, body) => update.mutateAsync({ id, body })}
      takenText={functionNameTakenText}
      failureTitle={t('Could not save the function')}
      onClose={onClose}
    />
  );
}
