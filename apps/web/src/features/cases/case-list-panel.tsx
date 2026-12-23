'use client';

import type { CaseFacetsDTO, Paged, SectionTreeDTO, SuiteDTO, TestCaseDTO } from '@tmt/shared';
import { TextSearch } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert } from '@/components/common/error-alert';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { BulkActionsBar } from './bulk-actions-bar';
import { useCaseColumns } from './case-columns';
import { CaseTable, type TableSelection } from './case-table';
import { CaseToolbar } from './case-toolbar';
import { LoadingOverlay } from '@/components/common/list-controls';
import { PagingFooter } from '@/components/common/paging-footer';
import { ViewOptionsMenu } from '@/components/common/view-options-menu';
import { useT } from '@/lib/i18n';
import type { CasesUrlPatch, CasesUrlState } from './use-cases-url-state';

interface CaseListPanelProps {
  suite: SuiteDTO;
  tree: SectionTreeDTO | undefined;
  url: CasesUrlState;
  onFilter: (patch: CasesUrlPatch) => void;
  /** Clears search and filters (keeps the page size). */
  onClearAll: () => void;
  /** Value counts of the filter menus. */
  counts: CaseFacetsDTO | undefined;
  /** "Rows per page" choices from the server. */
  sizes: readonly number[];
  cases: {
    data?: Paged<TestCaseDTO>;
    isPending: boolean;
    isFetching: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  showSection: boolean;
  onOpen: (tc: TestCaseDTO) => void;
  /** Present when bulk actions are allowed. */
  selection?: { ids: ReadonlySet<number>; set: (ids: ReadonlySet<number>) => void };
  /** Controls in front of the search box. */
  leading?: React.ReactNode;
}

/** Toolbar, bulk actions, case table and paging of the library. */
export function CaseListPanel({
  suite,
  tree,
  url,
  onFilter,
  onClearAll,
  counts,
  sizes,
  cases,
  showSection,
  onOpen,
  selection,
  leading,
}: CaseListPanelProps) {
  const t = useT();
  const page = cases.data;
  const items = page?.items ?? [];
  const total = page?.total ?? 0;
  // The server decides the page size and reports it with every page.
  const fields = useMemo(() => suite.fieldDefs.filter((f) => f.showInTable), [suite.fieldDefs]);
  const columns = useCaseColumns(fields, { cases: items, selectable: Boolean(selection) });
  const filtered = Boolean(
    url.q ||
    url.types.length > 0 ||
    url.statuses.length > 0 ||
    url.priority.length > 0 ||
    url.owners.length > 0 ||
    url.tag,
  );

  const tableSelection: TableSelection | undefined = selection && {
    ids: selection.ids,
    toggle: (id) => {
      const next = new Set(selection.ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      selection.set(next);
    },
    setAll: (ids, on) => {
      const next = new Set(selection.ids);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      selection.set(next);
    },
  };

  return (
    <Card className="min-w-0 gap-0 py-0">
      <CaseToolbar
        leading={leading}
        url={url}
        counts={counts}
        onChange={onFilter}
        onClearAll={onClearAll}
        view={
          // Stays at the right when the bar wraps to a second line.
          <div className="ml-auto">
            <ViewOptionsMenu {...columns.menu} />
          </div>
        }
        below={
          <>
            <p className="text-[13px] font-medium text-muted-foreground" aria-live="polite">
              {page ? pluralize(total, 'case') : ''}
            </p>
            {selection && selection.ids.size > 0 && (
              <BulkActionsBar
                suiteId={suite.id}
                tree={tree}
                ids={[...selection.ids]}
                onDone={() => selection.set(new Set())}
              />
            )}
          </>
        }
      />
      <div className="relative border-t">
        <LoadingOverlay visible={cases.isFetching && !cases.isPending} />
        {cases.isPending ? (
          <p className="p-4 text-sm text-muted-foreground">{t('Loading test cases…')}</p>
        ) : cases.error ? (
          <div className="p-4">
            <ErrorAlert error={cases.error} onRetry={() => void cases.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            compact
            icon={<TextSearch className="size-6" strokeWidth={1.6} />}
            title={filtered ? t('No test cases match') : t('No test cases here yet')}
            description={
              filtered
                ? t('Change the search or filters.')
                : t('Create a case, pick another section, or import the suite from Excel.')
            }
          />
        ) : (
          <CaseTable
            cases={items}
            fields={fields}
            layout={columns.layout}
            showSection={showSection}
            activeId={url.caseId}
            onOpen={onOpen}
            selection={tableSelection}
            sort={url.sort ? { by: url.sort, dir: url.dir } : null}
            onSort={(next) => onFilter({ sort: next.by, dir: next.dir })}
          />
        )}
      </div>
      {page && total > 0 && (
        <PagingFooter
          page={url.page}
          pageSize={page.pageSize}
          total={total}
          noun="case"
          sizes={sizes}
          onPage={(p) => onFilter({ page: p })}
          onPageSize={(size) => onFilter({ size })}
        />
      )}
    </Card>
  );
}
