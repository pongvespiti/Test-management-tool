'use client';

import { updateServerFeatureSchema, type CatalogServerFeatureDTO } from '@tmt/shared';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUpdateServerFeature } from '@/services/catalog-server';
import { serverFeatureTakenText } from '../catalog-errors';
import { NamesEditForm } from '../names-edit-form';
import { useServerFeatureActions } from '../use-catalog-actions';
import { RetireFeatureQuestion } from './retire-feature-question';

const COLUMNS = 4;
type Panel = 'edit' | 'retire';

/** The server features with where they are recorded; retired ones in a closed group. */
export function ServerFeatureList({ features }: { features: readonly CatalogServerFeatureDTO[] }) {
  const t = useT();
  const actions = useServerFeatureActions();
  const update = useUpdateServerFeature();
  const [retiredOpen, setRetiredOpen] = useState(false);
  /** The one row with something open below it. */
  const [open, setOpen] = useState<{ id: number; panel: Panel } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // A panel closes with the focus in it: back to the button that opened it, or to the list when
  // the row left with its button.
  const close = (gone = false) => {
    const button =
      open &&
      !gone &&
      list.current?.querySelector<HTMLElement>(
        `[data-feature="${open.id}"] [data-panel="${open.panel}"]`,
      );
    setOpen(null);
    (button || list.current)?.focus();
  };
  if (features.length === 0)
    return <p className="text-sm text-muted-foreground">{t('The list is empty.')}</p>;
  const retired = features.filter((f) => f.retiredAt);

  const remove = (feature: CatalogServerFeatureDTO) => (
    <Button
      size="sm"
      variant="outline"
      className="text-destructive"
      aria-label={t('Delete {name}', { name: feature.name })}
      onClick={() => actions.remove(feature)}
    >
      {t('Delete')}
    </Button>
  );
  const toggle = (id: number, panel: Panel) =>
    setOpen(open?.id === id && open.panel === panel ? null : { id, panel });

  return (
    <div
      ref={list}
      tabIndex={-1}
      className="max-h-[46vh] overflow-y-auto rounded-lg border outline-none"
      role="group"
      aria-label={t('Server features')}
    >
      <Table>
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <TableHead className={TH}>{t('English name')}</TableHead>
            <TableHead className={TH}>{t('Thai name')}</TableHead>
            <TableHead className={TH}>{t('Recorded in')}</TableHead>
            <TableHead className={TH}>
              <span className="sr-only">{t('Actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {features
            .filter((f) => !f.retiredAt)
            .map((feature) => {
              const { id, name } = feature;
              const panel = open?.id === id ? open.panel : null;
              return (
                <Fragment key={id}>
                  <FeatureRow feature={feature}>
                    <Button
                      size="sm"
                      variant="outline"
                      data-panel="edit"
                      aria-label={t('Edit names of {name}', { name })}
                      aria-expanded={panel === 'edit'}
                      onClick={() => toggle(id, 'edit')}
                    >
                      {t('Edit names')}
                    </Button>
                    {feature.deletable ? (
                      remove(feature)
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        data-panel="retire"
                        aria-label={t('Retire {name}', { name })}
                        aria-expanded={panel === 'retire'}
                        onClick={() => toggle(id, 'retire')}
                      >
                        {t('Retire')}
                      </Button>
                    )}
                  </FeatureRow>
                  {panel && (
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableCell colSpan={COLUMNS} className="whitespace-normal">
                        {panel === 'edit' ? (
                          <NamesEditForm
                            record={feature}
                            schema={updateServerFeatureSchema}
                            save={(featureId, body) => update.mutateAsync({ id: featureId, body })}
                            takenText={serverFeatureTakenText}
                            failureTitle={t('Could not save the server feature')}
                            onClose={() => close()}
                          />
                        ) : (
                          <RetireFeatureQuestion
                            feature={feature}
                            actions={actions}
                            onClose={close}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          {retired.length > 0 && (
            <GroupHeaderRow
              name={t('Retired')}
              count={retired.length}
              open={retiredOpen}
              onToggle={() => setRetiredOpen((v) => !v)}
              columns={COLUMNS}
            />
          )}
          {retiredOpen &&
            retired.map((feature) => (
              <FeatureRow key={feature.id} feature={feature}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={t('Restore {name}', { name: feature.name })}
                  onClick={() => void actions.restore(feature)}
                >
                  {t('Restore')}
                </Button>
                {feature.deletable && remove(feature)}
              </FeatureRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** A feature that only retired models have a value for is no feature nobody uses. */
const recordedText = (
  { modelCount, deletable }: Pick<CatalogServerFeatureDTO, 'modelCount' | 'deletable'>,
  t: TFunction,
): string => {
  if (modelCount > 0) return pluralize(modelCount, 'model');
  return deletable ? t('No model') : t('Recorded in retired models only');
};

function FeatureRow({
  feature,
  children,
}: {
  feature: CatalogServerFeatureDTO;
  children: ReactNode;
}) {
  const t = useT();
  const { id, name, nameTh, modelCount } = feature;
  return (
    <TableRow data-feature={id}>
      <TableCell className="py-2 text-sm font-semibold whitespace-normal" lang="en">
        {name}
      </TableCell>
      <TableCell
        className={cn('py-2 text-sm whitespace-normal', !nameTh && 'text-muted-foreground')}
      >
        {nameTh ? <span lang="th">{nameTh}</span> : t('No Thai name')}
      </TableCell>
      <TableCell
        className={cn(
          'py-2 text-sm whitespace-normal',
          modelCount === 0 && 'text-muted-foreground',
        )}
      >
        {recordedText(feature, t)}
      </TableCell>
      <TableCell className="py-2">
        <div className="flex items-center justify-end gap-1.5">{children}</div>
      </TableCell>
    </TableRow>
  );
}
