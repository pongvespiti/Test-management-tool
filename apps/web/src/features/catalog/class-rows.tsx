'use client';

import {
  changedIds,
  effectiveMarketStatus,
  type CatalogClassDTO,
  type CatalogModelDetailDTO,
  type CatalogPeriodDTO,
  type CatalogProposalDTO,
} from '@tmt/shared';
import { ChevronDown, ChevronRight, CircleDashed, Pin, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Fragment, useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { RowMenu } from '@/components/common/row-menu';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { SetReview } from './change-points/set-review';
import { setMenuItems, type SetAction } from './change-points/use-set-dialogs';
import { ClassWaitingRow } from './class-waiting-row';
import { MarketStatusPill } from './market-status-pill';
import type { ProposeTarget } from './propose/propose-model';
import { SetCells } from './set-cells';
import { runCodeOf } from './approvals/run-lines';
import { currentPeriodOf, periodText } from './set-text';
import { useClassActions } from './use-catalog-actions';

/** What the rows of a class can open. */
export interface ClassDialogs {
  changeStatus: (cls: CatalogClassDTO) => void;
  record: (cls: CatalogClassDTO) => void;
  /** Null = none yet: the dialog asks which. */
  makeReference: (cls: CatalogClassDTO | null) => void;
  correct: (cls: CatalogClassDTO, period: CatalogPeriodDTO) => void;
  /** Change to Final, Edit change points or Back to Develop. */
  changeSet: (cls: CatalogClassDTO, period: CatalogPeriodDTO, action: SetAction) => void;
  /** A tester asks for a change. */
  propose: (target: ProposeTarget) => void;
  withdraw: (proposal: CatalogProposalDTO) => void;
}

/** Class, four IDs, period, source, and the menu for those who have one. */
export const columnsOf = (hasMenu: boolean) => (hasMenu ? 8 : 7);

/** One class with the set it uses now; opened, its previous sets and "Add new set" below it. */
export function ClassRows({
  cls,
  model,
  canEdit,
  canPropose,
  dialogs,
}: {
  cls: CatalogClassDTO;
  model: CatalogModelDetailDTO;
  canEdit: boolean;
  canPropose: boolean;
  dialogs: ClassDialogs;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const current = currentPeriodOf(cls);
  const status = effectiveMarketStatus(model, cls);
  const inUse = cls.retiredAt === null && model.retiredAt === null;
  const canRecord = canEdit && inUse;
  const hasMenu = canEdit || canPropose;
  const isWaiting = cls.waiting.length > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  const name = (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <b className="text-[15px] font-semibold tabular-nums">{cls.size}</b>
      <MonoId className="text-muted-foreground">{cls.code}</MonoId>
    </span>
  );

  return (
    <>
      <TableRow className={open || isWaiting ? 'border-b-0' : undefined}>
        <TableCell className="py-2 pr-2 pl-3 align-top">
          {cls.periods.length > 0 ? (
            <Button
              variant="ghost"
              className="h-auto min-h-8 gap-1.5 px-1.5 py-1 text-left whitespace-normal"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <Chevron aria-hidden className="text-muted-foreground" />
              {name}
            </Button>
          ) : (
            <span className="flex min-h-8 items-center py-1 pl-7">{name}</span>
          )}
          {cls.isReference && (
            <span className="mt-0.5 flex items-center gap-1.5 pl-7 text-[13px] text-muted-foreground">
              <Pin aria-hidden className="size-3.5 flex-none" />
              {t('Reference|class')}
            </span>
          )}
          {status !== model.marketStatus && (
            <span className="mt-0.5 block pl-7">
              <MarketStatusPill status={status} />
            </span>
          )}
        </TableCell>
        {current ? (
          <SetCells period={current} />
        ) : (
          <NoSetCells
            cls={cls}
            // With a request that waits, the menu says so beside "Record IDs".
            onRecord={canRecord && !isWaiting ? () => dialogs.record(cls) : undefined}
          />
        )}
        {hasMenu && (
          <TableCell className="py-2 pr-3 pl-1 text-right align-top">
            {canEdit ? (
              <ClassMenu cls={cls} current={current} canRecord={canRecord} dialogs={dialogs} />
            ) : (
              <ProposeMenu cls={cls} current={current} inUse={inUse} dialogs={dialogs} />
            )}
          </TableCell>
        )}
      </TableRow>
      {isWaiting && (
        <ClassWaitingRow
          cls={cls}
          canEdit={canEdit}
          canPropose={canPropose}
          columns={columnsOf(hasMenu)}
          isLast={!open}
          onWithdraw={dialogs.withdraw}
        />
      )}
      {open && (
        <OpenedRows
          cls={cls}
          canEdit={canEdit}
          canPropose={canPropose}
          onAdd={canRecord ? () => dialogs.record(cls) : undefined}
          current={current}
          dialogs={dialogs}
        />
      )}
    </>
  );
}

function ClassMenu({
  cls,
  current,
  canRecord,
  dialogs,
}: {
  cls: CatalogClassDTO;
  current: CatalogPeriodDTO | null;
  canRecord: boolean;
  dialogs: ClassDialogs;
}) {
  const t = useT();
  const router = useRouter();
  const actions = useClassActions();
  const [first] = cls.waiting;
  const waits = first && t('A request from {run} is waiting.', { run: runCodeOf(first) });
  const retired = cls.retiredAt !== null;
  const swIndoor = current?.set.swIndoor;
  return (
    <RowMenu
      name={cls.code}
      items={[
        {
          label: current ? 'Add new set' : 'Record IDs',
          description: waits,
          visible: canRecord,
          onSelect: () => dialogs.record(cls),
        },
        {
          label: 'Correct an ID',
          description: waits,
          visible: current !== null,
          onSelect: () => current && dialogs.correct(cls, current),
        },
        ...setMenuItems(current, (action) => current && dialogs.changeSet(cls, current, action)),
        {
          label: 'Change market status',
          separated: current?.set.label === 'final',
          visible: !retired,
          onSelect: () => dialogs.changeStatus(cls),
        },
        {
          label: 'Use as reference class',
          visible: !retired && !cls.isReference,
          onSelect: () => dialogs.makeReference(cls),
        },
        {
          label: 'Compare',
          // A unit of Compare: in use, in a model in use, with an indoor SW number.
          visible: canRecord && Boolean(swIndoor),
          onSelect: () => router.push(routes.catalogCompare({ q: swIndoor })),
        },
        {
          label: 'History of this class',
          onSelect: () => router.push(routes.catalogClassHistory(cls.modelId, cls.id)),
        },
        { label: 'Retire', visible: !retired, onSelect: () => actions.retire(cls) },
        { label: 'Restore', visible: retired, onSelect: () => void actions.restore(cls) },
        {
          label: 'Delete',
          destructive: true,
          // A class with a set or a request is in use: it can only be retired.
          visible: cls.canDelete,
          onSelect: () => actions.remove(cls),
        },
      ]}
    />
  );
}

/** For people who ask for a change: a lead or manager decides on it. */
function ProposeMenu({
  cls,
  current,
  inUse,
  dialogs,
}: {
  cls: CatalogClassDTO;
  current: CatalogPeriodDTO | null;
  inUse: boolean;
  dialogs: ClassDialogs;
}) {
  const router = useRouter();
  const propose = (kind: ProposeTarget['kind']) => dialogs.propose({ cls, period: current, kind });
  return (
    <RowMenu
      name={cls.code}
      items={[
        {
          label: 'Propose a correction',
          visible: current !== null,
          onSelect: () => propose('id_correction'),
        },
        {
          label: 'Propose a new set',
          visible: inUse && current !== null,
          onSelect: () => propose('new_configuration'),
        },
        {
          label: 'Propose IDs',
          visible: inUse && current === null,
          onSelect: () => propose('new_configuration'),
        },
        {
          label: 'History of this class',
          onSelect: () => router.push(routes.catalogClassHistory(cls.modelId, cls.id)),
        },
      ]}
    />
  );
}

/** The six columns of a class without a set. */
function NoSetCells({ cls, onRecord }: { cls: CatalogClassDTO; onRecord?: () => void }) {
  const t = useT();
  const [first] = cls.waiting;
  const cell = 'px-2 py-3 align-top text-[13px] text-muted-foreground whitespace-normal';
  return (
    <>
      <TableCell colSpan={4} className="px-2 py-2 align-top">
        <span className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CircleDashed aria-hidden className="size-4" />
            {t('Not recorded|catalog')}
          </span>
          {onRecord && (
            <Button
              size="sm"
              variant="outline"
              className="text-foreground"
              aria-label={t('Record IDs: {code}', { code: cls.code })}
              onClick={onRecord}
            >
              <Plus /> {t('Record IDs')}
            </Button>
          )}
        </span>
      </TableCell>
      <TableCell className={cell}>–</TableCell>
      <TableCell className={cell}>
        {first && t('A set from {run} waits', { run: runCodeOf(first) })}
      </TableCell>
    </>
  );
}

function OpenedRows({
  cls,
  canEdit,
  canPropose,
  onAdd,
  current,
  dialogs,
}: {
  cls: CatalogClassDTO;
  canEdit: boolean;
  canPropose: boolean;
  onAdd?: () => void;
  current: CatalogPeriodDTO | null;
  dialogs: ClassDialogs;
}) {
  const t = useT();
  const previous = cls.periods.filter((p) => p.validTo !== null);
  const hasMenu = canEdit || canPropose;
  const columns = columnsOf(hasMenu);
  /** A reader has nothing to add: no empty row below the previous sets. */
  const hasFooter = onAdd !== undefined || previous.length === 0;
  const reviewRow = (period: CatalogPeriodDTO, isLast: boolean) =>
    period.set.finalisedAt !== null && (
      <TableRow className={isLast ? undefined : 'border-b-0'}>
        <TableCell colSpan={columns} className="pt-0 pr-5 pb-3 pl-10 whitespace-normal">
          <SetReview set={period.set} code={cls.code} />
        </TableCell>
      </TableRow>
    );
  return (
    <>
      {/* A previous set or the line below always follows it. */}
      {current && reviewRow(current, false)}
      {previous.map((period, i) => {
        const next = cls.periods[cls.periods.indexOf(period) - 1];
        const isLast = !hasFooter && i === previous.length - 1;
        return (
          <Fragment key={period.id}>
            <TableRow
              className={isLast && period.set.finalisedAt === null ? undefined : 'border-b-0'}
            >
              <TableCell className="py-3 pr-2 pl-10 align-top text-[13px] font-semibold whitespace-normal">
                {t('Previous set')}
              </TableCell>
              <SetCells period={period} changed={next && changedIds(period.set, next.set)} />
              {hasMenu && (
                <TableCell className="py-2 pr-3 pl-1 text-right align-top">
                  <RowMenu
                    name={`${cls.code}, ${periodText(period, t)}`}
                    items={
                      canEdit
                        ? [
                            {
                              label: 'Correct an ID',
                              onSelect: () => dialogs.correct(cls, period),
                            },
                            ...setMenuItems(period, (action) =>
                              dialogs.changeSet(cls, period, action),
                            ),
                          ]
                        : [
                            {
                              label: 'Propose a correction',
                              onSelect: () =>
                                dialogs.propose({ cls, period, kind: 'id_correction' }),
                            },
                          ]
                    }
                  />
                </TableCell>
              )}
            </TableRow>
            {reviewRow(period, isLast)}
          </Fragment>
        );
      })}
      {hasFooter && (
        <TableRow>
          <TableCell colSpan={columns} className="pt-1 pr-5 pb-3.5 pl-10 whitespace-normal">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted-foreground">
              {previous.length === 0 && <span>{t('No previous sets.')}</span>}
              {onAdd && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-foreground"
                    aria-label={t('Add new set: {code}', { code: cls.code })}
                    onClick={onAdd}
                  >
                    <Plus /> {t('Add new set')}
                  </Button>
                  <span>{t('For a unit that now has other IDs.')}</span>
                </>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
