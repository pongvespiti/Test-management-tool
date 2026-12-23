'use client';

import {
  catalogIdCounts,
  type CatalogClassDTO,
  type CatalogModelDetailDTO,
  type CatalogPeriodDTO,
} from '@tmt/shared';
import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useSetDialogs } from './change-points/use-set-dialogs';
import { ClassRows } from './class-rows';
import { classesInUse, retiredClasses } from './class-status-model';
import { ClassStatusDialog } from './class-status-dialog';
import { CorrectSetDialog } from './correct-set-dialog';
import { ReferenceClassDialog, referenceClassOf } from './reference-class-dialog';
import { RecordSetDialog } from './record-set-dialog';
import { ChangedMark } from './set-cells';

/** The classes of a model with their SW/EEPROM sets; the retired ones in a closed group. */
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
  const recording = useModalTarget<CatalogClassDTO>();
  /** Null = the class there is, for "Change" below the table. */
  const referring = useModalTarget<CatalogClassDTO | null>();
  const reference = referenceClassOf(model);
  const correcting = useModalTarget<{ cls: CatalogClassDTO; period: CatalogPeriodDTO }>();
  const sets = useSetDialogs();
  const retired = retiredClasses(model.classes);
  const { total, complete } = catalogIdCounts(model);
  const hasPrevious = model.classes.some((c) => c.periods.some((p) => p.validTo !== null));
  const row = (cls: CatalogClassDTO) => (
    <ClassRows
      key={cls.id}
      cls={cls}
      model={model}
      canEdit={canEdit}
      dialogs={{
        changeStatus: editing.open,
        record: recording.open,
        makeReference: referring.open,
        correct: (c, period) => correcting.open({ cls: c, period }),
        changeSet: sets.open,
      }}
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
      <Table className="min-w-[940px] table-fixed">
        <ClassesHead canEdit={canEdit} />
        <TableBody>
          {classesInUse(model.classes).map(row)}
          {retired.length > 0 && (
            <GroupHeaderRow
              name={t('Retired')}
              count={retired.length}
              open={retiredOpen}
              onToggle={() => setRetiredOpen((v) => !v)}
              columns={canEdit ? 8 : 7}
            />
          )}
          {retiredOpen && retired.map(row)}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t px-5 py-3 text-[13px]">
        <b className="font-semibold">
          {t('{n} of {total} classes have all 4 IDs', { n: complete, total })}
        </b>
        {hasPrevious && (
          <span className="flex items-center gap-2 pl-1.5 text-muted-foreground">
            <ChangedMark>
              <span className="font-mono text-foreground">ID</span>
            </ChangedMark>
            {t('changed in the next set')}
          </span>
        )}
        {(reference || canEdit) && (
          <span className="ml-auto flex items-center gap-1 text-muted-foreground">
            {reference
              ? t('Reference class {size}: the workbook has the indoor IDs of this class only.', {
                  size: reference.size,
                })
              : t('No reference class yet. An import asks which class its IDs belong to.')}
            {canEdit && (
              <Button
                size="sm"
                variant="link"
                className="h-6 px-1"
                aria-label={t('Change the reference class')}
                onClick={() => referring.open(reference)}
              >
                {t(reference ? 'Change|class' : 'Choose|class')}
              </Button>
            )}
          </span>
        )}
      </div>
      {editing.opened && editing.target && (
        <ClassStatusDialog
          key={editing.key}
          opened={editing.target}
          model={model}
          onClose={editing.close}
        />
      )}
      {recording.opened && recording.target && (
        <RecordSetDialog
          key={recording.key}
          opened={recording.target}
          model={model}
          onClose={recording.close}
        />
      )}
      {referring.opened && (
        <ReferenceClassDialog
          key={referring.key}
          model={model}
          chosen={referring.target}
          onClose={referring.close}
        />
      )}
      {correcting.opened && correcting.target && (
        <CorrectSetDialog
          key={correcting.key}
          opened={correcting.target.cls}
          period={correcting.target.period}
          model={model}
          onClose={correcting.close}
        />
      )}
      {sets.dialog}
    </Card>
  );
}

/** Two header rows: SW ID and EEPROM ID each over an indoor and an outdoor column (picture 3). */
function ClassesHead({ canEdit }: { canEdit: boolean }) {
  const t = useT();
  const GROUP = cn(TH, 'h-8 px-2 pt-2');
  const SIDE = cn(TH, 'h-7 px-2 pb-2 [&:not([scope=row])]:normal-case');
  const TALL = cn(TH, 'pb-2.5 align-bottom');
  return (
    <TableHeader>
      <TableRow className={cn(HEAD_ROW, 'border-t-0 border-b-0')}>
        <TableHead rowSpan={2} className={cn(TALL, 'w-[158px] pl-5')}>
          {t('Class')}
        </TableHead>
        <TableHead colSpan={2} scope="colgroup" className={GROUP}>
          {t('SW ID')}
        </TableHead>
        <TableHead colSpan={2} scope="colgroup" className={GROUP}>
          {t('EEPROM ID')}
        </TableHead>
        <TableHead rowSpan={2} className={cn(TALL, 'w-[184px] px-2')}>
          {t('Used, label')}
        </TableHead>
        <TableHead rowSpan={2} className={cn(TALL, 'w-[176px] px-2')}>
          {t('Source')}
        </TableHead>
        {canEdit && (
          <TableHead rowSpan={2} className={cn(TALL, 'w-[52px]')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        )}
      </TableRow>
      <TableRow className={cn(HEAD_ROW, 'border-t-0')}>
        <TableHead className={SIDE}>{t('Indoor')}</TableHead>
        <TableHead className={SIDE}>{t('Outdoor')}</TableHead>
        <TableHead className={SIDE}>{t('Indoor')}</TableHead>
        <TableHead className={SIDE}>{t('Outdoor')}</TableHead>
      </TableRow>
    </TableHeader>
  );
}
