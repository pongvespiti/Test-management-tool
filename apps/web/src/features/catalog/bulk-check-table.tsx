'use client';

import { ArrowRight, CircleHelp, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { bulkCellKey, type BulkChange } from './bulk-spec-model';
import { FunctionName } from './function-name';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { SpecValueText } from './spec-value';
import type { BulkSpec } from './use-bulk-spec';

/** Rows drawn at once per list; thousands of tick boxes would make the panel slow. */
export const CHUNK = 200;
const CELL = 'border-t px-1.5 py-2 align-middle';
/** Columns of short words; only the function name may wrap. */
const WHOLE = cn(CELL, 'whitespace-nowrap');

/** The changes, those that overwrite a known value first. */
export function BulkCheckTable({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  const over = bulk.plan.writes.filter((c) => c.seen !== 'unknown');
  const fill = bulk.plan.writes.filter((c) => c.seen === 'unknown');
  return (
    // A narrow window scrolls the table, not the panel.
    <div className="shrink-0 overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-[13px]">
        <thead className="bg-muted text-left text-xs text-muted-foreground">
          <tr>
            <th className="w-10 px-3 py-3">
              <span className="sr-only">{t('Save|tick')}</span>
            </th>
            {[
              t('Model'),
              t('Function'),
              t('Control path|short'),
              t('Before|value'),
              t('After|value'),
            ].map((h) => (
              <th key={h} scope="col" className="px-1.5 py-3 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <Group
          bulk={bulk}
          cells={over}
          icon={TriangleAlert}
          title={t('Overwrites a known value: {n}', { n: over.length })}
          className="bg-warning/10 text-warning"
        />
        <Group
          bulk={bulk}
          cells={fill}
          icon={CircleHelp}
          title={t('Fills in a spec that was not known: {n}', { n: fill.length })}
          className="bg-muted"
        />
      </table>
    </div>
  );
}

function Group({
  bulk,
  cells,
  icon: Icon,
  title,
  className,
}: {
  bulk: BulkSpec;
  cells: readonly BulkChange[];
  icon: LucideIcon;
  title: string;
  className: string;
}) {
  const t = useT();
  const [shown, setShown] = useState(CHUNK);
  if (cells.length === 0) return null;
  const on = cells.filter((c) => !bulk.unticked.has(bulkCellKey(c))).length;
  const codes = new Map(bulk.snapshot.models.map((m) => [m.id, m.code]));
  const functions = new Map(bulk.functions.map((f) => [f.id, f]));
  return (
    <tbody>
      <tr className={className}>
        <td className="border-t px-3 py-2">
          <Checkbox
            aria-label={title}
            checked={on === cells.length ? true : on > 0 ? 'indeterminate' : false}
            onCheckedChange={(next) => bulk.tick(cells, next === true)}
          />
        </td>
        <th colSpan={5} scope="colgroup" className={cn(CELL, 'text-left font-semibold')}>
          <span className="flex items-center gap-2">
            <Icon aria-hidden className="size-4 flex-none" />
            {title}
          </span>
        </th>
      </tr>
      {cells.slice(0, shown).map((cell) => {
        const key = bulkCellKey(cell);
        const fn = functions.get(cell.functionId)!;
        const code = codes.get(cell.modelId)!;
        const ticked = !bulk.unticked.has(key);
        return (
          <tr key={key}>
            <td className="border-t px-3 py-2">
              <Checkbox
                aria-label={t('Change {code}, {cell}', {
                  code,
                  cell: t(CONTROL_PATH_TEXTS[cell.controlPath].cell, { name: fn.name }),
                })}
                checked={ticked}
                onCheckedChange={(next) => bulk.tick([cell], next === true)}
              />
            </td>
            <td className={cn(CELL, 'font-semibold whitespace-nowrap')}>
              <MonoId>{code}</MonoId>
            </td>
            <td className={CELL}>
              <FunctionName fn={fn} />
            </td>
            <td className={WHOLE}>{t(CONTROL_PATH_TEXTS[cell.controlPath].toggle)}</td>
            <td className={WHOLE}>
              <SpecValueText value={cell.seen} />
            </td>
            <td className={WHOLE}>
              {ticked ? (
                <span className="flex items-center gap-2">
                  <ArrowRight aria-hidden className="size-4 flex-none text-muted-foreground" />
                  <SpecValueText value={cell.value} strong />
                </span>
              ) : (
                <span className="text-muted-foreground">{t('Not changed')}</span>
              )}
            </td>
          </tr>
        );
      })}
      {cells.length > shown && (
        <tr>
          <td colSpan={6} className={cn(CELL, 'text-center')}>
            <Button variant="ghost" size="sm" onClick={() => setShown((n) => n + CHUNK)}>
              {t('Show more ({n} left)', { n: cells.length - shown })}
            </Button>
          </td>
        </tr>
      )}
    </tbody>
  );
}
