import type { CatalogImportChangeDTO } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

type Kind = CatalogImportChangeDTO['kind'];

export const CHANGE_GROUPS = ['spec', 'ids', 'added', 'status', 'other'] as const;
export type ChangeGroup = (typeof CHANGE_GROUPS)[number];

const GROUP_OF: Record<Kind, ChangeGroup> = {
  spec: 'spec',
  ids: 'ids',
  reference: 'ids',
  added: 'added',
  function: 'added',
  size: 'added',
  market_status: 'status',
  renamed: 'other',
  field: 'other',
};
export const groupOf = ({ kind }: CatalogImportChangeDTO): ChangeGroup => GROUP_OF[kind];

/** Names of the quick views (English keys). */
export const CHANGE_VIEW_LABELS: Record<ChangeGroup | 'all', string> = {
  all: 'All',
  spec: 'Spec',
  ids: 'IDs',
  added: 'Added|history',
  status: 'Market status',
  other: 'Other|changes',
};

/** First column of the list. */
export const changeTypeLabels = (t: TFunction): Record<Kind, string> => ({
  spec: t('Spec'),
  ids: t('IDs'),
  reference: t('Reference class'),
  added: t('New model'),
  function: t('New function'),
  size: t('New class size'),
  market_status: t('Market status'),
  renamed: t('New code'),
  field: t('Model details'),
});
