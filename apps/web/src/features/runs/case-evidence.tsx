'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useRunCase } from '@/services/runs';
import { AttachmentsPanel } from '../collab/attachments-panel';
import { FieldLabel } from './run-ui';

/** Evidence files of a run case (screenshots can be pasted anywhere on the page). */
export function CaseEvidence({
  rc,
  canUpload,
  showUploadTime = false,
}: {
  rc: Pick<RunCaseDTO, 'id' | 'attachmentCount'>;
  canUpload: boolean;
  /** Date and time of the upload under each file. */
  showUploadTime?: boolean;
}) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  return (
    <section className="flex flex-col gap-2">
      <FieldLabel>
        {t('Evidence (')}
        {detail.data?.attachments.length ?? rc.attachmentCount})
      </FieldLabel>
      {detail.isError ? (
        <ErrorAlert error={detail.error} onRetry={() => void detail.refetch()} />
      ) : (
        <AttachmentsPanel
          entityType="run_case"
          entityId={rc.id}
          attachments={detail.data?.attachments ?? []}
          canUpload={canUpload}
          pasteToUpload
          showUploadTime={showUploadTime}
        />
      )}
    </section>
  );
}
