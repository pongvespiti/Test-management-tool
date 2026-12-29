/**
 * Results that were entered but that the server has not answered yet: what is kept per person on
 * this computer, and what an answer of the server means for it.
 */
import type { ResultConflictDetails, ResultStatus } from '@tmt/shared';
import { ApiError } from '@/services/client';
import type { SetResultBody } from '@/services/runs';
import type { ResultDraft } from '../drafts';

export type UnsentState =
  /** Sending or about to be sent again. */
  | 'waiting'
  /** The session ended: sent after the same person signs in again. */
  | 'auth'
  /** Somebody else recorded meanwhile: the person chooses. */
  | 'conflict'
  /** Kept as a draft after "keep the other result"; never sent by itself. */
  | 'held'
  /** The server refused the content: the case opens again with it. */
  | 'refused'
  /** May not be saved any more (plan completed, no right, case removed). */
  | 'closed';

/** One press of Save. */
export interface PendingSave {
  /** Made up once; every retry carries it, so the server records it once. */
  key: string;
  body: SetResultBody;
  /** The newest result the person had seen (null = none). */
  seen: number | null;
  draft: ResultDraft;
  /** Sent at least once: the server may have it even without an answer. */
  tried?: boolean;
  /** Undo was pressed: take the result back as soon as the server has answered the save. */
  undo?: boolean;
}

export type TheirResult = ResultConflictDetails['result'];

export interface UnsentResult {
  userId: number;
  projectId: number;
  runId: number;
  runCaseId: number;
  displayId: string;
  state: UnsentState;
  /** Unanswered saves, oldest first (empty for a held draft). */
  saves: PendingSave[];
  draft: ResultDraft;
  /** Typed work kept after "keep the other result", until it is deleted or a save is answered. */
  kept?: ResultDraft;
  /** `kept` was never offered (it could not go when a new save came): a save does not delete it. */
  keepKept?: boolean;
  /** The result in the way (state `conflict`). */
  theirs?: TheirResult;
  /** What the server said (states `refused`, `closed`). */
  message?: string;
  /** A try got no answer: shown in the yellow line. */
  failed?: boolean;
  /** The person stayed on the case (Save, not Save and next): a conflict opens at once. */
  stay?: boolean;
  at: number;
}

export type FailureKind = 'retry' | 'auth' | 'conflict' | 'closed' | 'refused';

/** What to do with a save that did not succeed. */
export function failureKind(err: unknown): FailureKind {
  if (!(err instanceof ApiError)) return 'retry';
  const { status, code } = err;
  if (status === 0 || status >= 500 || status === 408 || status === 429) return 'retry';
  if (status === 401 || code === 'SIGNED_IN_AS_OTHER') return 'auth';
  if (code === 'CSRF_REJECTED' || code === 'PASSWORD_CHANGE_REQUIRED') return 'auth';
  if (code === 'RESULT_CHANGED') return 'conflict';
  if (code === 'PLAN_LOCKED' || status === 403 || status === 404) return 'closed';
  return 'refused';
}

export const theirsOf = (err: unknown): TheirResult =>
  err instanceof ApiError
    ? ((err.details as ResultConflictDetails | undefined)?.result ?? null)
    : null;

type Texts = {
  actualResult?: string | null;
  remark?: string | null;
  stepResults?: readonly { actual?: string }[] | null;
};

const noText = (t: Texts) =>
  !t.actualResult?.trim() &&
  !t.remark?.trim() &&
  !(t.stepResults ?? []).some((s) => s.actual?.trim());

/** Same result and nothing written on either side: there is nothing to ask. */
export function sameAnswer(theirs: TheirResult, mine: ResultDraft, status: ResultStatus): boolean {
  return theirs !== null && theirs.status === status && noText(theirs) && noText(mine);
}

/** Everything the queued saves would have written, as one body (later values win). */
export const mergedBody = (saves: readonly PendingSave[]): SetResultBody =>
  Object.assign({}, ...saves.map((s) => s.body)) as SetResultBody;

/** A random key; `crypto.randomUUID` is missing on a plain http address, this is not. */
export function newSaveKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The last save of an entry that is not being undone (what the case is going to show). */
export const liveSave = (entry: Pick<UnsentResult, 'saves'>): PendingSave | undefined =>
  entry.saves.findLast((s) => !s.undo);

/** An undo of this case waits for the server: what was typed is kept until it is done. */
export const isUndoing = (entry: Pick<UnsentResult, 'saves'> | null): boolean =>
  !!entry?.saves.some((s) => s.undo);
