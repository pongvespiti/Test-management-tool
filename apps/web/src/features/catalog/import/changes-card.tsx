'use client';

import type { CatalogImportChangeDTO } from '@tmt/shared';
import { useState, type ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { QuickViews } from '@/components/common/quick-views';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import {
  CHANGE_GROUPS,
  CHANGE_VIEW_LABELS,
  changeTypeLabels,
  groupOf,
  type ChangeGroup,
} from './change-model';
import { ChangeValue, ChangeWhere } from './change-value';
import type { IdsChange } from './ids-view';
import { ModelLink } from './model-link';

/** A first import can have hundreds of changes: so many are shown at first. */
const SHOWN_AT_FIRST = 50;
const CELL = 'py-2.5 text-sm whitespace-normal [overflow-wrap:anywhere]';

/** What the import changes, one line each (picture 11, below). */
export function ChangesCard({
  title,
  empty,
  changes,
  onChangeIds,
}: {
  /** Already translated. */
  title: string;
  /** What to say without a change, already translated. */
  empty: string;
  changes: readonly CatalogImportChangeDTO[];
  /** Opens the choice of class and label; left out when nothing can be chosen. */
  onChangeIds?: (change: IdsChange) => void;
}) {
  const t = useT();
  const [group, setGroup] = useState<ChangeGroup | 'all'>('all');
  const [all, setAll] = useState(false);
  const countOf = (g: ChangeGroup) => changes.filter((c) => groupOf(c) === g).length;
  const groups = CHANGE_GROUPS.filter((g) => countOf(g) > 0);
  // The group can become empty by an answer.
  const active = group === 'all' || groups.includes(group) ? group : 'all';
  const matching = changes.filter((c) => active === 'all' || groupOf(c) === active);
  const shown = all ? matching : matching.slice(0, SHOWN_AT_FIRST);
  return (
    <Card role="region" aria-label={title} className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {changes.length > 0 && (
          <QuickViews
            label="Kind of change"
            active={active}
            onSelect={(id) => setGroup(id as ChangeGroup | 'all')}
            views={(['all', ...groups] as const).map((id) => ({
              id,
              label: CHANGE_VIEW_LABELS[id],
              count: id === 'all' ? changes.length : countOf(id),
            }))}
          />
        )}
      </div>
      {changes.length === 0 ? (
        <p className="border-t px-5 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <Table className="min-w-[860px]">
          <TableHeader>
            <TableRow className={HEAD_ROW}>
              <TableHead className={cn(TH, 'w-[132px] pl-5')}>{t('Type|change')}</TableHead>
              <TableHead className={cn(TH, 'w-[170px]')}>{t('Model')}</TableHead>
              <TableHead className={cn(TH, 'w-[24%]')}>{t('Where')}</TableHead>
              <TableHead className={cn(TH, 'pr-5')}>{t('Now and after import')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((c, i) => {
              const change = c.kind === 'ids' && !c.asked && onChangeIds;
              return (
                <TableRow key={i}>
                  <TableCell className={cn(CELL, 'pl-5')}>{changeTypeLabels(t)[c.kind]}</TableCell>
                  <TableCell className={CELL}>
                    {'code' in c ? (
                      <>
                        <ModelLink code={c.code} modelId={c.modelId} />{' '}
                        <MonoId className="ml-1.5 text-muted-foreground">{c.refNo}</MonoId>
                      </>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className={CELL}>
                    <ChangeWhere change={c} />
                    {change && (
                      <LinkButton
                        label={t('Change class: {code}', { code: c.code })}
                        onClick={() => change(c)}
                      >
                        {t('Change class')}
                      </LinkButton>
                    )}
                  </TableCell>
                  <TableCell className={cn(CELL, 'pr-5')}>
                    <ChangeValue change={c}>
                      {change && (
                        <LinkButton
                          label={t('Change the label: {code}', { code: c.code })}
                          onClick={() => change(c)}
                        >
                          {t('Change|label')}
                        </LinkButton>
                      )}
                    </ChangeValue>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {matching.length > SHOWN_AT_FIRST && (
        <div className="border-t px-3 py-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="text-primary"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all
              ? t('Show fewer')
              : t('Show all {changes}', { changes: pluralize(matching.length, 'change') })}
          </Button>
        </div>
      )}
    </Card>
  );
}

function LinkButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="sm"
      variant="link"
      className="ml-2 h-6 px-1 no-underline hover:underline"
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
