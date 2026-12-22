'use client';

import type { CatalogClassDTO, CatalogModelDetailDTO, CatalogSizeDTO } from '@tmt/shared';
import { useRouter } from 'next/navigation';
import { confirmAction, confirmDelete } from '@/components/common/confirm-host';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess, notifyWarning } from '@/lib/notify';
import { routes } from '@/lib/routes';
import {
  useDeleteCatalogClass,
  useDeleteCatalogModel,
  useDeleteCatalogSize,
  useRestoreCatalogClass,
  useRestoreCatalogModel,
  useRestoreCatalogSize,
  useRetireCatalogClass,
  useRetireCatalogModel,
  useRetireCatalogSize,
} from '@/services/catalog';
import { inUseDetails } from './catalog-errors';

type Action = 'retire' | 'restore' | 'delete';

const DONE: Record<Action, string> = {
  retire: '{name} is retired.',
  restore: '{name} is in use again.',
  delete: '{name} deleted.',
};
const FAILED: Record<Action, string> = {
  retire: 'Could not retire {name}',
  restore: 'Could not restore {name}',
  delete: 'Could not delete {name}',
};

/** Every text above, for the test of the Thai wording. */
export const ACTION_TEXTS = [...Object.values(DONE), ...Object.values(FAILED)];

/** Why a model or class cannot be deleted: a set was recorded for it. */
const hasSets = (name: string) =>
  translateNow('{name} has recorded SW/EEPROM sets. Retire it instead.', { name });
const usedByModels = (count = 0) =>
  translateNow('Used by {models}. Retire it instead.', { models: pluralize(count, 'model') });

/** Runs an action and tells the person how it went; gives whether it worked. */
async function run(
  action: Action,
  name: string,
  send: () => Promise<unknown>,
  inUseText: (count?: number) => string,
): Promise<boolean> {
  try {
    await send();
    notifySuccess(translateNow(DONE[action], { name }));
    return true;
  } catch (error) {
    const inUse = inUseDetails(error);
    if (inUse) notifyWarning(inUseText(inUse.count));
    else notifyError(error, translateNow(FAILED[action], { name }));
    return false;
  }
}

const confirmRetire = (name: string, onConfirm: () => Promise<unknown>) =>
  confirmAction({
    title: translateNow('Retire {name}?', { name }),
    message:
      'It leaves the lists where people choose. Its data and history stay, and you can restore it later.',
    confirmLabel: 'Retire',
    danger: true,
    onConfirm,
  });

const historyStays = (text = translateNow('The history stays.')) => <> {text}</>;

/** Retire, restore and delete a model. After a delete its page is gone, so the list opens. */
export function useModelActions() {
  const router = useRouter();
  const retire = useRetireCatalogModel();
  const restore = useRestoreCatalogModel();
  const remove = useDeleteCatalogModel();
  return {
    retire: ({ id, code }: CatalogModelDetailDTO) =>
      confirmRetire(code, () =>
        run(
          'retire',
          code,
          () => retire.mutateAsync(id),
          () => hasSets(code),
        ),
      ),
    restore: ({ id, code }: CatalogModelDetailDTO) =>
      run(
        'restore',
        code,
        () => restore.mutateAsync(id),
        () => hasSets(code),
      ),
    remove: ({ id, code, classes }: CatalogModelDetailDTO) =>
      confirmDelete(
        `model ${code}`,
        async () => {
          if (
            await run(
              'delete',
              code,
              () => remove.mutateAsync(id),
              () => hasSets(code),
            )
          )
            router.push(routes.catalog);
        },
        historyStays(
          classes.length > 0
            ? translateNow('Its {classes} are deleted too. The history stays.', {
                classes: pluralize(classes.length, 'class', 'classes'),
              })
            : undefined,
        ),
      ),
  };
}

/** Retire, restore and delete a class of a model. */
export function useClassActions() {
  const retire = useRetireCatalogClass();
  const restore = useRestoreCatalogClass();
  const remove = useDeleteCatalogClass();
  return {
    retire: ({ id, code }: CatalogClassDTO) =>
      confirmRetire(code, () =>
        run(
          'retire',
          code,
          () => retire.mutateAsync(id),
          () => hasSets(code),
        ),
      ),
    restore: ({ id, code }: CatalogClassDTO) =>
      run(
        'restore',
        code,
        () => restore.mutateAsync(id),
        () => hasSets(code),
      ),
    remove: ({ id, code }: CatalogClassDTO) =>
      confirmDelete(
        `class ${code}`,
        () =>
          run(
            'delete',
            code,
            () => remove.mutateAsync(id),
            () => hasSets(code),
          ),
        historyStays(),
      ),
  };
}

/** Retire, restore and delete a size of the shared list; retiring is confirmed in its row. */
export function useSizeActions() {
  const t = useT();
  const retire = useRetireCatalogSize();
  const restore = useRestoreCatalogSize();
  const remove = useDeleteCatalogSize();
  const nameOf = ({ size }: CatalogSizeDTO) => t('Class {size}', { size });
  return {
    retiring: retire.isPending,
    retire: (size: CatalogSizeDTO) =>
      run('retire', nameOf(size), () => retire.mutateAsync(size.id), usedByModels),
    restore: (size: CatalogSizeDTO) =>
      run('restore', nameOf(size), () => restore.mutateAsync(size.id), usedByModels),
    remove: (size: CatalogSizeDTO) =>
      confirmDelete(
        `class ${size.size}`,
        () => run('delete', nameOf(size), () => remove.mutateAsync(size.id), usedByModels),
        historyStays(),
      ),
  };
}
