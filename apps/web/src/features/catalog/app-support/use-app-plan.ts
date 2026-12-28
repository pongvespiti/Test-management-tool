import {
  appSupportChange,
  appSupportNeedsReason,
  type AppVersionDTO,
  type CatalogModelDTO,
  type CatalogStaleAppSupportDTO,
  type UserRef,
} from '@tmt/shared';
import { useState } from 'react';
import { useCloseGuard, type CloseRef } from '@/hooks/use-close-guard';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { notifySuccess, notifyWarning } from '@/lib/notify';
import { useAppVersions } from '@/services/app-versions';
import { useLoadCatalogModels, useSetAppSupport } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { changedDetails } from '../catalog-errors';
import { planChoices, supportState, type PlanChoice } from './app-plan-choice';
import { appSupportRefusalText, isModelGone } from './app-support-texts';

export type PlanModel = Pick<CatalogModelDTO, 'id' | 'code' | 'appSupport'>;

export interface PlanConflict {
  changedBy: UserRef | null;
  changedAt: string;
  /** Every model that somebody else changed, with who and when. */
  stale: readonly CatalogStaleAppSupportDTO[];
  /** The models as they are now; null while they load. */
  newest: readonly PlanModel[] | null;
}

const codesOf = (models: readonly Pick<PlanModel, 'code'>[]) =>
  models.map((m) => m.code).join(', ');

const leftOutText = (gone: readonly Pick<PlanModel, 'code'>[], t: TFunction) =>
  t('Left out, because retired or deleted meanwhile: {codes}.', { codes: codesOf(gone) });

/**
 * The state of the change plan panel, for one model or several with one target. It keeps the models
 * and the versions it showed: a refresh behind it never replaces them, so a save of somebody else
 * is answered with a 409 and not overwritten.
 */
export function useAppPlan({
  opened,
  gone = [],
  several = false,
  onClose,
  closeRef,
}: {
  /** As they are when the panel opens; read once. */
  opened: readonly PlanModel[];
  /** Chosen, but not in use any more when the panel opened: named at once. */
  gone?: readonly Pick<PlanModel, 'code'>[];
  /**
   * The panel shows the effect on each of its models: nothing is sent that it has not shown, and a
   * model that is gone meanwhile is left out of the list.
   */
  several?: boolean;
  onClose: () => void;
  /** For a panel whose frame is drawn by the component around it (`useFormClose`). */
  closeRef?: CloseRef;
}) {
  const t = useT();
  const options = useOptions().data;
  const versionList = useAppVersions();
  const save = useSetAppSupport();
  const loadModels = useLoadCatalogModels();
  const [models, setModels] = useState(opened);
  const [versions, setVersions] = useState<readonly AppVersionDTO[]>();
  const [choice, setChoice] = useState('');
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState<PlanConflict | null>(null);
  const [refusal, setRefusal] = useState<string | null>(() =>
    gone.length > 0 ? leftOutText(gone, t) : null,
  );
  const [failure, setFailure] = useState<unknown>(null);
  // Taken once, when the list first arrives; after that only a refused save replaces it.
  if (!versions && versionList.data && !versionList.isFetching) setVersions(versionList.data);

  const statuses = options?.values.catalogAppStatuses;
  const statesOf = (list: readonly PlanModel[]) => list.map((m) => supportState(m.appSupport));
  const choicesFor = (list: readonly PlanModel[]): PlanChoice[] => {
    return versions && statuses ? planChoices(statesOf(list), versions, statuses) : [];
  };
  const changingIn = (list: readonly PlanModel[], picked: PlanChoice) =>
    list.filter(
      (m) => appSupportChange(supportState(m.appSupport), picked.state).kind !== 'unchanged',
    );
  const lacksReason = (list: readonly PlanModel[], picked: PlanChoice) =>
    appSupportNeedsReason(statesOf(list), picked.state) && !reason.trim();

  const choices = choicesFor(models);
  // A choice that is not offered any more is not chosen.
  const picked = choices.find((c) => c.value === choice);
  const changing = picked ? changingIn(models, picked).length : 0;
  const requestClose = useCloseGuard({
    changed: changing > 0 || reason.trim() !== '',
    saving: save.isPending,
    onClose,
    closeRef,
  });

  const reloadVersions = async () => {
    const { data } = await versionList.refetch();
    if (data) setVersions(data);
  };

  /** What is there now, for the notice of a 409; can be asked for again when it fails. */
  const loadNewest = async (list: readonly PlanModel[], who: Omit<PlanConflict, 'newest'>) => {
    setFailure(null);
    try {
      const [all] = await Promise.all([loadModels(), reloadVersions()]);
      setConflict({ ...who, newest: list.map((m) => all.find((x) => x.id === m.id) ?? m) });
    } catch (loadError) {
      setFailure(loadError);
    }
  };

  /** Leaves out the models that were deleted or retired meanwhile; they refuse every save. */
  const leaveOutGone = async (list: readonly PlanModel[], error: unknown) => {
    try {
      const all = await loadModels();
      const inUse = new Set(all.filter((m) => m.retiredAt === null).map((m) => m.id));
      const gone = list.filter((m) => !inUse.has(m.id));
      if (gone.length === 0) return setFailure(error);
      setModels(list.filter((m) => inUse.has(m.id)));
      setRefusal(`${leftOutText(gone, t)} ${t('Check the list, then save again.')}`);
    } catch (loadError) {
      setFailure(loadError);
    }
  };

  const send = async (list: readonly PlanModel[], target: PlanChoice) => {
    setRefusal(null);
    setFailure(null);
    try {
      await save.mutateAsync({
        models: list.map((m) => ({ modelId: m.id, updatedAt: m.appSupport?.updatedAt ?? null })),
        status: target.state?.status ?? 'not_set',
        versionId: target.state?.versionId ?? null,
        reason: reason.trim() || undefined,
      });
      // Those that were there already were sent, but are not saved.
      const saved = changingIn(list, target);
      notifySuccess(
        saved.length === 1
          ? t('{code} saved.', { code: saved[0]!.code })
          : t('Plan of {models} saved.', { models: pluralize(saved.length, 'model') }),
      );
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (!changed) {
        if (several && isModelGone(error)) return void (await leaveOutGone(list, error));
        const why = appSupportRefusalText(error, t);
        if (!why) return setFailure(error);
        setRefusal(why);
        return void (await reloadVersions());
      }
      const stale = changed.appSupports?.[0];
      const who = {
        changedBy: stale?.changedBy ?? changed.changedBy ?? null,
        changedAt: stale?.changedAt ?? changed.changedAt!,
        stale: changed.appSupports ?? [],
      };
      setConflict({ ...who, newest: null });
      await loadNewest(list, who);
    }
  };

  /** "Apply mine again": the typed values on top of what is there now, if they still fit. */
  const applyMine = () => {
    const next = conflict?.newest;
    if (!next) return;
    setModels(next);
    setConflict(null);
    const target = choicesFor(next).find((c) => c.value === choice);
    if (!target) return setRefusal(t('Your choice is not offered any more. Choose again.'));
    if (changingIn(next, target).length === 0) {
      // Somebody else saved the same: close, but say that the typed reason went nowhere.
      notifyWarning(
        t('{codes}: already as you chose. Nothing of yours was saved.', {
          codes: several ? pluralize(next.length, 'model') : codesOf(next),
        }),
      );
      return onClose();
    }
    // The form now shows the new value and asks for the reason.
    if (lacksReason(next, target)) return setRefusal(t('This change needs a reason.'));
    // The effect on several models is another one now, and nobody has seen it yet.
    if (several)
      return setRefusal(t('The list shows what is there now. Check it, then save again.'));
    void send(next, target);
  };

  return {
    models,
    versions,
    ready: versions !== undefined && statuses !== undefined,
    loadError: versionList.error,
    reload: () => void versionList.refetch(),
    /** Offers what App versions has now; the models, the choice and the reason stay. */
    reloadVersions: () => void reloadVersions(),
    choices,
    choice: picked?.value ?? '',
    setChoice,
    picked,
    reason,
    setReason: (text: string) => {
      setReason(text);
      // The wish for a reason is met; other refusals stay until the next save.
      setRefusal((why) => (why === t('This change needs a reason.') ? null : why));
    },
    maxReason: options?.limits.catalog.maxReason,
    needsReason: picked ? appSupportNeedsReason(statesOf(models), picked.state) : false,
    /** How many models the choice changes. */
    changing,
    canSave: !!picked && changing > 0 && !lacksReason(models, picked) && !conflict,
    submit: () => picked && void send(models, picked),
    busy: save.isPending,
    conflict,
    applyMine,
    /** Set only while the notice of a 409 could not read what is there now. */
    reloadNewest:
      conflict && !conflict.newest && failure ? () => void loadNewest(models, conflict) : undefined,
    refusal,
    failure,
    requestClose,
  };
}
