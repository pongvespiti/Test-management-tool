'use client';

import { CATALOG_ID_PLACES, type CatalogClassRefDTO } from '@tmt/shared';
import Link from 'next/link';
import { Fragment } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { classesInUse } from '../class-status-model';
import { SetLabelPill } from '../set-label-pill';
import { PLACE_NAMES } from '../set-text';
import type { ComparedColumn } from './compare-functions-model';

const LINK = 'inline-flex min-h-6 items-center text-primary hover:underline';

/** Heading of a column: a unit with its four IDs, or a model with its classes. */
export function CompareFunctionsHeading({ column: { model, cls } }: { column: ComparedColumn }) {
  const markets = model.markets.join(', ');
  return (
    <div className="flex flex-col gap-0.5 font-normal whitespace-normal">
      <span className="flex min-h-6 flex-wrap items-center gap-x-2.5">
        <Link
          href={cls ? routes.catalogModel(model.id, 'classes') : routes.catalogModel(model.id)}
          className={LINK}
        >
          <MonoId>{cls?.code ?? model.code}</MonoId>
        </Link>
        {cls?.currentSet && <SetLabelPill label={cls.currentSet.label} />}
      </span>
      <span className="text-[13px] text-muted-foreground">
        {cls ? [model.code, markets].filter(Boolean).join(', ') : markets}
      </span>
      {cls ? <UnitIds cls={cls} /> : <ModelClasses model={model} />}
    </div>
  );
}

function UnitIds({ cls }: { cls: CatalogClassRefDTO }) {
  const t = useT();
  return (
    <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
      {CATALOG_ID_PLACES.map((place) => (
        <Fragment key={place}>
          <dt className="text-muted-foreground">{t(PLACE_NAMES[place])}</dt>
          <dd className="[overflow-wrap:anywhere]">
            {cls.currentSet?.[place] ? (
              <MonoId className="font-semibold whitespace-normal">{cls.currentSet[place]}</MonoId>
            ) : (
              <span className="text-muted-foreground">{t('Not recorded|catalog')}</span>
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** The IDs differ from class to class, so a model shows its classes and leads to them. */
function ModelClasses({ model }: Pick<ComparedColumn, 'model'>) {
  const t = useT();
  const sizes = classesInUse(model.classes).map((c) => c.size);
  return (
    <span className="mt-1.5 flex flex-col text-[13px]">
      <span>
        {sizes.length > 0 ? t('Classes {sizes}', { sizes: sizes.join(', ') }) : t('No classes yet')}
      </span>
      <Link
        href={routes.catalogModel(model.id, 'classes')}
        aria-label={t('SW/EEPROM of each class of {code}', { code: model.code })}
        className={LINK}
      >
        {t('SW/EEPROM of each class')}
      </Link>
    </span>
  );
}
