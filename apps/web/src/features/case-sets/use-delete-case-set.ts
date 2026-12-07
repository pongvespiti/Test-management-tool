'use client';

import type { CaseSetDTO } from '@tmt/shared';
import { confirmAction } from '@/components/common/confirm-host';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useDeleteCaseSet } from '@/services/case-sets';

/** Asks, then deletes a case set (the cases stay in the library and in runs). */
export function useConfirmDeleteCaseSet(onDeleted?: (set: CaseSetDTO) => void) {
  const { projectId } = useProject();
  const remove = useDeleteCaseSet(projectId);
  return (s: CaseSetDTO) =>
    confirmAction({
      title: translateNow('Delete case set “{name}”?', { name: s.name }),
      message: 'The cases stay in the library and in existing runs.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        try {
          await remove.mutateAsync(s.id);
          notifySuccess(translateNow('“{name}” deleted.', { name: s.name }));
          onDeleted?.(s);
        } catch (err) {
          notifyError(err, 'Could not delete the case set');
        }
      },
    });
}
