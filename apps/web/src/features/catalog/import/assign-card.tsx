'use client';

import { catalogCodeKey, type CatalogImportPreviewDTO, type CatalogSetLabel } from '@tmt/shared';
import { Info } from 'lucide-react';
import { useRef, useState } from 'react';
import { BulkBarButton } from '@/components/common/bulk-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { AddValue } from '../add-value';
import {
  ASSIGN_VIEWS,
  fillClass,
  matchesModel,
  rowKey,
  viewOf,
  type AssignRow,
  type AssignView,
} from './assign-model';
import { AssignRowView } from './assign-row';
import { ClassSelect } from './class-select';
import { EMPTY_IDS_ANSWER } from './import-answers';
import { idsAnswerOf, questionId } from './import-questions';
import { idsEntry, labelView } from './ids-view';
import { SetLabelChoice } from './set-label-choice';
import type { CatalogImportWork } from './use-catalog-import';
import type { ImportSizes } from './use-import-sizes';

export const ASSIGN_VIEW_LABELS: Record<AssignView, string> = {
  all: 'All',
  open: 'Still open|choice',
  chosen: 'Chosen',
  none: 'No IDs in the file',
};

/** One class for each model whose IDs do not say where they belong (picture 11b). */
export function AssignCard({
  rows,
  work,
  preview,
  sizes,
}: {
  rows: readonly AssignRow[];
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
  sizes: ImportSizes;
}) {
  const t = useT();
  const { answers, answer } = work;
  const isOpen = (code: string) => work.open.has(questionId('ids', code));
  const [search, setSearch] = useState('');
  /** `keys`: the rows of a view when it was opened, so a row does not leave when it is answered. */
  const [view, setView] = useState<{ id: AssignView; keys: ReadonlySet<string> }>({
    id: 'all',
    keys: new Set(),
  });
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const tickAll = useRef<HTMLButtonElement>(null);

  const inView = (row: AssignRow, id: AssignView) => id === 'all' || viewOf(row, isOpen) === id;
  const shown = rows.filter(
    (row) => matchesModel(row, search) && (view.keys.has(rowKey(row)) || inView(row, view.id)),
  );
  const questions = rows.flatMap((r) => r.question ?? []);
  const chosen = questions.filter((q) => ticked.has(catalogCodeKey(q.code)));

  const tick = (keys: readonly string[], on: boolean) =>
    setTicked((before) => {
      const next = new Set(before);
      for (const key of keys) {
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  const tickable = shown.filter((r) => r.question).map(rowKey);
  const allTicked = tickable.length > 0 && tickable.every((key) => ticked.has(key));

  const free = questions.map((q) => labelView(q, idsAnswerOf(answers, q), undefined));
  const labels = new Set(free.filter((l) => !l.fixed).map((l) => l.label));
  const labelForAll = labels.size === 1 ? [...labels][0]! : null;
  const setLabelForAll = (label: CatalogSetLabel) =>
    answer(
      'ids',
      Object.assign(
        {},
        ...questions
          .filter((_, i) => !free[i]!.fixed)
          .map((q) => idsEntry(q, { ...(idsAnswerOf(answers, q) ?? EMPTY_IDS_ANSWER), label })),
      ),
    );

  return (
    <section aria-label={t('Class for each model')}>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <SearchInput
            className="w-52"
            placeholder={t('Search model…')}
            aria-label={t('Search model…')}
            value={search}
            onValueChange={setSearch}
            onClear={() => setSearch('')}
          />
          <QuickViews
            label="Which models"
            active={view.id}
            onSelect={(id) => {
              const next = id as AssignView;
              setView({
                id: next,
                keys: new Set(rows.filter((r) => inView(r, next)).map(rowKey)),
              });
            }}
            views={ASSIGN_VIEWS.map((id) => ({
              id,
              label: ASSIGN_VIEW_LABELS[id],
              count: rows.filter((r) => inView(r, id)).length,
            }))}
          />
          <span className="flex-1" />
          <AddValue
            label="Class that is not in the list"
            fieldLabel="New class (size)"
            inputMode="numeric"
            hint="The import adds it to the list when you confirm."
            onAdd={sizes.add}
          />
          {labels.size > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span aria-hidden>{t('Label for all')}</span>
              <SetLabelChoice
                name={t('Label for all')}
                value={labelForAll}
                onChange={setLabelForAll}
              />
            </div>
          )}
        </div>
        {chosen.length > 0 && (
          <TickedBar
            count={chosen.length}
            hidden={chosen.filter((q) => !tickable.includes(catalogCodeKey(q.code))).length}
            sizes={sizes}
            onFill={(size) =>
              answer('ids', fillClass(chosen, answers, { size, isNew: sizes.isNew(size) }))
            }
            onLeaveOut={() =>
              answer(
                'ids',
                Object.assign(
                  {},
                  ...chosen.map((q) => idsEntry(q, { ...EMPTY_IDS_ANSWER, action: 'leave_out' })),
                ),
              )
            }
            onClear={() => {
              setTicked(new Set());
              // The bar goes away with its button.
              tickAll.current?.focus();
            }}
          />
        )}
        <Table
          containerClassName="lg:max-h-[max(360px,calc(100dvh-340px))] lg:scroll-pt-10"
          className="min-w-[940px] max-[1399px]:[&_td]:px-2 max-[1399px]:[&_th]:px-2 max-[1399px]:[&_td:first-child]:pl-5 max-[1399px]:[&_th:first-child]:pl-5"
        >
          <TableHeader className="lg:sticky lg:top-0 lg:z-[1]">
            <TableRow className={HEAD_ROW}>
              <TableHead className={cn(TH, 'w-12 pl-5')}>
                <Checkbox
                  ref={tickAll}
                  aria-label={t('Tick all shown models')}
                  checked={allTicked}
                  disabled={tickable.length === 0}
                  onCheckedChange={(on) => tick(tickable, on === true)}
                />
              </TableHead>
              <TableHead className={TH}>{t('Model')}</TableHead>
              <TableHead className={TH}>{t('Market')}</TableHead>
              <TableHead className={TH}>{t('Gen')}</TableHead>
              <TableHead className={TH}>{t('SW indoor')}</TableHead>
              <TableHead className={TH}>{t('EEPROM indoor')}</TableHead>
              <TableHead className={TH}>{t('Class')}</TableHead>
              <TableHead className={TH}>{t('Label')}</TableHead>
              <TableHead className={cn(TH, 'pr-5')}>{t('Status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row) => (
              <AssignRowView
                key={rowKey(row)}
                row={row}
                preview={preview}
                answer={row.question && idsAnswerOf(answers, row.question)}
                open={isOpen(row.model.code)}
                sizes={sizes}
                ticked={ticked.has(rowKey(row))}
                onTick={(on) => tick([rowKey(row)], on)}
                onChange={(next) => row.question && answer('ids', idsEntry(row.question, next))}
              />
            ))}
          </TableBody>
        </Table>
        {shown.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            {t('No models match')}
          </p>
        )}
      </Card>
      <p className="mt-3 flex items-start gap-2.5 px-1 text-[13px] text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 flex-none" />
        {t(
          'Only indoor IDs are in the file. “Leave the IDs out” still adds the model with its spec. You can record the IDs later. The label can be changed in each row.',
        )}
      </p>
    </section>
  );
}

/** What can be done with the ticked models at once. */
function TickedBar({
  count,
  hidden,
  sizes,
  onFill,
  onLeaveOut,
  onClear,
}: {
  count: number;
  /** Ticked models that the search or the view does not show. */
  hidden: number;
  sizes: ImportSizes;
  onFill: (size: number) => void;
  onLeaveOut: () => void;
  onClear: () => void;
}) {
  const t = useT();
  const [size, setSize] = useState<number | null>(null);
  return (
    <div
      role="region"
      aria-label={t('Ticked models')}
      className="flex flex-wrap items-center gap-2.5 border-t border-[#c5d2f6] bg-accent px-5 py-2.5 text-sm text-accent-foreground"
    >
      <b className="font-semibold">
        {t('{models} ticked', { models: pluralize(count, 'model') })}
        {hidden > 0 && ` ${t('({n} not shown)', { n: hidden })}`}
      </b>
      <span aria-hidden>{t('Class for all of them')}</span>
      <ClassSelect
        aria-label={t('Class for all of them')}
        className="w-40 bg-card text-foreground"
        question={null}
        sizes={sizes.options}
        size={size}
        onSize={setSize}
      />
      <BulkBarButton
        className="h-8"
        disabled={size === null}
        onClick={() => size !== null && onFill(size)}
      >
        {t('Fill in')}
      </BulkBarButton>
      <BulkBarButton className="h-8" onClick={onLeaveOut}>
        {t('Leave the IDs out')}
      </BulkBarButton>
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="font-semibold hover:bg-card/60"
        onClick={onClear}
      >
        {t('Clear')}
      </Button>
    </div>
  );
}
