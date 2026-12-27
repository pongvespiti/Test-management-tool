import type { AppVersionDTO } from '@tmt/shared';
import { confirmDelete } from '@/components/common/confirm-host';
import { useT } from '@/lib/i18n';
import {
  useDeleteAppVersion,
  useRestoreAppVersion,
  useRetireAppVersion,
} from '@/services/app-versions';
import { historyStays, runAction } from '../use-catalog-actions';
import { versionInUseText } from './app-version-errors';

/** Retire, restore and delete an app version; retiring is asked in its row. */
export function useVersionActions() {
  const t = useT();
  const retire = useRetireAppVersion();
  const restore = useRestoreAppVersion();
  const remove = useDeleteAppVersion();
  const inUse = (name: string) => (_count: number | undefined, error: unknown) =>
    versionInUseText(name, error, t);
  return {
    retiring: retire.isPending,
    retire: ({ id, name }: AppVersionDTO) =>
      runAction('retire', name, () => retire.mutateAsync(id), inUse(name)),
    restore: ({ id, name }: AppVersionDTO) =>
      runAction('restore', name, () => restore.mutateAsync(id), inUse(name)),
    remove: ({ id, name }: AppVersionDTO) =>
      confirmDelete(
        `version ${name}`,
        () => runAction('delete', name, () => remove.mutateAsync(id), inUse(name)),
        historyStays(),
      ),
  };
}
