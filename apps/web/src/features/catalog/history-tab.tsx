'use client';

import {
  appSupportHistoryWords,
  catalogHistoryOfView,
  groupCatalogHistory,
  type CatalogModelDetailDTO,
} from '@tmt/shared';
import { History } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { FilterBar } from '@/components/common/filter-bar';
import { QuickViews } from '@/components/common/quick-views';
import { ValueMenu } from '@/components/common/value-menu';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch } from '@/hooks/use-url-text-param';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useCatalogHistory } from '@/services/catalog';
import { reviewOf } from './change-points/review-history';
import { OperationRows, ReviewRows } from './history-rows';
import { historyViewCounts } from './history-views';

/**
 * Every change of a model and its classes, newest first; what was saved together is one row.
 * `?view=` leaves only one kind of change (`CATALOG_HISTORY_VIEWS`), `?class=` those of one class.
 */
export function HistoryTab({ model }: { model: CatalogModelDetailDTO }) {
  const t = useT();
  const query = useCatalogHistory({ modelId: model.id });
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const cls = model.classes.find((c) => String(c.id) === params.get('class'));
  const classId = cls?.id;
  const entries = useMemo(
    () => (query.data ?? []).filter((e) => classId === undefined || e.classId === classId),
    [query.data, classId],
  );
  const views = useMemo(() => historyViewCounts(entries), [entries]);
  // An unknown view, and one without a change, is All.
  const view = views.find(({ id }) => id === params.get('view')) ?? views[0]!;
  const groups = useMemo(
    () => groupCatalogHistory(catalogHistoryOfView(entries, view.id)),
    [entries, view.id],
  );
  // From all rows: the oldest one that plans a version is the first plan, whatever is filtered.
  const words = useMemo(() => appSupportHistoryWords(query.data ?? []), [query.data]);
  const filterByClass = (id: string | null) => patch({ class: id });
  return (
    <Card className="gap-0 overflow-hidden py-0">
      {(model.classes.length > 0 || views.length > 1) && (
        <FilterBar
          search={null}
          quick={
            views.length > 1 && (
              <QuickViews
                label="Quick views"
                views={views}
                active={view.id}
                onSelect={(id) => patch({ view: id === 'all' ? null : id })}
              />
            )
          }
          addable={model.classes.length > 0}
          onClearAll={() => filterByClass(null)}
          filters={[
            {
              id: 'class',
              label: 'Class',
              chip: cls ? String(cls.size) : null,
              onRemove: () => filterByClass(null),
              menu: (
                <ValueMenu
                  name="Class"
                  single
                  options={model.classes.map((c) => ({
                    value: String(c.id),
                    label: `${c.size} (${c.code})`,
                  }))}
                  selected={cls ? [String(cls.id)] : []}
                  onChange={([id]) => filterByClass(id ?? null)}
                />
              ),
            },
          ]}
        />
      )}
      <QueryState query={query}>
        {groups.length === 0 ? (
          <EmptyState
            compact
            icon={<History className="size-6" strokeWidth={1.6} />}
            title={t('No changes yet')}
          />
        ) : (
          <>
            {/* Fixed layout: a long note must not take the room of the value beside it. */}
            <Table className="min-w-[940px] table-fixed">
              <TableHeader>
                <TableRow className={HEAD_ROW}>
                  <TableHead className={cn(TH, 'w-[176px] pl-5')}>{t('Date and person')}</TableHead>
                  <TableHead className={cn(TH, 'w-[17%]')}>{t('What')}</TableHead>
                  <TableHead className={TH}>{t('Before')}</TableHead>
                  <TableHead className={TH}>{t('After')}</TableHead>
                  <TableHead className={cn(TH, 'w-[190px] pr-5')}>
                    {t('Reason or source')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const review = reviewOf(group);
                  return review ? (
                    <ReviewRows key={group.operationId} group={group} review={review} />
                  ) : (
                    <OperationRows key={group.operationId} group={group} words={words} />
                  );
                })}
              </TableBody>
            </Table>
            <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">
              {t('{changes}, newest first', {
                changes: pluralize(view.count, 'change'),
              })}
            </p>
          </>
        )}
      </QueryState>
    </Card>
  );
}
