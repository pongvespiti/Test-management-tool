'use client';

import {
  retireServerFeatureSchema,
  type CatalogClassDTO,
  type CatalogFunctionDTO,
  type CatalogFunctionMove,
  type CatalogModelDetailDTO,
  type CatalogServerFeatureDTO,
  type CatalogSizeDTO,
} from '@tmt/shared';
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
import {
  useDeleteCatalogFunction,
  useRestoreCatalogFunction,
  useRetireCatalogFunction,
  useUpdateCatalogFunction,
} from '@/services/catalog-functions';
import {
  useDeleteServerFeature,
  useRestoreServerFeature,
  useRetireServerFeature,
} from '@/services/catalog-server';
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
/** The same for a delete: the runs that name the model or class, when there are any. */
const isUsed = (name: string) => (_count: number | undefined, error: unknown) => {
  const runs = inUseDetails(error)?.runs ?? 0;
  if (runs === 0) return hasSets(name);
  return translateNow('{name} is used in {runs}. Retire it instead.', {
    name,
    runs: pluralize(runs, 'run'),
  });
};
const usedByModels = (count = 0) =>
  translateNow('Used by {models}. Retire it instead.', { models: pluralize(count, 'model') });

const stillUsed = (name: string) =>
  translateNow('Something still uses {name}. Retire it instead.', { name });

const inUseText = (name: string) => () => stillUsed(name);

/** Runs an action and tells the person how it went; gives whether it worked. */
export async function runAction(
  action: Action,
  name: string,
  send: () => Promise<unknown>,
  inUseText: (count: number | undefined, error: unknown) => string,
): Promise<boolean> {
  try {
    await send();
    notifySuccess(translateNow(DONE[action], { name }));
    return true;
  } catch (error) {
    const inUse = inUseDetails(error);
    if (inUse) notifyWarning(inUseText(inUse.count, error));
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

export const historyStays = (text = translateNow('The history stays.')) => <> {text}</>;

/** Retire, restore and delete a model. After a delete its page is gone, so the list opens. */
export function useModelActions() {
  const router = useRouter();
  const retire = useRetireCatalogModel();
  const restore = useRestoreCatalogModel();
  const remove = useDeleteCatalogModel();
  return {
    retire: ({ id, code }: CatalogModelDetailDTO) =>
      confirmRetire(code, () =>
        runAction(
          'retire',
          code,
          () => retire.mutateAsync(id),
          () => hasSets(code),
        ),
      ),
    restore: ({ id, code }: CatalogModelDetailDTO) =>
      runAction(
        'restore',
        code,
        () => restore.mutateAsync(id),
        () => hasSets(code),
      ),
    remove: ({ id, code, classes }: CatalogModelDetailDTO) =>
      confirmDelete(
        `model ${code}`,
        async () => {
          if (await runAction('delete', code, () => remove.mutateAsync(id), isUsed(code)))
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
        runAction(
          'retire',
          code,
          () => retire.mutateAsync(id),
          () => hasSets(code),
        ),
      ),
    restore: ({ id, code }: CatalogClassDTO) =>
      runAction(
        'restore',
        code,
        () => restore.mutateAsync(id),
        () => hasSets(code),
      ),
    remove: ({ id, code }: CatalogClassDTO) =>
      confirmDelete(
        `class ${code}`,
        () => runAction('delete', code, () => remove.mutateAsync(id), isUsed(code)),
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
      runAction('retire', nameOf(size), () => retire.mutateAsync(size.id), usedByModels),
    restore: (size: CatalogSizeDTO) =>
      runAction('restore', nameOf(size), () => restore.mutateAsync(size.id), usedByModels),
    remove: (size: CatalogSizeDTO) =>
      confirmDelete(
        `class ${size.size}`,
        () => runAction('delete', nameOf(size), () => remove.mutateAsync(size.id), usedByModels),
        historyStays(),
      ),
  };
}

/** Move, retire, restore and delete a unit function; retiring is confirmed in its row. */
export function useFunctionActions() {
  const update = useUpdateCatalogFunction();
  const retire = useRetireCatalogFunction();
  const restore = useRestoreCatalogFunction();
  const remove = useDeleteCatalogFunction();
  return {
    /** Until the list is read again the next move would send an old `updatedAt`. */
    moving: update.isPending,
    move: async ({ id, name, updatedAt }: CatalogFunctionDTO, move: CatalogFunctionMove) => {
      try {
        await update.mutateAsync({ id, body: { move, updatedAt } });
      } catch (error) {
        notifyError(error, translateNow('Could not move {name}', { name }));
      }
    },
    retire: ({ id, name }: CatalogFunctionDTO) =>
      runAction('retire', name, () => retire.mutateAsync(id), inUseText(name)),
    restore: ({ id, name }: CatalogFunctionDTO) =>
      runAction('restore', name, () => restore.mutateAsync(id), inUseText(name)),
    remove: ({ id, name }: CatalogFunctionDTO) =>
      confirmDelete(
        `function ${name}`,
        () => runAction('delete', name, () => remove.mutateAsync(id), inUseText(name)),
        historyStays(),
      ),
  };
}

/** Retire, restore and delete a server feature; retiring is confirmed in its row, with a reason. */
export function useServerFeatureActions() {
  const retire = useRetireServerFeature();
  const restore = useRestoreServerFeature();
  const remove = useDeleteServerFeature();
  return {
    retire: ({ id, name }: CatalogServerFeatureDTO, reason: string) =>
      runAction(
        'retire',
        name,
        () => retire.mutateAsync({ id, body: retireServerFeatureSchema.parse({ reason }) }),
        inUseText(name),
      ),
    restore: ({ id, name }: CatalogServerFeatureDTO) =>
      runAction('restore', name, () => restore.mutateAsync(id), inUseText(name)),
    remove: ({ id, name }: CatalogServerFeatureDTO) =>
      confirmDelete(
        `server feature ${name}`,
        () => runAction('delete', name, () => remove.mutateAsync(id), usedByModels),
        historyStays(),
      ),
  };
}
