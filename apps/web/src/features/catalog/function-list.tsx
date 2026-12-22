'use client';

import {
  groupCatalogFunctions,
  moveCatalogFunction,
  type CatalogFunctionDTO,
  type CatalogFunctionMove,
} from '@tmt/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Fragment, useRef, useState } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { IconButton } from '@/components/common/icon-button';
import { RowMenu } from '@/components/common/row-menu';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionEditForm } from './function-edit-form';
import { MergeFunction } from './merge-function';
import { RetireFunctionQuestion } from './retire-function-question';
import { useFunctionActions } from './use-catalog-actions';

const COLUMNS = 5;
/** What opens below a row, in the order of the buttons of the row that open them. */
const PANELS = ['edit', 'merge', 'retire'] as const;
type Panel = (typeof PANELS)[number];

/** The functions by group with their order and actions; retired ones in a closed group. */
export function FunctionList({ functions }: { functions: readonly CatalogFunctionDTO[] }) {
  const t = useT();
  const actions = useFunctionActions();
  const [retiredOpen, setRetiredOpen] = useState(false);
  /** The one row with something open below it. */
  const [open, setOpen] = useState<{ id: number; panel: Panel } | null>(null);
  const inUse = functions.filter((f) => !f.retiredAt);
  const retired = functions.filter((f) => f.retiredAt);
  const list = useRef<HTMLDivElement>(null);
  // A panel closes with the focus in it: back to the button that opened it, or to the list when
  // that button is gone or off.
  const close = (retiredNow = false) => {
    const opener =
      open &&
      !retiredNow &&
      list.current?.querySelectorAll<HTMLButtonElement>(`[data-function="${open.id}"] button`);
    // The last three buttons of a row are Edit, Merge and the menu; the arrows come before them.
    const button = opener ? [...opener].slice(-PANELS.length)[PANELS.indexOf(open.panel)] : null;
    setOpen(null);
    (button && !button.disabled ? button : list.current)?.focus();
  };

  if (functions.length === 0)
    return <p className="text-sm text-muted-foreground">{t('The list is empty.')}</p>;

  const panelOf = (fn: CatalogFunctionDTO, panel: Panel) => {
    if (panel === 'edit') return <FunctionEditForm fn={fn} onClose={() => close()} />;
    if (panel === 'merge')
      return <MergeFunction target={fn} functions={inUse} onClose={() => close()} />;
    return <RetireFunctionQuestion fn={fn} actions={actions} onClose={close} />;
  };

  return (
    <div
      ref={list}
      tabIndex={-1}
      className="max-h-[46vh] overflow-y-auto rounded-lg border outline-none"
      role="group"
      aria-label={t('Functions')}
    >
      <Table>
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <TableHead className={TH}>{t('Order')}</TableHead>
            <TableHead className={TH}>{t('English name')}</TableHead>
            <TableHead className={TH}>{t('Thai name')}</TableHead>
            <TableHead className={TH}>{t('Spec in')}</TableHead>
            <TableHead className={TH}>
              <span className="sr-only">{t('Actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groupCatalogFunctions(inUse).map((group) => (
            <Fragment key={group.groupName}>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableCell colSpan={COLUMNS} className="py-2 text-sm font-semibold">
                  {group.groupName}{' '}
                  <span className="font-normal text-muted-foreground">
                    {group.functions.length}
                  </span>
                </TableCell>
              </TableRow>
              {group.functions.map((fn) => (
                <Fragment key={fn.id}>
                  <FunctionRow
                    fn={fn}
                    order={
                      <MoveButtons
                        fn={fn}
                        functions={functions}
                        busy={actions.moving}
                        onMove={actions.move}
                      />
                    }
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={t('Edit {name}', { name: fn.name })}
                      onClick={() => setOpen({ id: fn.id, panel: 'edit' })}
                    >
                      {t('Edit')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={t('Merge into {name}', { name: fn.name })}
                      disabled={inUse.length < 2}
                      onClick={() => setOpen({ id: fn.id, panel: 'merge' })}
                    >
                      {t('Merge…')}
                    </Button>
                    <RowMenu
                      name={fn.name}
                      items={[
                        {
                          label: 'Retire',
                          onSelect: () => setOpen({ id: fn.id, panel: 'retire' }),
                        },
                        {
                          label: 'Delete',
                          destructive: true,
                          visible: fn.deletable,
                          onSelect: () => actions.remove(fn),
                        },
                      ]}
                    />
                  </FunctionRow>
                  {open?.id === fn.id && (
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableCell colSpan={COLUMNS} className="whitespace-normal">
                        {panelOf(fn, open.panel)}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </Fragment>
          ))}
          {retired.length > 0 && (
            <GroupHeaderRow
              name={t('Retired')}
              count={retired.length}
              open={retiredOpen}
              onToggle={() => setRetiredOpen((v) => !v)}
              columns={COLUMNS}
            />
          )}
          {retiredOpen &&
            retired.map((fn) => (
              <FunctionRow key={fn.id} fn={fn} order={null}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={t('Restore {name}', { name: fn.name })}
                  onClick={() => void actions.restore(fn)}
                >
                  {t('Restore')}
                </Button>
                {fn.deletable && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    aria-label={t('Delete {name}', { name: fn.name })}
                    onClick={() => actions.remove(fn)}
                  >
                    {t('Delete')}
                  </Button>
                )}
              </FunctionRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FunctionRow({
  fn,
  order,
  children,
}: {
  fn: CatalogFunctionDTO;
  order: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useT();
  return (
    <TableRow data-function={fn.id}>
      <TableCell className="py-2">{order}</TableCell>
      <TableCell className="py-2 text-sm font-semibold whitespace-normal" lang="en">
        {fn.name}
      </TableCell>
      <TableCell
        className={cn('py-2 text-sm whitespace-normal', !fn.nameTh && 'text-muted-foreground')}
      >
        {fn.nameTh ? <span lang="th">{fn.nameTh}</span> : t('No Thai name')}
      </TableCell>
      <TableCell
        className={cn(
          'py-2 text-sm whitespace-nowrap',
          fn.modelCount === 0 && 'text-muted-foreground',
        )}
      >
        {fn.modelCount === 0 ? t('No model') : pluralize(fn.modelCount, 'model')}
      </TableCell>
      <TableCell className="py-2">
        <div className="flex items-center justify-end gap-1.5">{children}</div>
      </TableCell>
    </TableRow>
  );
}

/** One step up or down inside the group. They keep the focus while off or saving. */
function MoveButtons({
  fn,
  functions,
  busy,
  onMove,
}: {
  fn: CatalogFunctionDTO;
  functions: readonly CatalogFunctionDTO[];
  busy: boolean;
  onMove: (fn: CatalogFunctionDTO, move: CatalogFunctionMove) => Promise<void>;
}) {
  const t = useT();
  return (
    <div className="flex gap-0.5">
      {(['up', 'down'] as const).map((move) => {
        const off = moveCatalogFunction(functions, fn.id, move).length === 0;
        return (
          <IconButton
            key={move}
            label={t(move === 'up' ? 'Move {name} up' : 'Move {name} down', { name: fn.name })}
            aria-disabled={off || busy}
            className="aria-disabled:opacity-35"
            onClick={(e) => {
              const button = e.currentTarget;
              // The row moves with its button; some browsers drop the focus on the way.
              if (!off && !busy) void onMove(fn, move).then(() => button.focus());
            }}
          >
            {move === 'up' ? <ArrowUp /> : <ArrowDown />}
          </IconButton>
        );
      })}
    </div>
  );
}
