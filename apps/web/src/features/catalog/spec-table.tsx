'use client';

import {
  catalogSpecKey,
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogSpecValue,
} from '@tmt/shared';
import { Fragment, type Ref } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from './function-name';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { SpecValueText } from './spec-value';
import type { SpecEdit } from './use-spec-edit';

interface ColumnLists {
  paths: readonly CatalogControlPath[];
  values: readonly CatalogSpecValue[];
}

/** The declared spec of a model: one row per function, one column per control path. */
export function SpecTable({
  groups,
  isOpen,
  onToggle,
  edit,
  paths,
  values,
  marked = null,
  markedRow,
}: ColumnLists & {
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  isOpen: (groupName: string) => boolean;
  onToggle: (groupName: string) => void;
  edit: SpecEdit;
  /** Function a link points at. */
  marked?: number | null;
  markedRow?: Ref<HTMLTableRowElement>;
}) {
  const t = useT();
  return (
    <Table className="min-w-[620px] table-fixed">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'w-[40%] pl-5')}>{t('Function')}</TableHead>
          {paths.map((path) => (
            <TableHead key={path} className={TH}>
              {t(CONTROL_PATH_TEXTS[path].column)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => (
          <Fragment key={group.groupName}>
            <GroupHeaderRow
              name={group.groupName}
              count={group.functions.length}
              open={isOpen(group.groupName)}
              onToggle={() => onToggle(group.groupName)}
              columns={paths.length + 1}
            />
            {isOpen(group.groupName) &&
              group.functions.map((fn) => (
                <TableRow
                  key={fn.id}
                  {...(fn.id === marked && {
                    ref: markedRow,
                    tabIndex: -1,
                    'aria-current': true,
                    className:
                      'bg-accent shadow-[inset_3px_0_0_var(--primary)] outline-none hover:bg-accent',
                  })}
                >
                  <TableCell className="py-2.5 pl-12 whitespace-normal">
                    <FunctionName fn={fn} />
                    {fn.id === marked && (
                      <span className="sr-only"> {t('You came from this function.')}</span>
                    )}
                  </TableCell>
                  {paths.map((path) => (
                    <SpecCell key={path} fn={fn} path={path} values={values} edit={edit} />
                  ))}
                </TableRow>
              ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}

function SpecCell({
  fn,
  path,
  values,
  edit,
}: {
  fn: CatalogFunctionRefDTO;
  path: CatalogControlPath;
  values: ColumnLists['values'];
  edit: SpecEdit;
}) {
  const t = useT();
  const change = edit.pending.get(catalogSpecKey(fn.id, path));
  const value = change?.value ?? catalogSpecValue(edit.stored, fn.id, path);
  if (!edit.editing)
    return (
      <TableCell className="py-2.5">
        <SpecValueText value={value} />
      </TableCell>
    );
  return (
    <TableCell className={cn('py-1.5', change && 'bg-accent')}>
      <Select
        value={value}
        disabled={edit.saving}
        onValueChange={(v) => edit.choose(fn.id, path, v as CatalogSpecValue)}
      >
        <SelectTrigger
          size="sm"
          className="w-full max-w-[230px]"
          aria-label={t(CONTROL_PATH_TEXTS[path].cell, { name: fn.name })}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {values.map((v) => (
            <SelectItem key={v} value={v}>
              <SpecValueText value={v} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {change && <span className="sr-only">{t('Not saved')}</span>}
    </TableCell>
  );
}
