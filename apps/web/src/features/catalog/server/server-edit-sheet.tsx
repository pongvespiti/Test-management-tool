'use client';

import {
  serverClasses,
  serverContext,
  type AppVersionDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerSupportDTO,
} from '@tmt/shared';
import { ListChecks } from 'lucide-react';
import { useMemo, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useT } from '@/lib/i18n';
import { FunctionName } from '../function-name';
import { EditLines } from './edit-lines';
import { EditNotices } from './edit-notices';
import { EffectPanel } from './effect-panel';
import { MissingVersion } from './missing-version';
import { ReasonField } from './reason-field';
import { SetAllLine } from './set-all-line';
import { UnsavedDot } from './unsaved-dot';
import { useServerEdit, type ServerEditModel } from './use-server-edit';

/**
 * The side panel that edits one feature of one model (picture 6b). Mounted only while it is open;
 * it stays when the feature, a class or a version goes away meanwhile, and says so.
 */
export function ServerEditSheet({
  model,
  retired,
  feature,
  support,
  versions,
  pageLink,
  onClose,
}: {
  model: ServerEditModel;
  /** The model was retired while the panel was open. */
  retired: boolean;
  /** As it was when the panel was opened. */
  feature: CatalogServerFeatureRefDTO;
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  /** The way to the model, when the panel is not on its page. */
  pageLink?: ReactNode;
  onClose: () => void;
}) {
  const t = useT();
  const title = useRef<HTMLHeadingElement>(null);
  const setAllButton = useRef<HTMLButtonElement>(null);
  const [allOpen, all] = useDisclosure();
  const context = useMemo(() => serverContext(versions), [versions]);
  const values = useMemo(
    () =>
      (support.models.find((m) => m.modelId === model.id)?.values ?? []).filter(
        (v) => v.featureId === feature.id,
      ),
    [support, model.id, feature.id],
  );
  const edit = useServerEdit({ model, feature, values, versions, onClose });
  const blocked = retired
    ? t('This model was retired meanwhile. Nothing can be saved until it is restored.')
    : support.features.some((f) => f.id === feature.id)
      ? null
      : t('This feature was retired or deleted meanwhile. Nothing can be saved.');
  const count = serverClasses(model).length;
  const changes = edit.ready.length;
  return (
    <Sheet open onOpenChange={(open) => !open && edit.requestClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[50rem]">
        <div className="px-6 pt-5 pr-12">
          <SheetTitle ref={title} tabIndex={-1} className="text-lg outline-none">
            <FunctionName fn={feature} />, <span className="font-mono">{model.code}</span>
          </SheetTitle>
          <SheetDescription>
            {t(
              'Off means somebody switched it off. Not recorded means nobody has entered a value.',
            )}
          </SheetDescription>
          {pageLink && <div className="pt-1">{pageLink}</div>}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
          <EditNotices edit={edit} blocked={blocked} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">
              {model.markets.length > 0
                ? t('Start version, all markets ({markets})', { markets: model.markets.join(', ') })
                : t('Start version')}
            </h3>
            {count > 1 && !blocked && (
              <Button
                ref={setAllButton}
                size="sm"
                variant="outline"
                aria-expanded={allOpen}
                onClick={allOpen ? all.close : all.open}
              >
                <ListChecks /> {t('Set all {n} classes', { n: count })}
              </Button>
            )}
          </div>
          {allOpen && !blocked && (
            <SetAllLine
              count={count}
              versions={versions}
              onApply={(choice) => {
                edit.chooseAll(choice);
                all.close();
                setAllButton.current?.focus();
              }}
            />
          )}
          <EditLines
            model={model}
            values={values}
            versions={versions}
            edit={edit}
            disabled={blocked !== null}
          />
          <MissingVersion />
          {changes > 0 && !blocked && <EffectPanel effect={edit.effect} context={context} />}
          <ReasonField value={edit.draft.reason} onChange={edit.setReason} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t px-6 py-4">
          <div className="mr-auto flex flex-col gap-1" role="status">
            {changes > 0 && (
              <UnsavedDot>
                {changes === 1
                  ? t('1 unsaved change|server')
                  : t('{n} unsaved changes|server', { n: changes })}
              </UnsavedDot>
            )}
            {edit.unfinished.length > 0 && (
              <span className="text-[13px] text-muted-foreground">
                {t('Choose On or Off, and a start version for On, before you save.')}
              </span>
            )}
          </div>
          <Button
            variant="outline"
            disabled={!edit.changed || edit.saving}
            onClick={() => {
              edit.discard();
              title.current?.focus();
            }}
          >
            {t('Discard')}
          </Button>
          <Button
            loading={edit.saving}
            disabled={!edit.canSave || blocked !== null}
            onClick={() => void edit.submit()}
          >
            {t('Save')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
