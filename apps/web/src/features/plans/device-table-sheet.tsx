'use client';

import {
  EMPTY_LIBRARY,
  filterTable,
  type DeviceLibrary,
  type DeviceTable,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useT } from '@/lib/i18n';
import { DeviceTableView } from './device-table-view';

const NONE = '__none__';

/** Values of a column, in table order. */
const valuesOf = (t: DeviceTable, col: number) => [
  ...new Set(t.rows.map((r) => r[col] ?? '').filter(Boolean)),
];

/**
 * The whole Device under test table of a row in a side panel: search, filter by a column value and
 * group by a column. The test plan stays where it was.
 */
export function DeviceTableSheet({
  row,
  table,
  library = EMPTY_LIBRARY,
  onClose,
}: {
  row: TestPlanItemDTO | null;
  library?: DeviceLibrary;
  table: DeviceTable | null;
  onClose: () => void;
}) {
  const t = useT();
  const [search, setSearch] = useState('');
  const [filterCol, setFilterCol] = useState<number | null>(null);
  const [filterValue, setFilterValue] = useState<string | null>(null);
  const [groupCol, setGroupCol] = useState<number | null>(null);
  const [shownFor, setShownFor] = useState<number | null>(null);
  if ((row?.id ?? null) !== shownFor) {
    setShownFor(row?.id ?? null);
    setSearch('');
    setFilterCol(null);
    setFilterValue(null);
    setGroupCol(null);
  }
  const open = row !== null && table !== null;
  const shown = table
    ? filterTable(table, { search, column: filterCol, value: filterValue })
    : null;
  const name = row ? `${row.no} ${row.subTopic}` : '';
  const columnSelect = (
    id: string,
    label: string,
    value: number | null,
    onChange: (v: number | null) => void,
  ) => (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value === null ? NONE : String(value)}
        onValueChange={(v) => onChange(v === NONE ? null : Number(v))}
      >
        <SelectTrigger id={id} aria-label={label} className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{t('None')}</SelectItem>
          {table?.columns.map((c, i) => (
            <SelectItem key={i} value={String(i)}>
              {c.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto sm:max-w-[min(900px,92vw)]"
      >
        <SheetHeader>
          <SheetTitle>{t('Device under test · {name}', { name })}</SheetTitle>
          <SheetDescription>
            {table ? `${shown?.rows.length ?? 0} of ${table.rows.length} rows` : ''}
          </SheetDescription>
        </SheetHeader>
        {table && shown && (
          <div className="flex flex-col gap-4 px-4 pb-6">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1">
                <Label htmlFor="dut-search">{t('Search')}</Label>
                <Input
                  id="dut-search"
                  className="w-56"
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                />
              </div>
              {columnSelect('dut-filter-col', 'Filter by', filterCol, (v) => {
                setFilterCol(v);
                setFilterValue(null);
              })}
              {filterCol !== null && (
                <div className="grid gap-1">
                  <Label htmlFor="dut-filter-value">{t('Value')}</Label>
                  <Select
                    value={filterValue ?? NONE}
                    onValueChange={(v) => setFilterValue(v === NONE ? null : v)}
                  >
                    <SelectTrigger id="dut-filter-value" aria-label={t('Value')} className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{t('Any')}</SelectItem>
                      {valuesOf(table, filterCol).map((v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {columnSelect('dut-group-col', 'Group by', groupCol, setGroupCol)}
            </div>
            {shown.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('No rows match.')}</p>
            ) : groupCol === null ? (
              <div className="overflow-auto">
                <DeviceTableView
                  table={shown}
                  library={library}
                  label={t('All devices of {name}', { name })}
                />
              </div>
            ) : (
              valuesOf(shown, groupCol).map((v) => (
                <section
                  key={v}
                  aria-label={`${table.columns[groupCol]!.label} ${v}`}
                  className="flex flex-col gap-1"
                >
                  <h3 className="text-sm font-semibold">
                    <span className="font-normal text-muted-foreground">
                      {table.columns[groupCol]!.label}{' '}
                    </span>
                    {v}
                  </h3>
                  <div className="overflow-auto">
                    <DeviceTableView
                      library={library}
                      table={{
                        columns: shown.columns,
                        rows: shown.rows.filter((r) => r[groupCol] === v),
                      }}
                      label={`${table.columns[groupCol]!.label} ${v}`}
                    />
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
