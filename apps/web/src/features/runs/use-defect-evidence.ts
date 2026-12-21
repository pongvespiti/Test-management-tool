'use client';

import type { AttachmentDTO, RunCaseDTO } from '@tmt/shared';
import { useCallback, useMemo, useRef, useState } from 'react';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifyWarning } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { isApiError } from '@/services/client';
import { useAttachments, useDeleteAttachment, useUploadAttachment } from '@/services/collab';
import { useOptions } from '@/services/options';
import { pastedImageName } from '../collab/dom';
import {
  actualScreenId,
  copyFileOptions,
  selectedCopyIds,
  type CopyFileOption,
} from './defect-copy-files';

/** A file uploaded from the "New defect" dialog as evidence of the failing step. */
export interface UploadedDefectFile {
  id: string;
  fileName: string;
}

/** The server message of a stored file that was lost: `The stored file NAME is missing and …`. */
const MISSING_NAME = /^The stored file (.+) is missing and cannot be copied$/;

/**
 * Everything the "New defect" dialog knows about the files of an NG step: what is offered, what is
 * ticked, the files added from the dialog (uploaded at once as evidence of the step, so they can be
 * removed again when the dialog is cancelled) and what to do when the API says a file is gone.
 * Pass `null` for a defect that is not started from a step.
 */
export function useDefectEvidence(
  rc: Pick<RunCaseDTO, 'id' | 'testCaseId'> | null,
  stepIndex: number | null,
) {
  const { projectId } = useProject();
  const options = useOptions();
  const max = options.data?.limits.maxDefectCopyAttachments ?? 0;
  const runFiles = useAttachments(
    projectId,
    'run_case',
    stepIndex === null ? null : (rc?.id ?? null),
  );
  const references = useAttachments(
    projectId,
    'test_case',
    stepIndex === null ? null : (rc?.testCaseId ?? null),
  );
  const upload = useUploadAttachment(projectId);
  const remove = useDeleteAttachment(projectId);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set());
  const [uploaded, setUploaded] = useState<UploadedDefectFile[]>([]);
  // Uploads still running: closing the dialog must wait for them (and count them) too.
  const [pending, setPending] = useState(0);
  const inflight = useRef(new Set<Promise<unknown>>());
  const uploadedRef = useRef<UploadedDefectFile[]>([]);

  const list = useMemo(
    () =>
      stepIndex === null
        ? []
        : copyFileOptions(references.data ?? [], runFiles.data ?? [], stepIndex),
    [references.data, runFiles.data, stepIndex],
  );
  const ids = useMemo(
    () =>
      selectedCopyIds(
        list.filter((o) => !dropped.has(o.attachment.id)),
        unticked,
        ticked,
        max,
      ),
    [list, dropped, unticked, ticked, max],
  );
  // A case without a test case has no reference list (that query never runs).
  const referencesDone = rc?.testCaseId == null || !references.isPending;
  const ready =
    stepIndex !== null && !runFiles.isPending && referencesDone && options.data !== undefined;

  const toggle = (o: CopyFileOption, on: boolean) => {
    const id = o.attachment.id;
    const flip = (s: ReadonlySet<string>, add: boolean) => {
      const next = new Set(s);
      if (add) next.add(id);
      else next.delete(id);
      return next;
    };
    if (o.defaultOn) setUnticked((s) => flip(s, !on));
    else setTicked((s) => flip(s, on));
  };

  const add = useCallback(
    (files: File[], pasted = false) => {
      if (rc === null || stepIndex === null) return;
      files.forEach((f) => {
        setPending((n) => n + 1);
        const job = upload
          .mutateAsync({
            entityType: 'run_case',
            entityId: rc.id,
            stepIndex,
            file: f,
            fileName: pasted && (!f.name || f.name === 'image.png') ? pastedImageName(f) : f.name,
          })
          .then((a: AttachmentDTO) => {
            const file = { id: a.id, fileName: a.fileName };
            uploadedRef.current = [...uploadedRef.current, file];
            setUploaded(uploadedRef.current);
          })
          .catch((err: unknown) => notifyError(err, 'Could not upload the file'))
          .finally(() => {
            inflight.current.delete(job);
            setPending((n) => n - 1);
          });
        inflight.current.add(job);
      });
    },
    // `mutateAsync` is stable; the mutation object is not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [upload.mutateAsync, rc?.id, stepIndex],
  );

  /** Deletes the files uploaded from this dialog (the tester chose Remove), after running uploads end. */
  const removeUploaded = async () => {
    if (rc === null) return;
    await Promise.allSettled(inflight.current);
    const files = uploadedRef.current;
    uploadedRef.current = [];
    await Promise.all(
      files.map((u) =>
        remove
          .mutateAsync({ attachmentId: u.id, entityType: 'run_case', entityId: rc.id })
          .catch((err: unknown) => notifyError(err, 'Could not delete the file')),
      ),
    );
    setUploaded([]);
  };

  /**
   * When creating failed because a ticked file is gone (BAD_ATTACHMENT, FILE_MISSING): reloads the
   * file lists, unticks the file(s) and tells the tester which one. Everything else in the form is
   * left alone. Returns true when the error was handled here.
   */
  const recoverFromCopyError = async (err: unknown): Promise<boolean> => {
    if (!isApiError(err) || (err.code !== 'BAD_ATTACHMENT' && err.code !== 'FILE_MISSING'))
      return false;
    const [fresh, freshRefs] = await Promise.all([runFiles.refetch(), references.refetch()]);
    const still = new Set([...(fresh.data ?? []), ...(freshRefs.data ?? [])].map((a) => a.id));
    const named = MISSING_NAME.exec(err.message)?.[1];
    const gone = list.filter((o) => {
      const id = o.attachment.id;
      if (!ids.includes(id)) return false;
      return named ? o.attachment.fileName === named : !still.has(id);
    });
    setDropped((s) => new Set([...s, ...gone.map((o) => o.attachment.id)]));
    const names = gone.map((o) => o.attachment.fileName);
    notifyWarning(
      names.length > 0
        ? translateNow('{names} is no longer available and was unticked. The rest is kept.', {
            names: names.join(', '),
          })
        : named
          ? translateNow('{names} is no longer available and was unticked. The rest is kept.', {
              names: named,
            })
          : translateNow(
              'A selected file is no longer available. The file list was reloaded; check the ticks and try again.',
            ),
    );
    return true;
  };

  return {
    list,
    ids,
    actualId: actualScreenId(list, ids),
    ready,
    max,
    full: ids.length >= max,
    missing: dropped,
    toggle,
    add,
    uploading: pending > 0,
    uploaded,
    /** Files saved plus uploads still running: what the keep/remove question counts. */
    addedCount: uploaded.length + pending,
    removeUploaded,
    recoverFromCopyError,
  };
}

export type DefectEvidence = ReturnType<typeof useDefectEvidence>;
