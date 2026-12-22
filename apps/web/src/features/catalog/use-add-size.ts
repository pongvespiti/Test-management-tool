'use client';

import { CATALOG_ERRORS, createCatalogSizeSchema, type CatalogSizeDTO } from '@tmt/shared';
import { schemaErrors } from '@/lib/form-errors';
import { useT } from '@/lib/i18n';
import { errorMessage } from '@/lib/notify';
import { useCatalogSizes, useCreateCatalogSize } from '@/services/catalog';
import { ApiError } from '@/services/client';
import { sizeTakenText } from './catalog-errors';

/** A typed size as a request body; empty text is "Required", not 0. */
export const sizeBody = (text: string) => ({
  size: text.trim() === '' ? undefined : Number(text),
});

/** Adds a class size to the shared list. Gives the new size, or the message to show at the field. */
export function useAddSize() {
  const t = useT();
  const create = useCreateCatalogSize();
  const sizes = useCatalogSizes().data ?? [];

  const add = async (text: string): Promise<{ size: CatalogSizeDTO } | { error: string }> => {
    const body = sizeBody(text);
    const invalid = schemaErrors(createCatalogSizeSchema, body).size;
    if (Number.isNaN(body.size)) return { error: t('Enter a whole number, for example 25.') };
    if (invalid) return { error: invalid };
    try {
      return { size: await create.mutateAsync(createCatalogSizeSchema.parse(body)) };
    } catch (error) {
      const taken = sizes.find((s) => s.size === body.size);
      if (error instanceof ApiError && error.code === CATALOG_ERRORS.sizeTaken && taken?.retiredAt)
        return {
          error: t('Class {size} is in the list but retired. Restore it in Manage lists.', {
            size: taken.size,
          }),
        };
      return { error: sizeTakenText(error, t) ?? errorMessage(error) };
    }
  };
  return { add, busy: create.isPending };
}
