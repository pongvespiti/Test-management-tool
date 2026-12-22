import { normalizeCatalogName, type CatalogFunctionDTO } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

/** The name fields of a function as typed; '' = no Thai name. */
export interface NameValues {
  name: string;
  nameTh: string;
}

type Names = Pick<CatalogFunctionDTO, 'name' | 'nameTh'>;

export const nameValues = ({ name, nameTh }: Names): NameValues => ({
  name,
  nameTh: nameTh ?? '',
});

/** What the form changes of the record it started from, in the form the server stores. */
export function nameChanges(base: Names, values: NameValues) {
  const name = normalizeCatalogName(values.name);
  const nameTh = normalizeCatalogName(values.nameTh) || null;
  return {
    ...(name !== base.name && { name }),
    ...(nameTh !== base.nameTh && { nameTh }),
  };
}

/** "Apply mine again": the person's own changes on top of the newest record. */
export function applyMyNames(base: Names, fresh: Names, values: NameValues): NameValues {
  const mine = nameChanges(base, values);
  return {
    name: mine.name === undefined ? fresh.name : values.name,
    nameTh: mine.nameTh === undefined ? (fresh.nameTh ?? '') : values.nameTh,
  };
}

/** Label and value of the names somebody else saved. */
export function namesChangedByOthers(base: Names, fresh: Names, t: TFunction) {
  return [
    ...(fresh.name === base.name ? [] : [{ label: t('English name'), value: fresh.name }]),
    ...(fresh.nameTh === base.nameTh
      ? []
      : [{ label: t('Thai name'), value: fresh.nameTh ?? '—' }]),
  ];
}
