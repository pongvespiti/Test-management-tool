import {
  appSupportChange,
  appSupportNeedsReason,
  type AppVersionDTO,
  type CatalogModelDTO,
  type UserRef,
} from '@tmt/shared';
import { useState } from 'react';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { notifySuccess, notifyWarning } from '@/lib/notify';
import { useAppVersions } from '@/services/app-versions';
import { useLoadCatalogModels, useSetAppSupport } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { changedDetails } from '../catalog-errors';
import { planChoices, supportState, type PlanChoice } from './app-plan-choice';
import { appSupportRefusalText } from './app-support-texts';

export type PlanModel = Pick<CatalogModelDTO, 'id' | 'code' | 'appSupport'>;

export interface PlanConflict {
  changedBy: UserRef | null;
  changedAt: string;
  /** The models as they are now; null while they load. */
  newest: readonly PlanModel[] | null;
}

/**
 * The state of the change plan panel, for one model or several with one target. It keeps the models
 * and the versions it showed: a refresh behind it never replaces them, so a save of somebody else
 * is answered with a 409 and not overwritten.
 */
export function useAppPlan({
  opened,
  onClose,
}: {
  /** As they are when the panel opens; read once. */
  opened: readonly PlanModel[];
  onClose: () => void;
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
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  // Taken once, when the list first arrives; after that only a refused save replaces it.
  if (!versions && versionList.data && !versionList.isFetching) setVersions(versionList.data);

  const statuses = options?.values.catalogAppStatuses;
  const statesOf = (list: readonly PlanModel[]) => list.map((m) => supportState(m.appSupport));
  const choicesFor = (list: readonly PlanModel[]): PlanChoice[] => {
    if (!versions || !statuses) return [];
    const current = list.length === 1 ? supportState(list[0]!.appSupport) : null;
    return planChoices(
      current,
      versions,
      statuses,
      list.some((m) => m.appSupport),
    );
  };
  const changingIn = (list: readonly PlanModel[], picked: PlanChoice) =>
    statesOf(list).filter((s) => appSupportChange(s, picked.state).kind !== 'unchanged').length;
  const lacksReason = (list: readonly PlanModel[], picked: PlanChoice) =>
    appSupportNeedsReason(statesOf(list), picked.state) && !reason.trim();

  const choices = choicesFor(models);
  // A choice that is not offered any more is not chosen.
  const picked = choices.find((c) => c.value === choice);
  const changing = picked ? changingIn(models, picked) : 0;
  const requestClose = useCloseGuard({
    changed: changing > 0 || reason.trim() !== '',
    saving: save.isPending,
    onClose,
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
      notifySuccess(
        list.length === 1
          ? t('{code} saved.', { code: list[0]!.code })
          : t('Plan saved.|app support'),
      );
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (!changed) {
        const why = appSupportRefusalText(error, t);
        if (!why) return setFailure(error);
        setRefusal(why);
        return void (await reloadVersions());
      }
      const stale = changed.appSupports?.[0];
      const who = {
        changedBy: stale?.changedBy ?? changed.changedBy ?? null,
        changedAt: stale?.changedAt ?? changed.changedAt!,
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
    if (changingIn(next, target) === 0) {
      // Somebody else saved the same: close, but say that the typed reason went nowhere.
      const codes = next.map((m) => m.code).join(', ');
      notifyWarning(t('{codes}: already as you chose. Nothing of yours was saved.', { codes }));
      return onClose();
    }
    // The form now shows the new value and asks for the reason.
    if (lacksReason(next, target)) return setRefusal(t('This change needs a reason.'));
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
