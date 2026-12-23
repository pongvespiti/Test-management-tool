'use client';

import type { CatalogClassDTO, CatalogPeriodDTO } from '@tmt/shared';
import type { RowMenuItem } from '@/components/common/row-menu';
import { useModalTarget } from '@/hooks/use-modal-target';
import type { ReviewMode } from './review-form';
import { ReopenDialog } from './reopen-dialog';
import { ReviewDialog, type OpenedSet } from './review-dialog';

export type SetAction = ReviewMode | 'reopen';

/** Items about the label of a set, for the menu of the class that uses or used it. */
export function setMenuItems(
  period: CatalogPeriodDTO | null,
  onSelect: (action: SetAction) => void,
): RowMenuItem[] {
  const set = period?.set;
  return [
    {
      label: 'Change to Final',
      visible: set?.label === 'develop',
      onSelect: () => onSelect('finalise'),
    },
    {
      label: 'Edit change points',
      visible: Boolean(set?.finalisedAt),
      onSelect: () => onSelect('edit'),
    },
    {
      label: 'Back to Develop…',
      description: 'Needs a reason. Change points are withdrawn.',
      separated: true,
      visible: set?.label === 'final',
      onSelect: () => onSelect('reopen'),
    },
  ];
}

/** The dialogs those items open. */
export function useSetDialogs() {
  const target = useModalTarget<OpenedSet & { action: SetAction }>();
  const opened = target.opened ? target.target : null;
  return {
    open: (cls: CatalogClassDTO, period: CatalogPeriodDTO, action: SetAction) =>
      target.open({ setId: period.set.id, code: cls.code, modelId: cls.modelId, action }),
    dialog: opened && (
      <>
        {opened.action === 'reopen' ? (
          <ReopenDialog key={target.key} opened={opened} onClose={target.close} />
        ) : (
          <ReviewDialog
            key={target.key}
            opened={opened}
            mode={opened.action}
            onClose={target.close}
          />
        )}
      </>
    ),
  };
}
