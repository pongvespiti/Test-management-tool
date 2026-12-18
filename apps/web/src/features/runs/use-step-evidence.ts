'use client';

import type { AttachmentDTO } from '@tmt/shared';
import { useCallback, useRef, useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { translateNow } from '@/lib/i18n';
import { notifyError } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useDeleteAttachment, useUploadAttachment } from '@/services/collab';
import { useRunCase } from '@/services/runs';
import { pastedImageName } from '../collab/dom';

export interface PendingStepFile {
  id: number;
  stepIndex: number;
  name: string;
  progress: number;
}

/** Pictures and videos of the steps of one run case: who may add / delete, and the upload itself. */
export interface StepEvidence {
  canUpload: boolean;
  forStep: (index: number) => AttachmentDTO[];
  pendingFor: (index: number) => PendingStepFile[];
  upload: (index: number, files: File[]) => void;
  /** A picture pasted into the note box of a step (named like a pasted screenshot). */
  paste: (index: number, files: File[]) => void;
  /** Set when the signed-in user may delete the file. */
  deleteFor: (a: AttachmentDTO) => (() => void) | undefined;
}

export function useStepEvidence(runCaseId: number, editable: boolean): StepEvidence {
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const detail = useRunCase(projectId, runCaseId);
  const { mutateAsync: uploadFile } = useUploadAttachment(projectId);
  const remove = useDeleteAttachment(projectId);
  const [pending, setPending] = useState<PendingStepFile[]>([]);
  const nextId = useRef(1);
  const all = detail.data?.attachments ?? [];

  const start = useCallback(
    (stepIndex: number, file: Blob, name: string) => {
      const id = nextId.current++;
      setPending((p) => [...p, { id, stepIndex, name, progress: 0 }]);
      uploadFile({
        entityType: 'run_case',
        entityId: runCaseId,
        stepIndex,
        file,
        fileName: name,
        onProgress: (f) =>
          setPending((p) => p.map((x) => (x.id === id ? { ...x, progress: f } : x))),
      })
        .catch((err) => notifyError(err, translateNow('Could not upload {name}', { name })))
        .finally(() => setPending((p) => p.filter((x) => x.id !== id)));
    },
    [uploadFile, runCaseId],
  );

  const upload = (index: number, files: File[]) => files.forEach((f) => start(index, f, f.name));
  const paste = (index: number, files: File[]) =>
    files.forEach((f) =>
      start(index, f, f.name && f.name !== 'image.png' ? f.name : pastedImageName(f)),
    );

  const deleteFor = (a: AttachmentDTO) => {
    if (!editable || !(a.createdBy?.id === user?.id || role === 'lead')) return undefined;
    return () =>
      confirmDelete(`file “${a.fileName}”`, () =>
        remove
          .mutateAsync({ attachmentId: a.id, entityType: 'run_case', entityId: runCaseId })
          .catch((e) => notifyError(e, 'Could not delete the file')),
      );
  };

  return {
    canUpload: editable,
    forStep: (index) => all.filter((a) => a.stepIndex === index),
    pendingFor: (index) => pending.filter((p) => p.stepIndex === index),
    upload,
    paste,
    deleteFor,
  };
}
