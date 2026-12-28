'use client';

import {
  CATALOG_ID_PLACES,
  type CatalogChangedDetails,
  type CatalogProposalDetailDTO,
  type CatalogProposalKind,
} from '@tmt/shared';
import { useImperativeHandle, useState, type RefObject } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { askToClose } from '@/hooks/use-close-guard';
import { useDebouncedValue } from '@/hooks/use-debounce';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { useAuth } from '@/providers/auth-provider';
import { flatResolver } from '@/lib/form-errors';
import { translateNow } from '@/lib/i18n';
import {
  useApproveCatalogProposal,
  useCatalogProposal,
  useRejectCatalogProposal,
} from '@/services/catalog-proposals';
import { changedDetails, isReasonRequired, periodOverlapText } from '../catalog-errors';
import { idsKey, typedIds, type SetFormValues } from '../set-form-model';
import {
  approvalBody,
  approvalErrors,
  decisionEffect,
  decisionValues,
  isDecisionTyped,
  kindOf,
  reasonMissing,
  rejectionBody,
  rejectionErrors,
  valuesFor,
} from './decision-model';

/** Runs `next` at once, or after "Close without saving?" when a decision was begun. */
export type AskFirst = (next: () => void) => void;

interface Conflict {
  details: Partial<CatalogChangedDetails>;
  /** The record the person decided on until then. */
  before: CatalogProposalDetailDTO;
}

/**
 * The decision on one waiting request. It counts for the record the person saw (`seen`); when
 * somebody changed it meanwhile, the newest one takes its place with what was typed, and the
 * person looks again before the next press.
 */
export function useDecision({
  opened,
  onDecided,
  askRef,
}: {
  /** The request as it was loaded when it opened. */
  opened: CatalogProposalDetailDTO;
  /** `mine` false: somebody else decided first, and this decision was not saved. */
  onDecided: (mine: boolean) => void;
  askRef: RefObject<AskFirst | null>;
}) {
  const { me } = useAuth();
  const [seen, setSeen] = useState(opened);
  const [kind, setKind] = useState(() => kindOf(opened));
  const [editing, setEditing] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<SetFormValues>({
    defaultValues: decisionValues(opened, kind),
    resolver: flatResolver((typed) => approvalErrors(seen, kind, typed)),
  });
  const values = useWatch({ control: form.control }) as SetFormValues;
  const typed = isDecisionTyped(seen, kind, values);

  // Other IDs than those of the request may be those of a set that exists, with its own label.
  const wanted = idsKey(values);
  const settled = useDebouncedValue(wanted);
  const isOther = wanted !== idsKey(seen.ids);
  const lookup = useCatalogProposal(
    seen.id,
    isOther && settled === wanted ? typedIds(values) : null,
  );
  const checking = isOther && (settled !== wanted || lookup.isFetching);
  const existingSet = isOther ? (lookup.data?.existingSet ?? null) : seen.existingSet;
  const effect = decisionEffect(seen, kind, values, checking ? null : existingSet);

  const newest = useCatalogProposal(seen.id);
  const approve = useApproveCatalogProposal();
  const reject = useRejectCatalogProposal();
  const busy = approve.isPending || reject.isPending;

  const setAll = (next: SetFormValues) => {
    for (const place of CATALOG_ID_PLACES) form.setValue(place, next[place]);
    form.setValue('start', next.start);
    form.setValue('startUnknown', next.startUnknown);
    form.setValue('otherClassIds', next.otherClassIds);
  };

  const chooseKind = (next: CatalogProposalKind) => {
    setAll(valuesFor(form.getValues(), { seen, kind }, { seen, kind: next }));
    setKind(next);
    setFailure(null);
    form.clearErrors();
  };

  /** Somebody else was faster: goes on from what is recorded now. */
  const lookAgain = async (details: Partial<CatalogChangedDetails>) => {
    const { data: now, error } = await newest.refetch();
    if (!now) return setFailure(error);
    // Decided meanwhile: the page shows that in place of the form. It can be the own decision, when
    // only its answer was lost on the way.
    if (now.status !== 'waiting') return onDecided(now.decision?.by?.id === me?.user.id);
    const nextKind = now.wrongSet ? kind : 'new_configuration';
    setAll(valuesFor(form.getValues(), { seen, kind }, { seen: now, kind: nextKind }));
    setKind(nextKind);
    setConflict({ details, before: seen });
    setSeen(now);
  };

  const fail = async (error: unknown) => {
    const changed = changedDetails(error);
    const overlap = periodOverlapText(error, translateNow);
    if (changed) return lookAgain(changed);
    if (overlap) {
      setEditing(true);
      form.setError('start', { message: overlap });
    } else if (isReasonRequired(error)) form.setError('reason', { message: reasonMissing() });
    else setFailure(error);
  };

  const send = async (run: () => Promise<unknown>) => {
    setFailure(null);
    setConflict(null);
    try {
      await run();
      onDecided(true);
    } catch (error) {
      await fail(error);
    }
  };
  const onApprove = form.handleSubmit(
    (checked) =>
      send(() => approve.mutateAsync({ id: seen.id, body: approvalBody(seen, kind, checked) })),
    // A field that has to be put right must be there to see.
    (errors) => setEditing((on) => on || Object.keys(errors).some((name) => name !== 'reason')),
  );
  /** A rejection needs only its reason, whatever stands in the other fields. */
  const onReject = async () => {
    const sent = form.getValues();
    const { reason } = rejectionErrors(seen, sent);
    if (reason) return form.setError('reason', { message: reason }, { shouldFocus: true });
    await send(() => reject.mutateAsync({ id: seen.id, body: rejectionBody(seen, sent) }));
  };

  useLeaveGuard(typed && !busy, {
    message: translateNow('What you typed is not saved and will be lost.'),
  });
  useImperativeHandle(askRef, () => (next: () => void) => {
    if (busy) return;
    if (typed) askToClose(next);
    else next();
  });

  const isRetired = seen.class.retired && effect.step === 'record';
  // The API refuses such a start; "Edit before approving" changes it.
  const isStartRefused = effect.step === 'record' && effect.startProblem !== null;
  return {
    form,
    seen,
    kind,
    chooseKind,
    values,
    effect,
    /** The class is retired, so it gets no new set. */
    isRetired,
    /** The IDs have a set with its own label already, so none is asked. */
    hasLabel: checking || existingSet !== null,
    editing,
    setEditing,
    conflict,
    failure,
    lookupError: isOther ? lookup.error : null,
    retryLookup: () => void lookup.refetch(),
    approving: approve.isPending,
    rejecting: reject.isPending,
    busy,
    canApprove:
      !checking &&
      !isRetired &&
      !isStartRefused &&
      effect.step !== 'refused' &&
      !(isOther && lookup.isError) &&
      !busy,
    onApprove,
    onReject,
  };
}

export type Decision = ReturnType<typeof useDecision>;
