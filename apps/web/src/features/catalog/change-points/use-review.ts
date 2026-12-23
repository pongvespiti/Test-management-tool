'use client';

import {
  compareCatalogFunctions,
  type CatalogChangedDetails,
  type CatalogSetDetailDTO,
} from '@tmt/shared';
import { useMemo, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useFinaliseCatalogSet, useUpdateCatalogChangePoints } from '@/services/catalog';
import { useCatalogFunctions } from '@/services/catalog-functions';
import { changedDetails, isFunctionRetired, isSetStateChanged } from '../catalog-errors';
import {
  changePointsBody,
  finaliseBody,
  isTouched,
  newPoint,
  openForm,
  rebaseReview,
  type LookAgain,
  type PointDraft,
  type ReviewForm,
  type ReviewMode,
} from './review-form';
import { missingText, usersName } from './review-texts';

/** State of the dialog "Change to Final" and "Edit change points". */
export function useReview({
  code,
  opened,
  openedMode,
  now,
  setSeen,
  maxPoints,
  onClose,
}: {
  /** Of the class whose menu opened this; named when no class uses the set now. */
  code: string;
  /** The set as the person saw it. */
  opened: CatalogSetDetailDTO;
  openedMode: ReviewMode;
  /** The newest state; undefined while it loads. */
  now: CatalogSetDetailDTO | undefined;
  setSeen: (set: CatalogSetDetailDTO) => void;
  maxPoints: number;
  onClose: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState(openedMode);
  const [form, setForm] = useState<ReviewForm>(() => openForm(opened, openedMode));
  const [cards, setCards] = useState(0);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [look, setLook] = useState<LookAgain | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const finalise = useFinaliseCatalogSet();
  const update = useUpdateCatalogChangePoints();
  const functionsQuery = useCatalogFunctions({ fresh: true });
  const list = functionsQuery.data;
  const functions = useMemo(() => list?.toSorted(compareCatalogFunctions), [list]);
  const saving = finalise.isPending || update.isPending;
  const touched = isTouched(form, opened, mode);
  const missingOf = (next: ReviewForm, nextMode: ReviewMode, seen: CatalogSetDetailDTO) =>
    missingText({ form: next, mode: nextMode, seen, functions, maxPoints, t });

  const lost = translateNow('The change points you typed are not saved and will be lost.');
  /** X, Escape, a press outside, Cancel and the Back button. */
  const requestClose = () => {
    if (saving) return;
    if (!touched) return onClose();
    confirmAction({
      title: translateNow('Close without saving?'),
      message: lost,
      confirmLabel: translateNow('Close without saving'),
      cancelLabel: translateNow('Keep editing'),
      onConfirm: onClose,
    });
  };
  useLeaveGuard(touched, { message: lost, onBack: requestClose });

  const send = async (next: ReviewForm, nextMode: ReviewMode, seen: CatalogSetDetailDTO) => {
    setFailure(null);
    setLook(null);
    try {
      if (nextMode === 'finalise') {
        await finalise.mutateAsync({ setId: seen.id, body: finaliseBody(next, seen) });
        notifySuccess(translateNow('{name} changed to Final.', { name: usersName(seen) ?? code }));
      } else {
        await update.mutateAsync({ setId: seen.id, body: changePointsBody(next, seen) });
        notifySuccess(translateNow('Change points saved.'));
      }
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (changed) setConflict(changed);
      else if (isSetStateChanged(error)) setConflict({});
      else if (isFunctionRetired(error))
        setFailure(new Error(t('A function you added was retired meanwhile. Take it out.')));
      else setFailure(error);
    }
  };

  /** What the person typed on top of the newest set; sent at once only when nothing needs a look. */
  const rebased = conflict && now ? rebaseReview(form, mode, opened, now) : null;
  const applyMine = () => {
    if (!rebased || !now) return;
    setSeen(now);
    setMode(rebased.mode);
    setForm(rebased.form);
    setConflict(null);
    setLook(rebased.look);
    if (rebased.look === null && missingOf(rebased.form, rebased.mode, now) === null)
      void send(rebased.form, rebased.mode, now);
  };

  const missing = missingOf(form, mode, opened);
  return {
    mode,
    form,
    functions,
    /** The list of functions could not be loaded; without it nothing can be saved. */
    functionsError: functionsQuery.data ? null : functionsQuery.error,
    reloadFunctions: () => void functionsQuery.refetch(),
    saving,
    conflict,
    /** Final without a review by now, or corrected: there is no list the points could go to. */
    cannotApply: conflict !== null && now !== undefined && rebased === null,
    look,
    failure,
    missing,
    canSave: missing === null && functions !== undefined && conflict === null && !saving,
    maxPoints,
    requestClose,
    applyMine,
    submit: () => void send(form, mode, opened),
    addPoint: () => {
      setCards(cards + 1);
      setForm({
        ...form,
        nothingChanged: false,
        points: [...form.points, newPoint(`new-${cards}`)],
      });
    },
    removePoint: (key: string) =>
      setForm({ ...form, points: form.points.filter((p) => p.key !== key) }),
    changePoint: (key: string, patch: Partial<PointDraft>) =>
      setForm({
        ...form,
        points: form.points.map((p) => (p.key === key ? { ...p, ...patch } : p)),
      }),
    setNothingChanged: (nothingChanged: boolean) => setForm({ ...form, nothingChanged }),
    setReason: (reason: string) => setForm({ ...form, reason }),
  };
}

export type Review = ReturnType<typeof useReview>;
