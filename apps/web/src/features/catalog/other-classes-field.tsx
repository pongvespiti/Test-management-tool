'use client';

import type { CatalogSetClassDTO } from '@tmt/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { MonoId } from '@/components/common/mono-id';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import type { SetFormValues } from './set-form-model';

export interface OtherClass extends CatalogSetClassDTO {
  /** False = it used the set earlier, not now; undefined = not said. */
  current?: boolean;
}

/** The classes that share the wrong record; only the ticked ones are put right with `code`. */
export function OtherClassesField({
  code,
  others,
  help,
}: {
  /** The class the dialog was opened for; always included. */
  code: string;
  others: readonly OtherClass[];
  /** Already translated, in place of the text that also speaks of the start date. */
  help?: string;
}) {
  const t = useT();
  const { control, setValue } = useFormContext<SetFormValues>();
  const ticked = useWatch({ control, name: 'otherClassIds' });
  const toggle = (id: number, on: boolean) =>
    setValue('otherClassIds', on ? [...ticked, id] : ticked.filter((x) => x !== id));
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">
        {t('Other classes have the same record')}
      </legend>
      <p className="text-[13px] text-muted-foreground">
        {help ??
          t(
            'Tick a class only when its IDs were recorded wrong too. The others keep the record. The start date changes only for {code}.',
            { code },
          )}
      </p>
      <ul className="max-h-48 overflow-y-auto rounded-md border py-1">
        <li>
          <label className="flex min-h-8 items-center gap-2.5 px-3 text-sm">
            <Checkbox checked disabled />
            <MonoId>{code}</MonoId>
            <span className="text-[13px] text-muted-foreground">{t('this class')}</span>
          </label>
        </li>
        {others.map((cls) => (
          <li key={cls.id}>
            <label className="flex min-h-8 cursor-pointer flex-wrap items-center gap-x-2.5 px-3 text-sm hover:bg-muted">
              <Checkbox
                checked={ticked.includes(cls.id)}
                onCheckedChange={(on) => toggle(cls.id, on === true)}
              />
              <MonoId>{cls.code}</MonoId>
              {(cls.current === false || cls.retired) && (
                <span className="text-[13px] text-muted-foreground">
                  {[cls.current === false && t('used it earlier'), cls.retired && t('Retired')]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
