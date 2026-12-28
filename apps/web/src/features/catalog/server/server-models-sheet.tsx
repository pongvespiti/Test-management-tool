'use client';

import { useId, useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useFormClose, type CloseRef } from '@/hooks/use-close-guard';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogModels } from '@/services/catalog';
import { useServerSupport } from '@/services/catalog-server';
import { FunctionName } from '../function-name';
import { ChoiceControls } from './choice-controls';
import { MissingVersion } from './missing-version';
import { ReasonField } from './reason-field';
import { ServerPlanEffects } from './server-plan-effects';
import { ServerPlanNotices } from './server-plan-notices';
import {
  useServerPlan,
  type ServerPlan,
  type ServerPlanData,
  type ServerPlanModel,
} from './use-server-plan';

/**
 * The side panel "Set server feature" of the ticked models: one feature, one value for every class
 * and all markets, and what it does to each model before anything is saved. Everything is read when
 * it opens, and it shows and sends those values. Mounted only while it is open.
 */
export function ServerModelsSheet({
  chosen,
  onClose,
}: {
  chosen: readonly ServerPlanModel[];
  onClose: () => void;
}) {
  const models = useCatalogModels({ fresh: true });
  const support = useServerSupport({ fresh: true });
  const versions = useAppVersions();
  const { closeRef, requestClose } = useFormClose(onClose);
  // The page behind drops models that are gone from its ticks; here they are named.
  const [ticked] = useState(chosen);
  const [opened, setOpened] = useState<ServerPlanData>();
  const queries = [models, support, versions];
  // Read once: what comes later is somebody else's save, which the server answers with a 409. A list
  // of before is not taken when the reading fails.
  if (
    !opened &&
    models.data &&
    support.data &&
    versions.data &&
    !queries.some((q) => q.isFetching || q.isError)
  )
    setOpened({ models: models.data, support: support.data, versions: versions.data });
  const reload = async (): Promise<ServerPlanData> => {
    const again = { throwOnError: true };
    const [m, s, v] = await Promise.all([
      models.refetch(again),
      support.refetch(again),
      versions.refetch(again),
    ]);
    return { models: m.data!, support: s.data!, versions: v.data! };
  };
  const waiting = queries.find((q) => q.isError) ?? queries.find((q) => q.isFetching) ?? models;
  return (
    <Sheet open onOpenChange={(open) => !open && requestClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[50rem]">
        {opened ? (
          <Plan
            ticked={ticked}
            opened={opened}
            reload={reload}
            closeRef={closeRef}
            onClose={onClose}
          />
        ) : (
          <>
            <PanelHead count={ticked.length} />
            <div className="px-6 py-4">
              <QueryState query={{ ...waiting, isPending: waiting.isFetching }}>{null}</QueryState>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PanelHead({ count }: { count: number }) {
  const t = useT();
  return (
    <div className="px-6 pt-5 pr-12">
      <SheetTitle className="text-lg">
        {t('Set a server feature of {models}', { models: pluralize(count, 'model') })}
      </SheetTitle>
      <SheetDescription>
        {t('One value for all markets of every class. Values for one market stay as they are.')}
      </SheetDescription>
    </div>
  );
}

function Plan(options: {
  ticked: readonly ServerPlanModel[];
  opened: ServerPlanData;
  reload: () => Promise<ServerPlanData>;
  closeRef: CloseRef;
  onClose: () => void;
}) {
  const t = useT();
  const plan = useServerPlan(options);
  return (
    <>
      <PanelHead count={plan.models.length} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
        <ServerPlanNotices plan={plan} />
        {plan.models.length > 0 && (
          <>
            <Fields plan={plan} />
            {plan.feature && <ServerPlanEffects plan={plan} />}
          </>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t px-6 py-4">
        <Button variant="outline" disabled={plan.saving} onClick={plan.requestClose}>
          {t('Cancel')}
        </Button>
        <Button loading={plan.busy} disabled={!plan.canSave} onClick={plan.submit}>
          {plan.changing > 0
            ? t('Save {changes}', { changes: pluralize(plan.changing, 'change') })
            : t('Save')}
        </Button>
      </div>
    </>
  );
}

function Fields({ plan }: { plan: ServerPlan }) {
  const t = useT();
  const featureId = useId();
  const valueId = useId();
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor={featureId}>{t('Server feature')}</Label>
        <Select
          value={plan.feature ? String(plan.feature.id) : ''}
          onValueChange={(id) => plan.setFeature(Number(id))}
          disabled={plan.features.length === 0}
        >
          <SelectTrigger id={featureId} className="w-full" aria-required>
            <SelectValue placeholder={t('Choose a feature')} />
          </SelectTrigger>
          <SelectContent>
            {plan.features.map((f) => (
              <SelectItem key={f.id} value={String(f.id)}>
                <span>
                  <FunctionName fn={f} />
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {plan.features.length === 0 && (
          <p className="text-[13px] text-muted-foreground">{t('No server features in use')}</p>
        )}
      </div>
      <div role="group" aria-labelledby={valueId} className="flex flex-col gap-2">
        <p id={valueId} className="text-sm font-medium">
          {t('New value')}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ChoiceControls
            name={t('all classes')}
            choice={plan.choice}
            versions={plan.versions}
            onChange={plan.setChoice}
          />
        </div>
        <MissingVersion onListClosed={() => void plan.reloadVersions()} />
      </div>
      <ReasonField value={plan.reason} onChange={plan.setReason} />
    </>
  );
}
