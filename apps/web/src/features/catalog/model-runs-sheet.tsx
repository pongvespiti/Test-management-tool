'use client';

import type { CatalogModelDetailDTO, CatalogModelRunDTO, Paged } from '@tmt/shared';
import { useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SearchInput } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import { PagingFooter, pageSizeOf } from '@/components/common/paging-footer';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { UnitPill } from '@/features/runs/unit/unit-pill';
import { useDebouncedValue } from '@/hooks/use-debounce';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogModelRuns } from '@/services/catalog-tests';
import { useOptions } from '@/services/options';
import { RunCode } from './approvals/proposal-parts';

/** The side panel behind "Used in 7 runs": every run that names a class of the model. */
export function ModelRunsSheet({
  model,
  onClose,
}: {
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const options = useOptions().data;
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number | null>(null);
  const search = useDebouncedValue(q.trim());
  const sizes = options?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(size, sizes, options?.paging.listDefaultPageSize ?? 0);
  const query = useCatalogModelRuns(
    model.id,
    options && { page, pageSize, ...(search && { q: search }) },
  );
  const find = (text: string) => {
    setQ(text);
    setPage(1);
  };
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[36rem]">
        <div className="px-6 pt-5 pr-12 pb-4">
          <SheetTitle className="text-lg">{t('Runs of {model}', { model: model.code })}</SheetTitle>
          <SheetDescription>
            {t('Every run that names a class of this model, tested or not.')}
          </SheetDescription>
          <SearchInput
            className="mt-3"
            aria-label={t('Search run, class or plan')}
            placeholder={t('Search run, class or plan…')}
            maxLength={options?.limits.catalog.maxSearch}
            value={q}
            onValueChange={find}
            onClear={() => find('')}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-t">
          <QueryState query={query}>{query.data && <Runs list={query.data} />}</QueryState>
        </div>
        {query.data && query.data.total > 0 && (
          <PagingFooter
            page={page}
            pageSize={pageSize}
            total={query.data.total}
            noun="run"
            sizes={sizes}
            onPage={setPage}
            onPageSize={(next) => {
              setSize(next);
              setPage(1);
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Runs({ list }: { list: Paged<CatalogModelRunDTO> }) {
  const t = useT();
  if (list.total === 0) return <EmptyState compact title={t('No runs match')} />;
  return (
    <ul aria-label={t('Test runs')} className="divide-y">
      {list.items.map((run) => (
        <li
          key={run.evidenceNo}
          className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-6 py-3 text-sm"
        >
          <div className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2.5">
              <RunCode evidence={run} />
              <MonoId className="font-normal">{run.classCode}</MonoId>
            </span>
            <span className="block text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
              {/* A person of another project knows the run by its evidence number only. */}
              {run.place ? `${run.place.projectKey} · ${run.place.planDocNo}` : run.evidenceNo}
            </span>
          </div>
          <div className="flex flex-none flex-col items-end gap-1">
            <UnitPill state={run.state} />
            <span className="text-[13px] text-muted-foreground">
              {run.testedOn
                ? t('Tested on {date}', { date: formatDate(run.testedOn) })
                : t('No test date')}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
