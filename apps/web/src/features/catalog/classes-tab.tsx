'use client';

import {
  effectiveMarketStatus,
  type CatalogClassDTO,
  type CatalogModelDetailDTO,
} from '@tmt/shared';
import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { MonoId } from '@/components/common/mono-id';
import { RowMenu } from '@/components/common/row-menu';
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
import { useModalTarget } from '@/hooks/use-modal-target';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { classesInUse, retiredClasses } from './class-status-model';
import { ClassStatusDialog } from './class-status-dialog';
import { MarketStatusPill } from './market-status-pill';
import { useClassActions } from './use-catalog-actions';

/** The classes of a model; the retired ones in a closed group at the end. */
export function ClassesTab({
  model,
  canEdit,
  onAdd,
}: {
  model: CatalogModelDetailDTO;
  canEdit: boolean;
  onAdd: () => void;
}) {
  const t = useT();
  const [retiredOpen, setRetiredOpen] = useState(false);
  const editing = useModalTarget<CatalogClassDTO>();
  const inUse = classesInUse(model.classes);
  const retired = retiredClasses(model.classes);
  const columns = canEdit ? 4 : 3;
  const row = (cls: CatalogClassDTO) => (
    <ClassRow
      key={cls.id}
      cls={cls}
      model={model}
      canEdit={canEdit}
      onChangeStatus={() => editing.open(cls)}
    />
  );

  if (model.classes.length === 0) {
    return (
      <Card className="py-0">
        <EmptyState
          icon={<Ruler className="size-6" strokeWidth={1.6} />}
          title={t('No classes yet')}
          description={
            canEdit
              ? t('Add a class for each size of this model.')
              : t('A lead or manager adds the classes.')
          }
          action={
            canEdit && (
              <Button variant="outline" onClick={onAdd}>
                <Plus /> {t('Add class')}
              </Button>
            )
          }
        />
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow className={cn(HEAD_ROW, 'border-t-0')}>
            <TableHead className={cn(TH, 'pl-5')}>{t('Class')}</TableHead>
            <TableHead className={cn(TH, 'w-[34%]')}>{t('Market status')}</TableHead>
            <TableHead className={cn(TH, 'w-[26%]')}>{t('Last changed')}</TableHead>
            {canEdit && (
              <TableHead className={cn(TH, 'w-[64px]')}>
                <span className="sr-only">{t('Actions')}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {inUse.map(row)}
          {retired.length > 0 && (
            <GroupHeaderRow
              name={t('Retired')}
              count={retired.length}
              open={retiredOpen}
              onToggle={() => setRetiredOpen((v) => !v)}
              columns={columns}
            />
          )}
          {retiredOpen && retired.map(row)}
        </TableBody>
      </Table>
      {editing.opened && editing.target && (
        <ClassStatusDialog
          key={editing.key}
          opened={editing.target}
          model={model}
          onClose={editing.close}
        />
      )}
    </Card>
  );
}

function ClassRow({
  cls,
  model,
  canEdit,
  onChangeStatus,
}: {
  cls: CatalogClassDTO;
  model: CatalogModelDetailDTO;
  canEdit: boolean;
  onChangeStatus: () => void;
}) {
  const t = useT();
  const actions = useClassActions();
  const retired = cls.retiredAt !== null;
  return (
    <TableRow>
      <TableCell className="py-3 pl-5 align-top">
        <span className="flex items-baseline gap-2">
          <b className="text-[15px] font-semibold tabular-nums">{cls.size}</b>
          <MonoId className="text-muted-foreground">{cls.code}</MonoId>
        </span>
      </TableCell>
      <TableCell className="py-3 align-top whitespace-normal">
        <span className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          <MarketStatusPill status={effectiveMarketStatus(model, cls)} />
          {cls.marketStatus === null ? t('Same as the model') : t('Set for this class only')}
        </span>
      </TableCell>
      <TableCell className="py-3 align-top text-[13px]">
        <span className="block">{formatDateTime(cls.updatedAt)}</span>
        <span className="block text-muted-foreground">
          {cls.updatedBy?.displayName ?? t('Unknown')}
        </span>
      </TableCell>
      {canEdit && (
        <TableCell className="py-2 pr-3 text-right align-top">
          <RowMenu
            name={cls.code}
            items={[
              { label: 'Change market status', visible: !retired, onSelect: onChangeStatus },
              { label: 'Retire', visible: !retired, onSelect: () => actions.retire(cls) },
              { label: 'Restore', visible: retired, onSelect: () => void actions.restore(cls) },
              { label: 'Delete', destructive: true, onSelect: () => actions.remove(cls) },
            ]}
          />
        </TableCell>
      )}
    </TableRow>
  );
}
