'use client';

import { QueryState, Spinner } from '@/components/common/error-alert';
import { FieldCaption } from '@/components/common/list-controls';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useAttachments } from '@/services/collab';
import { referencePictures } from '../runs/use-reference-pictures';
import { AttachmentsPanel } from '../collab/attachments-panel';

/**
 * Reference pictures of a library case: the pictures a tester sees beside the precondition when
 * the case is run. Testers and leads add and remove them here (the server asks for the `comment`
 * role on a case); everyone else only looks. Hidden for a reader when the case has none.
 */
export function CasePictures({ caseId }: { caseId: number }) {
  const t = useT();
  const { projectId, can } = useProject();
  const canUpload = can('comment');
  const query = useAttachments(projectId, 'test_case', caseId);
  const pictures = referencePictures(query.data ?? []);
  if (!canUpload && pictures.length === 0 && !query.isError) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <FieldCaption className="mb-0">
        {t('Reference pictures')}
        {pictures.length > 0 ? ` (${pictures.length})` : ''}
      </FieldCaption>
      {canUpload && (
        <p className="text-xs text-muted-foreground">
          {t('Pictures added here appear as reference pictures when the case is run.')}
        </p>
      )}
      <QueryState query={query} loader={<Spinner />}>
        <AttachmentsPanel
          entityType="test_case"
          entityId={caseId}
          attachments={pictures}
          canUpload={canUpload}
          imagesOnly
        />
      </QueryState>
    </div>
  );
}
