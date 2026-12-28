import {
  CATALOG_ALL_MARKETS,
  serverClasses,
  serverContext,
  serverEffect,
  type AppVersionDTO,
  type CatalogModelDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerSupportDTO,
  type CatalogStaleServerValueDTO,
  type ServerContext,
  type ServerEffect,
} from '@tmt/shared';
import { useMemo, useState } from 'react';
import { useCloseGuard, type CloseRef } from '@/hooks/use-close-guard';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useSaveServerValues } from '@/services/catalog-server';
import { useOptions } from '@/services/options';
import { staleServerValues } from '../catalog-errors';
import {
  storedValue,
  toSaveInput,
  toServerChange,
  type ServerChoice,
  type ServerDraftEntry,
} from './server-draft-model';

/** What the panel works on, read together. */
export interface ServerPlanData {
  models: readonly CatalogModelDTO[];
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
}

export type ServerPlanModel = Pick<CatalogModelDTO, 'id' | 'code'>;

export interface ServerPlanRow {
  model: CatalogModelDTO;
  effect: ServerEffect;
}

interface Conflict {
  stale: readonly CatalogStaleServerValueDTO[];
  /** Null while it loads. */
  newest: ServerPlanData | null;
}

/** The ticked models as they are in `data`. */
function chosenModels(ticked: readonly ServerPlanModel[], data: ServerPlanData) {
  const inUse = data.models.filter(
    (m) => m.retiredAt === null && ticked.some(({ id }) => id === m.id),
  );
  return {
    models: inUse.filter((m) => serverClasses(m).length > 0),
    withoutClasses: inUse.filter((m) => serverClasses(m).length === 0),
    gone: ticked.filter(({ id }) => !inUse.some((m) => m.id === id)),
  };
}

const valuesOf = ({ support }: ServerPlanData, modelId: number, featureId: number) =>
  (support.models.find((m) => m.modelId === modelId)?.values ?? []).filter(
    (v) => v.featureId === featureId,
  );

/** The value for all markets of every class in use, each with what is stored there now. */
const entriesOf = (
  models: readonly CatalogModelDTO[],
  data: ServerPlanData,
  featureId: number,
  choice: ServerChoice,
): ServerDraftEntry[] =>
  models.flatMap((model) => {
    const values = valuesOf(data, model.id, featureId);
    return serverClasses(model).map((cls) => ({
      classId: cls.id,
      classCode: cls.code,
      market: CATALOG_ALL_MARKETS,
      seen: storedValue(values, { cls, market: CATALOG_ALL_MARKETS })?.updatedAt ?? null,
      choice,
    }));
  });

/** A retired or deleted version cannot be chosen. */
const canStart = (choice: ServerChoice, versions: readonly AppVersionDTO[]) =>
  choice.state !== 'on' ||
  choice.from === null ||
  versions.some((v) => v.id === choice.from?.id && !v.retired);

/**
 * The state of the panel "Set server feature": one value for every class of several models. It keeps
 * what it showed; a refresh behind it never replaces that, so a save of somebody else is answered
 * with a 409 and not overwritten.
 */
export function useServerPlan({
  ticked,
  opened,
  reload,
  onClose,
  closeRef,
}: {
  ticked: readonly ServerPlanModel[];
  /** As it was when the panel opened; read once. */
  opened: ServerPlanData;
  /** Reads all of it again. */
  reload: () => Promise<ServerPlanData>;
  onClose: () => void;
  closeRef: CloseRef;
}) {
  const t = useT();
  const save = useSaveServerValues();
  const max = useOptions().data?.limits.catalog.maxServerChanges;
  const [data, setData] = useState(opened);
  const [featureId, setFeatureId] = useState<number | null>(null);
  const [choice, setChoice] = useState<ServerChoice | null>(null);
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState<Conflict | null>(null);
  /** What went away meanwhile, or that the list is another one now. */
  const [notices, setNotices] = useState<readonly string[]>([]);
  const [failure, setFailure] = useState<unknown>(null);
  const [reloading, setReloading] = useState(false);

  const context = useMemo<ServerContext>(() => serverContext(data.versions), [data.versions]);
  const chosen = useMemo(() => chosenModels(ticked, data), [ticked, data]);
  const feature: CatalogServerFeatureRefDTO | null =
    data.support.features.find((f) => f.id === featureId) ?? null;
  const target = choice && canStart(choice, data.versions) ? choice : null;
  const entries = useMemo(
    () => (feature && target ? entriesOf(chosen.models, data, feature.id, target) : []),
    [chosen, data, feature, target],
  );
  const rows = useMemo<ServerPlanRow[]>(() => {
    if (!feature) return [];
    const changes = entries.map((e) => toServerChange(e, feature.id));
    return chosen.models.map((model) => {
      const own = new Set(serverClasses(model).map((c) => c.id));
      return {
        model,
        effect: serverEffect(
          model,
          feature.id,
          valuesOf(data, model.id, feature.id),
          changes.filter((c) => own.has(c.classId)),
          data.versions,
          context,
        ),
      };
    });
  }, [chosen, data, feature, entries, context]);
  const changing = rows.reduce((sum, { effect }) => sum + effect.changes.length, 0);
  const classCount = chosen.models.reduce((sum, m) => sum + serverClasses(m).length, 0);
  const tooMany = max !== undefined && classCount > max;
  const busy = save.isPending || reloading;
  const requestClose = useCloseGuard({
    changed: choice !== null || reason.trim() !== '',
    saving: save.isPending,
    onClose,
    closeRef,
  });

  /** Reads everything again; a failure is shown. */
  const readAgain = async (): Promise<ServerPlanData | null> => {
    setFailure(null);
    setReloading(true);
    try {
      return await reload();
    } catch (error) {
      setFailure(error);
      return null;
    } finally {
      setReloading(false);
    }
  };
  const loadNewest = async (stale: Conflict['stale']) => {
    setConflict({ stale, newest: null });
    const newest = await readAgain();
    if (newest) setConflict({ stale, newest });
  };
  const submit = async () => {
    if (!feature) return;
    setNotices([]);
    setFailure(null);
    try {
      await save.mutateAsync(toSaveInput(entries, feature.id, reason));
      notifySuccess(
        t('{feature} of {models} saved.', {
          feature: feature.name,
          models: pluralize(rows.filter((r) => r.effect.changes.length > 0).length, 'model'),
        }),
      );
      onClose();
    } catch (error) {
      const stale = staleServerValues(error);
      if (stale) return void (await loadNewest(stale));
      const newest = await readAgain();
      if (!newest) return;
      const gone = goneTexts(
        { ticked, before: data, after: newest, featureId: feature.id, target },
        t,
      );
      const sameModels = chosenModels(ticked, newest).gone.length === chosen.gone.length;
      if (gone.length === 0 && sameModels) return setFailure(error);
      setData(newest);
      setNotices([...gone, t('Check the list, then save again.')]);
    }
  };

  return {
    ...chosen,
    features: data.support.features,
    versions: data.versions,
    context,
    feature,
    setFeature: setFeatureId,
    choice,
    setChoice,
    /** The choice is complete, so the list says what it changes. */
    complete: target !== null,
    reason,
    setReason,
    rows,
    /** Values that a save changes. */
    changing,
    tooMany: tooMany ? { max, count: classCount } : null,
    canSave: changing > 0 && !tooMany && !conflict && !busy,
    submit: () => void submit(),
    saving: save.isPending,
    busy,
    conflict,
    /** The typed value on what is there now; the list is another one, so Save waits for a look. */
    applyMine: () => {
      if (!conflict?.newest) return;
      setData(conflict.newest);
      setConflict(null);
      setNotices([
        ...goneTexts({ ticked, before: data, after: conflict.newest, featureId, target }, t),
        t('The list shows what is there now. Check it, then save again.'),
      ]);
    },
    reloadNewest:
      conflict && !conflict.newest && failure ? () => void loadNewest(conflict.stale) : undefined,
    /** App versions was open: only the versions to choose from are new. */
    reloadVersions: async () => {
      const newest = await readAgain();
      if (newest) setData((now) => ({ ...now, versions: newest.versions }));
    },
    notices,
    failure,
    requestClose,
  };
}

export type ServerPlan = ReturnType<typeof useServerPlan>;

/** What is not there any more, in words. Whole models are named by the panel (`gone`). */
function goneTexts(
  {
    ticked,
    before,
    after,
    featureId,
    target,
  }: {
    ticked: readonly ServerPlanModel[];
    before: ServerPlanData;
    after: ServerPlanData;
    featureId: number | null;
    target: ServerChoice | null;
  },
  t: TFunction,
): string[] {
  const [old, now] = [chosenModels(ticked, before), chosenModels(ticked, after)];
  const left = new Set(now.models.flatMap((m) => serverClasses(m).map((c) => c.id)));
  // Also of a model that has no class left: without a word here the same save would fail again.
  const classes = old.models
    .filter((m) => !now.gone.some(({ id }) => id === m.id))
    .flatMap((m) => serverClasses(m).filter((c) => !left.has(c.id)));
  const codes = classes.map((c) => c.code).join(', ');
  return [
    ...(codes ? [t('Left out, because retired or deleted meanwhile: {codes}.', { codes })] : []),
    ...(featureId === null || after.support.features.some((f) => f.id === featureId)
      ? []
      : [t('This feature was retired or deleted meanwhile. Choose another one.')]),
    ...(target?.state === 'on' && !canStart(target, after.versions)
      ? [
          t('Version {version} was retired or deleted meanwhile. Choose another one.', {
            version: target.from?.name,
          }),
        ]
      : []),
  ];
}
