'use client';

import type { CatalogClassDTO, CatalogIds, CatalogSetLabel } from '@tmt/shared';
import { Keyboard } from 'lucide-react';
import { ComboboxSelect, type ComboOption } from '@/components/common/combobox-select';
import { SetIdsLine } from '@/features/catalog/change-points/set-head';
import { SetLabelPill } from '@/features/catalog/set-label-pill';
import { periodText } from '@/features/catalog/set-text';
import { useT, type TFunction } from '@/lib/i18n';
import { OTHER_IDS } from './unit-model';

interface KnownSet {
  set: CatalogIds & { id: number; label: CatalogSetLabel };
  title: string;
  /** '' = no period has it. */
  when: string;
}

/** Every set of the class once, the current one first, then those only runs still have. */
export function knownSets(cls: CatalogClassDTO, t: TFunction): KnownSet[] {
  const known = [
    ...cls.periods.map((period) => ({
      set: period.set,
      title: period.validTo === null ? t('Current set') : t('Previous set'),
      when: periodText(period, t),
    })),
    ...cls.linkedSets.map((set) => ({ set, title: t('Only in earlier runs'), when: '' })),
  ];
  return known.filter(({ set }, i) => known.findIndex((k) => k.set.id === set.id) === i);
}

const IdsLine = ({ set }: { set: CatalogIds }) => (
  <span className="flex flex-wrap gap-x-4 gap-y-0.5">
    <SetIdsLine set={set} />
  </span>
);

const toOption = ({ set, title, when }: KnownSet): ComboOption => ({
  value: String(set.id),
  label: [title, when, set.swIndoor, set.eepromIndoor, set.swOutdoor, set.eepromOutdoor].join(' '),
  selected: (
    <span className="truncate">
      <span className="flex gap-x-4 overflow-hidden">
        <SetIdsLine set={set} />
      </span>
    </span>
  ),
  content: (
    <span className="flex flex-col gap-1 py-0.5 whitespace-normal">
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-semibold">{title}</span>
        <SetLabelPill label={set.label} />
        {when && <span className="text-[13px] text-muted-foreground">{when}</span>}
      </span>
      <IdsLine set={set} />
    </span>
  ),
});

/** The set that was read from the unit (picture 10c), or the way to type other IDs. */
export function SetChoice({
  cls,
  value,
  onChange,
  invalid,
  id,
  describedBy,
}: {
  cls: CatalogClassDTO | null;
  value: string | null;
  onChange: (value: string | null) => void;
  invalid: boolean;
  id: string;
  describedBy?: string;
}) {
  const t = useT();
  const other: ComboOption = {
    value: OTHER_IDS,
    label: t('Other IDs, type them…'),
    selected: <span className="truncate">{t('Other IDs')}</span>,
    content: (
      <span className="flex items-start gap-2.5 py-0.5 whitespace-normal">
        <Keyboard aria-hidden className="mt-0.5" />
        <span className="flex flex-col gap-1">
          <span className="font-semibold">{t('Other IDs, type them…')}</span>
          <span className="text-[13px] text-muted-foreground">
            {t(
              'When the unit shows other IDs than these. A lead or manager then approves the set.',
            )}
          </span>
        </span>
      </span>
    ),
  };
  return (
    <ComboboxSelect
      id={id}
      aria-describedby={describedBy}
      aria-invalid={invalid}
      aria-required
      disabled={!cls}
      searchable={false}
      options={cls ? [...knownSets(cls, t).map(toOption), other] : []}
      value={value}
      onChange={onChange}
      placeholder={cls ? t('Choose the set') : t('Choose the class first')}
    />
  );
}

/** Which of the sets fits, when some IDs were not read. */
export const fittingSets = (cls: CatalogClassDTO, ids: ReadonlySet<number>, t: TFunction) =>
  knownSets(cls, t).filter(({ set }) => ids.has(set.id));

export { IdsLine };
