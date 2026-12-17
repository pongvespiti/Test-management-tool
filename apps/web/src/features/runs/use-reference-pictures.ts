import type { AttachmentDTO } from '@tmt/shared';
import { useAttachments } from '@/services/collab';
import { useProject } from '@/providers/project-provider';

/** Only pictures count as reference pictures; a pdf, a video or any other file is left out. */
export function referencePictures(attachments: readonly AttachmentDTO[]): AttachmentDTO[] {
  return attachments.filter((a) => a.mimeType.startsWith('image/'));
}

/**
 * The reference pictures of a library case, read live from its attachments (edit or delete them
 * there and every run follows). `testCaseId` is null for a case that was deleted from the library:
 * the query stays off and there are no pictures. Reading needs no more than project membership.
 */
export function useReferencePictures(testCaseId: number | null) {
  const { projectId } = useProject();
  const query = useAttachments(projectId, 'test_case', testCaseId);
  return {
    pictures: referencePictures(query.data ?? []),
    /** True only while the first answer is on its way (a deleted case never loads). */
    loading: testCaseId !== null && query.isPending,
  };
}
