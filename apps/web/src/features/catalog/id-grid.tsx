'use client';

import type { CatalogIdPlace, CatalogIds } from '@tmt/shared';
import { ArrowRight, CircleDashed, EqualNot } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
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
  narrow = false,
  renderCell,
}: {
  label: string;
  /** Each column as wide as its IDs, so that an old and a new ID stay in one line. */
  narrow?: boolean;
  renderCell: (place: CatalogIdPlace) => ReactNode;
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'grid items-start gap-y-2.5 text-sm',
        narrow
          ? 'grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)] gap-x-3'
          : 'grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-x-4',
      )}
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

/** The four IDs of a recorded set or of a reading, to read. */
export function RecordedIds({
  label,
  ids,
  narrow,
  emptyText,
}: {
  label: string;
  ids: CatalogIds;
  narrow?: boolean;
  /** Translated; default: not recorded. */
  emptyText?: string;
}) {
  const t = useT();
  return (
    <Grid
      label={label}
      narrow={narrow}
      renderCell={(place) => (
        <span className="flex min-h-6 items-center">
          <span className="sr-only">{t(PLACE_NAMES[place])}: </span>
          {ids[place] ? (
            <MonoId className="font-semibold whitespace-normal [overflow-wrap:anywhere]">
              {ids[place]}
            </MonoId>
          ) : (
            <span className="text-[13px] text-muted-foreground">
              {emptyText ?? t('Not recorded|catalog')}
            </span>
          )}
        </span>
      )}
    />
  );
}

/** The old ID struck out, then the new one in a frame; without an old one only the new. */
export function IdChange({ before, after }: { before: string; after: string }) {
  return (
    <>
      {before !== '' && (
        <>
          <MonoId className="text-muted-foreground">
            <s>{before}</s>
          </MonoId>
          <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
        </>
      )}
      <MonoId className="rounded-md border border-primary bg-accent px-1.5 py-0.5 font-semibold">
        {after}
      </MonoId>
    </>
  );
}

/** The four IDs as they become; an ID that is replaced stands struck out before the new one. */
export function ReplacedIds({
  label,
  narrow,
  before,
  after,
}: {
  label: string;
  narrow?: boolean;
  before: CatalogIds | null;
  after: CatalogIds;
}) {
  const t = useT();
  return (
    <Grid
      label={label}
      narrow={narrow}
      renderCell={(place) => {
        const [old, next] = [before?.[place] ?? '', after[place]];
        return (
          <span className="flex min-h-6 flex-wrap items-center gap-1.5">
            <span className="sr-only">{t(PLACE_NAMES[place])}: </span>
            {next === '' ? (
              <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <CircleDashed aria-hidden className="size-3.5" />
                {t('Not recorded|catalog')}
              </span>
            ) : old === '' || old === next ? (
              <MonoId className="font-semibold">{next}</MonoId>
            ) : (
              <IdChange before={old} after={next} />
            )}
          </span>
        );
      }}
    />
  );
}

/** Not the recorded ID: said in a word, not only by the colour of the field. */
export function DifferentMark({ className }: { className?: string }) {
  const t = useT();
  return (
    <span className={cn('flex items-center gap-1 text-[13px] font-medium text-warning', className)}>
      <EqualNot aria-hidden className="size-3.5" />
      {t('Different|ID')}
    </span>
  );
}

/** Four fields for the IDs. `changed` = the ones that differ from the record; named in words too. */
export function IdFields({
  label,
  changed = [],
  recorded,
}: {
  label: string;
  changed?: readonly CatalogIdPlace[];
  /** Under each field, with "Different", in the place of the line below the fields. */
  recorded?: CatalogIds;
}) {
  const t = useT();
  const id = useId();
  const maxLength = useOptions().data?.limits.catalog.maxUnitId;
  return (
    <div className="flex flex-col gap-2">
      <Grid
        label={label}
        renderCell={(place) => (
          <FormField<SetFormValues, CatalogIdPlace>
            name={place}
            rules={{ deps: IDS_ERROR_FIELD }}
            render={({ field, fieldState }) => (
              <FormItem className="gap-1">
                <FormControl>
                  <Input
                    {...field}
                    aria-label={t(PLACE_NAMES[place])}
                    {...(recorded && !fieldState.error && { 'aria-describedby': `${id}-${place}` })}
                    autoComplete="off"
                    maxLength={maxLength}
                    className={`font-mono uppercase ${changed.includes(place) ? 'border-warning ring-1 ring-warning' : ''}`}
                  />
                </FormControl>
                {recorded && (
                  <span
                    id={`${id}-${place}`}
                    className="flex flex-wrap items-center justify-between gap-x-2 text-[13px] text-muted-foreground"
                  >
                    <span>
                      {t('Recorded|catalog')}:{' '}
                      {recorded[place] ? (
                        <MonoId>{recorded[place]}</MonoId>
                      ) : (
                        t('Not recorded|catalog')
                      )}
                    </span>
                    {changed.includes(place) && <DifferentMark />}
                  </span>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      />
      <p role="status" className="text-[13px] text-warning empty:hidden">
        {!recorded &&
          changed.length > 0 &&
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
