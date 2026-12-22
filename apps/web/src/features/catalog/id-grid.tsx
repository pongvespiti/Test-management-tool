'use client';

import type { CatalogIdPlace, CatalogIds } from '@tmt/shared';
import type { ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { IDS_ERROR_FIELD, type SetFormValues } from './set-form-model';
import { PLACE_NAMES, placesText } from './set-text';

/** Indoor and outdoor as columns, SW and EEPROM as rows (picture 3c). */
const ROWS: readonly { name: string; places: readonly CatalogIdPlace[] }[] = [
  { name: 'SW', places: ['swIndoor', 'swOutdoor'] },
  { name: 'EEPROM', places: ['eepromIndoor', 'eepromOutdoor'] },
];

function Grid({
  label,
  renderCell,
}: {
  label: string;
  renderCell: (place: CatalogIdPlace) => ReactNode;
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-start gap-x-4 gap-y-2.5 text-sm"
    >
      <span />
      {/* Each field and value has its full name; the heads are for the eye. */}
      <span aria-hidden className="text-[13px] text-muted-foreground">
        {t('Indoor')}
      </span>
      <span aria-hidden className="text-[13px] text-muted-foreground">
        {t('Outdoor')}
      </span>
      {ROWS.map(({ name, places }) => (
        <div key={name} className="contents">
          <span aria-hidden className="flex min-h-6 items-center self-center text-muted-foreground">
            {name}
          </span>
          {places.map((place) => (
            <div key={place} className="min-w-0">
              {renderCell(place)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The four IDs of a recorded set, to read. */
export function RecordedIds({ label, ids }: { label: string; ids: CatalogIds }) {
  const t = useT();
  return (
    <Grid
      label={label}
      renderCell={(place) => (
        <span className="flex min-h-6 items-center">
          <span className="sr-only">{t(PLACE_NAMES[place])}: </span>
          {ids[place] ? (
            <MonoId className="font-semibold whitespace-normal [overflow-wrap:anywhere]">
              {ids[place]}
            </MonoId>
          ) : (
            <span className="text-[13px] text-muted-foreground">{t('Not recorded|catalog')}</span>
          )}
        </span>
      )}
    />
  );
}

/** Four fields for the IDs. `changed` = the ones that differ from the record; named in words too. */
export function IdFields({
  label,
  changed = [],
}: {
  label: string;
  changed?: readonly CatalogIdPlace[];
}) {
  const t = useT();
  const maxLength = useOptions().data?.limits.catalog.maxUnitId;
  return (
    <div className="flex flex-col gap-2">
      <Grid
        label={label}
        renderCell={(place) => (
          <FormField<SetFormValues, CatalogIdPlace>
            name={place}
            rules={{ deps: IDS_ERROR_FIELD }}
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormControl>
                  <Input
                    {...field}
                    aria-label={t(PLACE_NAMES[place])}
                    autoComplete="off"
                    maxLength={maxLength}
                    className={`font-mono uppercase ${changed.includes(place) ? 'border-warning ring-1 ring-warning' : ''}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      />
      <p role="status" className="text-[13px] text-warning empty:hidden">
        {changed.length > 0 &&
          t(
            changed.length === 1
              ? '{places} is different from the record.'
              : '{places} are different from the record.',
            { places: placesText(changed, t) },
          )}
      </p>
    </div>
  );
}
