'use client';

import type { CatalogProposalDTO, CatalogProposalKind, CatalogProposalListDTO } from '@tmt/shared';
import { Info, Stamp } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { FilterBar } from '@/components/common/filter-bar';
import { LoadingOverlay, SearchInput } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { PagingFooter, pageSizeOf } from '@/components/common/paging-footer';
import { QuickViews } from '@/components/common/quick-views';
import { ValueMenu } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT, type TFunction } from '@/lib/i18n';
import { CATALOG_PROPOSAL_KIND_LABELS } from '@/lib/labels';
import { useCatalogProposal, useCatalogProposals } from '@/services/catalog-proposals';
import { useOptions } from '@/services/options';
import { useCanEditCatalog } from '../use-catalog-rights';
import { useApprovalsUrlState, type ApprovalsUrlState, type ApprovalsView } from './approvals-url';
import { OpenedProposal } from './opened-proposal';
import { PROPOSAL_COLUMNS, ProposalRow, ProposalsHead } from './proposal-row';
import type { AskFirst } from './use-decision';
import { WithdrawDialog } from './withdraw-dialog';

const VIEWS: Record<ApprovalsView, { label: string; empty: (t: TFunction) => string }> = {
  waiting: { label: 'Waiting for approval', empty: (t) => t('No request waits') },
  decided: { label: 'Decided', empty: (t) => t('No request was decided yet') },
  mine: { label: 'My proposals', empty: (t) => t('You have sent no request yet') },
};

/** Route `/catalog/approvals?view=&q=&kind=&page=&size=&proposal=` (pictures 9 and 9b). */
export function ApprovalsPage() {
  const options = useOptions().data;
  const kinds = options?.values.catalogProposalKinds ?? [];
  const state = useApprovalsUrlState(kinds);
  const { view, kind, page, q } = state;
  const sizes = options?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(state.size, sizes, options?.paging.listDefaultPageSize ?? 0);
  const query = useCatalogProposals(
    options && {
      ...(view === 'mine' ? { mine: true } : { status: view }),
      q: q || undefined,
      kind: kind ?? undefined,
      page,
      pageSize,
    },
  );
  const list = query.data;

  // The last request of a page was decided, or the address names a page there is not.
  const pages =
    list && !query.isPlaceholderData ? Math.max(1, Math.ceil(list.total / pageSize)) : null;
  const goToLast = useEffectEvent((last: number) => state.setPage(last));
  useEffect(() => {
    if (pages !== null && page > pages) goToLast(pages);
  }, [pages, page]);

  return (
    <>
      <PageHeader
        title="Model data approvals"
        help="catalog-approvals"
        subtitle={
          view === 'mine'
            ? 'A lead or manager decides. You can withdraw your own request while it waits.'
            : 'Model data that testers want to change.'
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <ApprovalsFilterBar state={state} kinds={kinds} counts={list?.counts} />
        <ProposalTable state={state} query={query} />
        {list && list.total > 0 && (
          <PagingFooter
            page={page}
            pageSize={pageSize}
            total={list.total}
            noun="request"
            sizes={sizes}
            onPage={state.setPage}
            onPageSize={state.setSize}
          />
        )}
        {view === 'mine' && <ProposeHint />}
      </Card>
    </>
  );
}

function ProposeHint() {
  const t = useT();
  return (
    <p className="flex items-center gap-2.5 border-t px-5 py-3 text-[13px] text-muted-foreground">
      <Info aria-hidden className="size-4 flex-none" />
      {t('To propose something new, open the class on its model page, or the unit in a run.')}
    </p>
  );
}

function ApprovalsFilterBar({
  state,
  kinds,
  counts,
}: {
  state: ApprovalsUrlState;
  kinds: readonly CatalogProposalKind[];
  counts: CatalogProposalListDTO['counts'] | undefined;
}) {
  const t = useT();
  const { search, kind } = state;
  const maxLength = useOptions().data?.limits.catalog.maxSearch;
  return (
    <FilterBar
      search={
        <SearchInput
          className="w-full sm:w-64"
          aria-label={t('Search model or class code')}
          placeholder={t('Search model or class code…')}
          maxLength={maxLength}
          value={search.text}
          onValueChange={search.set}
          onClear={search.clear}
        />
      }
      quick={
        <QuickViews
          label="Quick views"
          active={state.view}
          onSelect={(id) => state.setView(id as ApprovalsView)}
          views={state.views.map((id) => ({ id, label: VIEWS[id].label, count: counts?.[id] }))}
        />
      }
      onClearAll={() => state.setKind(null)}
      filters={[
        {
          id: 'kind',
          label: 'Type|change',
          chip: kind && CATALOG_PROPOSAL_KIND_LABELS[kind],
          onRemove: () => state.setKind(null),
          menu: (
            <ValueMenu
              name="Type|change"
              single
              options={kinds.map((value) => ({
                value,
                label: CATALOG_PROPOSAL_KIND_LABELS[value],
              }))}
              selected={kind ? [kind] : []}
              onChange={([value]) => state.setKind(kinds.find((k) => k === value) ?? null)}
            />
          ),
        },
      ]}
    />
  );
}

/** Where the opened request stood in its list; one opened by a link stands above the list. */
interface Place {
  id: number;
  list: string;
  index: number;
}

function ProposalTable({
  state,
  query,
}: {
  state: ApprovalsUrlState;
  query: ReturnType<typeof useCatalogProposals>;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const { view, proposalId, openProposal } = state;
  const mine = view === 'mine';
  const [place, setPlace] = useState<Place | null>(null);
  const askRef = useRef<AskFirst | null>(null);
  const withdrawing = useModalTarget<CatalogProposalDTO>();
  /** The row whose button was pressed: it is drawn anew in its other state, and gets the focus. */
  const pressed = useRef<{ id: number; opened: boolean } | null>(null);
  const items = query.data?.items ?? [];
  const list = [view, state.q, state.kind, state.page].join(' ');

  const open = (id: number | null) => {
    const go = () => {
      if (id !== null) {
        setPlace({ id, list, index: items.findIndex((p) => p.id === id) });
        pressed.current = { id, opened: true };
      } else if (proposalId !== null) pressed.current = { id: proposalId, opened: false };
      openProposal(id);
    };
    if (askRef.current) askRef.current(go);
    else go();
  };
  const takeFocus = (id: number, opened: boolean) => (toggle: HTMLElement | null) => {
    if (!toggle || pressed.current?.id !== id || pressed.current.opened !== opened) return;
    pressed.current = null;
    toggle.focus();
  };
  // A decided request is not in the list any more when it closes: then the page gets the focus, and a
  // row that comes back later does not take it.
  useEffect(() => {
    if (pressed.current?.opened === false)
      document.querySelector('main')?.focus({ preventScroll: true });
    pressed.current = null;
  }, [proposalId]);
  const row = (proposal: CatalogProposalDTO, opened: boolean) => (
    <ProposalRow
      proposal={proposal}
      mine={mine}
      canEdit={canEdit}
      opened={opened}
      toggleRef={takeFocus(proposal.id, opened)}
      onToggle={() => open(opened ? null : proposal.id)}
      onWithdraw={() => withdrawing.open(proposal)}
    />
  );
  const closed = items.filter((p) => p.id !== proposalId);
  const index = place && place.id === proposalId && place.list === list ? place.index : 0;
  const closedRows = closed.map((p) => <Fragment key={p.id}>{row(p, false)}</Fragment>);
  const rows =
    proposalId === null
      ? closedRows
      : [
          ...closedRows.slice(0, index),
          <Fragment key={proposalId}>
            <OpenedRows
              id={proposalId}
              listed={items.find((p) => p.id === proposalId)}
              row={row}
              askRef={askRef}
              onClose={() => open(null)}
            />
          </Fragment>,
          ...closedRows.slice(index),
        ];

  return (
    <div className="relative border-t">
      <LoadingOverlay visible={query.isPlaceholderData} />
      {(rows.length > 0 || query.isPending) && (
        <Table className="min-w-[960px] table-fixed">
          <ProposalsHead mine={mine} />
          <TableBody>{rows}</TableBody>
        </Table>
      )}
      {query.isError ? (
        <div className="p-4">
          <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
        </div>
      ) : query.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        items.length === 0 && (
          <EmptyState
            compact={proposalId !== null}
            icon={<Stamp className="size-6" strokeWidth={1.6} />}
            title={state.q || state.kind ? t('No request matches') : VIEWS[view].empty(t)}
          />
        )
      )}
      {withdrawing.opened && withdrawing.target && (
        <WithdrawDialog
          key={withdrawing.key}
          proposal={withdrawing.target}
          onClose={withdrawing.close}
        />
      )}
    </div>
  );
}

/** The opened request, loaded by its id: it may be of another view or page than the list. */
function OpenedRows({
  id,
  listed,
  row,
  askRef,
  onClose,
}: {
  id: number;
  /** The same request in the list, until its own record is there. */
  listed: CatalogProposalDTO | undefined;
  row: (proposal: CatalogProposalDTO, opened: boolean) => ReactNode;
  askRef: RefObject<AskFirst | null>;
  onClose: () => void;
}) {
  const query = useCatalogProposal(id);
  const proposal = query.data ?? listed;
  return (
    <>
      {proposal && row(proposal, true)}
      <TableRow className="bg-accent/30 hover:bg-accent/30">
        <TableCell colSpan={PROPOSAL_COLUMNS} className="px-4! pt-0 pb-3.5 whitespace-normal">
          {!proposal && query.isError ? (
            <MissingRequest error={query.error} onClose={onClose} />
          ) : (
            <OpenedProposal proposalId={id} askRef={askRef} />
          )}
        </TableCell>
      </TableRow>
    </>
  );
}

function MissingRequest({ error, onClose }: { error: unknown; onClose: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col items-start gap-3 pt-3.5">
      <ErrorAlert title={t('Could not open the request')} error={error} />
      <Button size="sm" variant="outline" onClick={onClose}>
        {t('Close')}
      </Button>
    </div>
  );
}
