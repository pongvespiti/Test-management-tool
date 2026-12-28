'use client';

import type { CatalogProposalKind } from '@tmt/shared';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import { toId } from '@/lib/forms';
import { useCanEditCatalog, useCanProposeCatalog } from '../use-catalog-rights';

export type ApprovalsView = 'waiting' | 'decided' | 'mine';

/** The views the person has, the one the page opens on first in `home`. */
export function approvalsViews({ edit, propose }: { edit: boolean; propose: boolean }): {
  home: ApprovalsView;
  views: readonly ApprovalsView[];
} {
  if (!propose) return { home: 'waiting', views: ['waiting', 'decided'] };
  return edit
    ? { home: 'waiting', views: ['waiting', 'decided', 'mine'] }
    : { home: 'mine', views: ['mine', 'waiting', 'decided'] };
}

/** `?view=&q=&kind=&page=&size=&proposal=` of the page; an unknown value counts as not given. */
export function useApprovalsUrlState(kinds: readonly CatalogProposalKind[]) {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const search = useUrlTextParam('q', ['page']);
  const { home, views } = approvalsViews({
    edit: useCanEditCatalog(),
    propose: useCanProposeCatalog(),
  });
  return {
    views,
    view: views.find((v) => v === params.get('view')) ?? home,
    /** What the list is searched for; the box may be ahead of it. */
    q: params.get('q') ?? '',
    search,
    kind: kinds.find((k) => k === params.get('kind')) ?? null,
    page: Math.max(1, toId(params.get('page')) ?? 1),
    size: toId(params.get('size')),
    /** The request that stands open. */
    proposalId: toId(params.get('proposal')),
    setView: (view: ApprovalsView) => patch({ view: view === home ? null : view, page: null }),
    setKind: (kind: CatalogProposalKind | null) => patch({ kind, page: null }),
    setPage: (page: number) => patch({ page: page > 1 ? String(page) : null }),
    setSize: (size: number) => patch({ size: String(size), page: null }),
    openProposal: (id: number | null) => patch({ proposal: id === null ? null : String(id) }),
  };
}

export type ApprovalsUrlState = ReturnType<typeof useApprovalsUrlState>;
