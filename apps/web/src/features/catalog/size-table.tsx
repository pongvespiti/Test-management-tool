'use client';

import type { CatalogSizeDTO } from '@tmt/shared';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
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
import { useSizeActions } from './use-catalog-actions';

const COLUMNS = 3;

/** The sizes with the number of models that use each; retired ones in a closed group. */
export function SizeTable({ sizes }: { sizes: readonly CatalogSizeDTO[] }) {
  const t = useT();
  const [retiredOpen, setRetiredOpen] = useState(false);
  /** The size whose question "Retire 71?" is open. */
  const [asking, setAsking] = useState<number | null>(null);
  const actions = useSizeActions();
  // The question closes with the focus in it: back to its button, or to the list once it is retired.
  const asker = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const close = (retiredNow: boolean) => {
    setAsking(null);
    (retiredNow ? list.current : asker.current)?.focus();
  };
  const inUse = sizes.filter((s) => !s.retiredAt);
  const retired = sizes.filter((s) => s.retiredAt);

  if (sizes.length === 0)
    return <p className="text-sm text-muted-foreground">{t('The list is empty.')}</p>;

  const remove = (size: CatalogSizeDTO, name: string) =>
    // A size that anything uses can only be retired.
    size.modelCount === 0 && (
      <Button
        size="sm"
        variant="outline"
        className="text-destructive"
        aria-label={t('Delete {name}', { name })}
        onClick={() => actions.remove(size)}
      >
        {t('Delete')}
      </Button>
    );

  return (
    <div
      ref={list}
      tabIndex={-1}
      role="group"
      aria-label={t('Classes (sizes)')}
      className="outline-none"
    >
      <Table>
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <TableHead className={TH}>{t('Class')}</TableHead>
            <TableHead className={TH}>{t('Recorded in')}</TableHead>
            <TableHead className={TH}>
              <span className="sr-only">{t('Actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {inUse.map((size) => {
            const name = t('Class {size}', { size: size.size });
            const open = asking === size.id;
            return (
              <Fragment key={size.id}>
                <SizeRow size={size}>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={t('Retire {name}', { name })}
                    aria-expanded={open}
                    onClick={(e) => {
                      asker.current = e.currentTarget;
                      setAsking(open ? null : size.id);
                    }}
                  >
                    {t('Retire')}
                  </Button>
                  {remove(size, name)}
                </SizeRow>
                {open && (
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableCell colSpan={COLUMNS} className="whitespace-normal">
                      <RetireQuestion
                        size={size}
                        name={name}
                        busy={actions.retiring}
                        onCancel={() => close(false)}
                        onRetire={async () => close(await actions.retire(size))}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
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
            retired.map((size) => {
              const name = t('Class {size}', { size: size.size });
              return (
                <SizeRow key={size.id} size={size}>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={t('Restore {name}', { name })}
                    onClick={() => void actions.restore(size)}
                  >
                    {t('Restore')}
                  </Button>
                  {remove(size, name)}
                </SizeRow>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}

function SizeRow({ size, children }: { size: CatalogSizeDTO; children: ReactNode }) {
  const t = useT();
  return (
    <TableRow>
      <TableCell className="py-2 text-sm font-semibold tabular-nums">{size.size}</TableCell>
      <TableCell className={cn('py-2 text-sm', size.modelCount === 0 && 'text-muted-foreground')}>
        {size.modelCount === 0 ? t('No model') : pluralize(size.modelCount, 'model')}
      </TableCell>
      <TableCell className="py-2">
        <div className="flex justify-end gap-2">{children}</div>
      </TableCell>
    </TableRow>
  );
}

/** The question in the row below the size, as in picture 14 (without a reason in round 1). */
function RetireQuestion({
  size,
  name,
  busy,
  onCancel,
  onRetire,
}: {
  size: CatalogSizeDTO;
  name: string;
  busy: boolean;
  onCancel: () => void;
  onRetire: () => Promise<void>;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        <b>{t('Retire {name}?', { name })}</b>{' '}
        {size.modelCount > 0
          ? t(
              'Used by {models}. It stays there with its history, but it leaves the pick lists. You can restore it later.',
              { models: pluralize(size.modelCount, 'model') },
            )
          : t('No model uses it. It leaves the pick lists. You can restore it later.')}
      </p>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-destructive text-destructive"
          loading={busy}
          onClick={() => void onRetire()}
        >
          {t('Retire {name}', { name })}
        </Button>
      </div>
    </div>
  );
}
