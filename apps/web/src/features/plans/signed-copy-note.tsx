'use client';

import type { PlanDTO } from '@tmt/shared';
import { Download, FileCheck, Trash2 } from 'lucide-react';
import { confirmAction } from '@/components/common/confirm-host';
import { IconButton } from '@/components/common/icon-button';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { formatBytes, formatDateTime } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { attachmentUrl } from '@/services/collab';
import { useDeleteSignedCopy } from '@/services/plans';

interface Props {
  plan: PlanDTO;
  projectId: number;
  /** Tester or lead (may remove the file). */
  canWrite: boolean;
}

/**
 * Sign-off is done in the app (Make / Check / Approve), so new scanned copies are no longer
 * attached. A scan attached before that change stays reachable here; nothing shows otherwise.
 */
export function SignedCopyNote({ plan, projectId, canWrite }: Props) {
  const t = useT();
  const remove = useDeleteSignedCopy(projectId);
  const signed = plan.signedCopy;
  if (!signed) return null;

  const onRemove = () =>
    confirmAction({
      title: 'Remove the signed copy?',
      message: `${signed.fileName} is deleted from this plan. The paper original is not affected.`,
      confirmLabel: 'Remove',
      danger: true,
      onConfirm: async () => {
        try {
          await remove.mutateAsync(plan.id);
          notifySuccess('Signed copy removed.');
        } catch (err) {
          notifyError(err, 'Could not remove the signed copy');
        }
      },
    });

  return (
    <Card className="flex-row items-center gap-3 px-5 py-3">
      <FileCheck aria-hidden className="size-5 shrink-0 text-success" />
      <div className="min-w-0 flex-auto">
        <p className="text-sm">
          <span className="font-semibold">{t('Signed copy')}</span>
          {': '}
          <a
            href={signed.url}
            target="_blank"
            rel="noopener"
            className="font-semibold [overflow-wrap:anywhere] text-primary hover:underline"
          >
            {signed.fileName}
          </a>
        </p>
        <p className="text-xs text-muted-foreground">
          {formatBytes(signed.sizeBytes)} · {signed.createdBy?.displayName ?? t('Unknown')} ·{' '}
          {formatDateTime(signed.createdAt)}
        </p>
      </div>
      <IconButton asChild label={t('Download {fileName}', { fileName: signed.fileName })}>
        <a href={attachmentUrl(projectId, signed.id, true)}>
          <Download />
        </a>
      </IconButton>
      {canWrite && (
        <IconButton
          label={t('Remove {fileName}', { fileName: signed.fileName })}
          tone="danger"
          onClick={onRemove}
          disabled={remove.isPending}
        >
          <Trash2 />
        </IconButton>
      )}
    </Card>
  );
}
