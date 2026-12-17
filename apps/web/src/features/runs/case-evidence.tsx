'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useRunCase } from '@/services/runs';
import { AttachmentsPanel } from '../collab/attachments-panel';
import { FieldLabel } from './run-ui';

/**
 * Evidence files of a run case. Screenshots can be pasted anywhere on the page while
 * `pasteToUpload` is on; `tiles` is the layout of the Result tab (drop zone first, larger tiles).
 */
export function CaseEvidence({
  rc,
  canUpload,
  tiles = false,
  pasteToUpload = true,
}: {
  rc: Pick<RunCaseDTO, 'id' | 'attachmentCount'>;
  canUpload: boolean;
  tiles?: boolean;
  /** Off while the Result tab is not the one on screen, so a paste does not upload unseen. */
  pasteToUpload?: boolean;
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
          pasteToUpload={pasteToUpload}
          tiles={tiles}
        />
      )}
    </section>
  );
}
