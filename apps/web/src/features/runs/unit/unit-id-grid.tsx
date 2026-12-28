'use client';

import type { CatalogIdPlace, CatalogUsedSetDTO } from '@tmt/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { MonoId } from '@/components/common/mono-id';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { DifferentMark } from '@/features/catalog/id-grid';
import { IDS_ERROR_FIELD } from '@/features/catalog/set-form-model';
import { SetLabelPill } from '@/features/catalog/set-label-pill';
import { PLACE_NAMES } from '@/features/catalog/set-text';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useOptions } from '@/services/options';
import type { UnitFormValues } from './unit-model';

/** The order of picture 10: the indoor unit, then the outdoor one. */
const PLACES: readonly CatalogIdPlace[] = [
  'swIndoor',
  'eepromIndoor',
  'swOutdoor',
  'eepromOutdoor',
];

/** The recorded IDs and, under them, those read from the unit (picture 10). */
export function UnitIdGrid({
  recorded,
  different,
}: {
  /** Null = the class has no set. */
  recorded: CatalogUsedSetDTO | null;
  different: readonly CatalogIdPlace[];
}) {
  const t = useT();
  const id = useId();
  const { control } = useFormContext<UnitFormValues>();
  const maxLength = useOptions().data?.limits.catalog.maxUnitId;
  return (
    <div
      role="group"
      aria-label={t('Read from this unit')}
      className="grid grid-cols-1 gap-x-5 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-[auto_repeat(4,minmax(0,1fr))]"
    >
      <div className="flex flex-col gap-2 max-xl:hidden">
        <span className="h-5" />
        <span className="flex h-6 items-center gap-2 font-medium">
          {t('Recorded|catalog')}
          {recorded && <SetLabelPill label={recorded.label} />}
        </span>
        <span className="flex h-9 items-center font-medium">{t('Read from this unit')}</span>
      </div>
      {PLACES.map((place) => {
        const isDifferent = different.includes(place);
        return (
          <FormField
            key={place}
            control={control}
            name={place}
            rules={{ deps: IDS_ERROR_FIELD }}
            render={({ field, fieldState }) => (
              <FormItem className="min-w-0 gap-2">
                <span aria-hidden className="h-5 text-muted-foreground">
                  {t(PLACE_NAMES[place])}
                </span>
                <span id={`${id}-${place}`} className="flex min-h-6 items-center xl:pl-3">
                  <span className="mr-1.5 text-[13px] text-muted-foreground xl:sr-only">
                    {t('Recorded|catalog')}:
                  </span>
                  {recorded?.[place] ? (
                    <MonoId className="whitespace-normal [overflow-wrap:anywhere]">
                      {recorded[place]}
                    </MonoId>
                  ) : (
                    <span className="text-[13px] text-muted-foreground">
                      {t('Not recorded|catalog')}
                    </span>
                  )}
                  {isDifferent && <span className="sr-only">. {t('Different|ID')}</span>}
                </span>
                <span className="relative block">
                  <FormControl>
                    <Input
                      {...field}
                      aria-label={t(PLACE_NAMES[place])}
                      {...(!fieldState.error && { 'aria-describedby': `${id}-${place}` })}
                      autoComplete="off"
                      maxLength={maxLength}
                      placeholder={t('Not read|ID')}
                      className={cn(
                        'font-mono uppercase placeholder:font-sans placeholder:normal-case',
                        isDifferent && 'border-warning pr-24 ring-1 ring-warning',
                      )}
                    />
                  </FormControl>
                  {isDifferent && (
                    <span aria-hidden className="pointer-events-none">
                      <DifferentMark className="absolute top-1/2 right-3 -translate-y-1/2 bg-card pl-1" />
                    </span>
                  )}
                </span>
                <FormMessage />
              </FormItem>
            )}
          />
        );
      })}
    </div>
  );
}
