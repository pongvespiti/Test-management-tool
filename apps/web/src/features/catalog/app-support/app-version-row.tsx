'use client';

import type { AppVersionDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** What opens below a row; the editor opens at Released on for `release`. */
export type VersionPanel = 'edit' | 'release' | 'retire';

const CELL = 'py-2 text-sm whitespace-nowrap';

/** One version with its dates, the models that name it and, for editors, its buttons. */
export function AppVersionRow({
  version,
  canEdit,
  panelOpen,
  onOpen,
  onRestore,
  onDelete,
}: {
  version: AppVersionDTO;
  canEdit: boolean;
  /** Something is open below the row: its buttons are off. */
  panelOpen: boolean;
  onOpen: (panel: VersionPanel) => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const { name, retired, releasedOn, note } = version;
  const models = (count: number) => (
    <TableCell className={cn(CELL, count === 0 && 'text-muted-foreground')}>
      {count === 0 ? 0 : pluralize(count, 'model')}
    </TableCell>
  );
  const button = (
    label: ReactNode,
    description: string,
    onClick: () => void,
    { panel, danger }: { panel?: VersionPanel; danger?: boolean } = {},
  ) => (
    <Button
      size="sm"
      variant="outline"
      className={cn(danger && 'text-destructive')}
      aria-label={description}
      data-panel={panel}
      disabled={panelOpen}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  const remove = button(t('Delete'), t('Delete {name}', { name }), onDelete, { danger: true });
  return (
    <TableRow data-version={version.id}>
      <TableCell className={cn(CELL, 'font-semibold tabular-nums')}>{name}</TableCell>
      <TableCell className={CELL}>{formatDate(version.targetOn)}</TableCell>
      <TableCell className={cn(CELL, !releasedOn && 'text-muted-foreground')}>
        {releasedOn ? formatDate(releasedOn) : t('Not yet|released')}
      </TableCell>
      {models(version.plannedModels)}
      {models(version.supportedModels)}
      {models(version.serverModels)}
      <TableCell className="min-w-32 py-2 text-[13px] [overflow-wrap:anywhere] whitespace-normal">
        {note}
      </TableCell>
      {canEdit && (
        <TableCell className="py-2">
          <div className="flex justify-end gap-1.5">
            {retired && !panelOpen ? (
              <>
                {button(t('Restore'), t('Restore {name}', { name }), onRestore)}
                {!version.used && remove}
              </>
            ) : (
              <>
                {!releasedOn &&
                  button(
                    t('Mark as released'),
                    t('Mark {name} as released', { name }),
                    () => onOpen('release'),
                    { panel: 'release' },
                  )}
                {button(t('Edit'), t('Edit {name}', { name }), () => onOpen('edit'), {
                  panel: 'edit',
                })}
                {version.used
                  ? button(t('Retire'), t('Retire {name}', { name }), () => onOpen('retire'), {
                      panel: 'retire',
                    })
                  : remove}
              </>
            )}
          </div>
        </TableCell>
      )}
    </TableRow>
  );
}
