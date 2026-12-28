import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CATALOG_ID_PLACES,
  type ApproveCatalogProposalInput,
  type CatalogIds,
  type CatalogProposalCountDTO,
  type CatalogProposalDetailDTO,
  type CatalogProposalDTO,
  type CatalogProposalListDTO,
  type CreateCatalogProposalInput,
  type ListCatalogProposalsQuery,
  type RejectCatalogProposalInput,
  type WithdrawCatalogProposalInput,
} from '@tmt/shared';
import { useCatalogMutation } from './catalog';
import { api } from './client';
import { qk } from './keys';
import { useOptions } from './options';

/** Requests to change the SW/EEPROM IDs of a class; a lead or manager decides on them. */

const MS_PER_SECOND = 1000;
const LIST = '/catalog/proposals';
const pathOf = (proposalId: number) => `${LIST}/${proposalId}`;

export type CatalogProposalListParams = Partial<ListCatalogProposalsQuery>;

/** A page of requests with the number in each view. Undefined `params` = not known yet. */
export function useCatalogProposals(params: CatalogProposalListParams | undefined) {
  return useQuery({
    queryKey: qk.catalogProposalList(params ?? {}),
    queryFn: () => api.get<CatalogProposalListDTO>(LIST, { ...params }),
    placeholderData: keepPreviousData,
    enabled: params !== undefined,
  });
}

/** All four, also the empty ones: the query of `api.get` leaves empty values out. */
const idsQuery = (ids: CatalogIds) =>
  `?${new URLSearchParams(CATALOG_ID_PLACES.map((place) => [place, ids[place]])).toString()}`;

/** One request with what is recorded now; `ids` = others than those it asks for. */
export function useCatalogProposal(proposalId: number, ids: CatalogIds | null = null) {
  return useQuery({
    queryKey: qk.catalogProposal(proposalId, ids),
    queryFn: () =>
      api.get<CatalogProposalDetailDTO>(`${pathOf(proposalId)}${ids ? idsQuery(ids) : ''}`),
  });
}

/** How many requests wait, for the menu; only for people who may decide. */
export function useWaitingProposalCount(enabled: boolean) {
  const pollSeconds = useOptions().data?.notificationPollSeconds;
  return useQuery({
    queryKey: qk.catalogProposalCount,
    queryFn: () => api.get<CatalogProposalCountDTO>(`${LIST}/count`),
    enabled: enabled && pollSeconds !== undefined,
    refetchInterval: pollSeconds === undefined ? false : pollSeconds * MS_PER_SECOND,
  });
}

export function useCreateCatalogProposal() {
  return useCatalogMutation((body: CreateCatalogProposalInput) =>
    api.post<CatalogProposalDTO>(LIST, body),
  );
}

export function useWithdrawCatalogProposal() {
  return useCatalogMutation(({ id, body }: { id: number; body: WithdrawCatalogProposalInput }) =>
    api.post<CatalogProposalDTO>(`${pathOf(id)}/withdraw`, body),
  );
}

export function useApproveCatalogProposal() {
  return useCatalogMutation(({ id, body }: { id: number; body: ApproveCatalogProposalInput }) =>
    api.post<CatalogProposalDTO>(`${pathOf(id)}/approve`, body),
  );
}

export function useRejectCatalogProposal() {
  return useCatalogMutation(({ id, body }: { id: number; body: RejectCatalogProposalInput }) =>
    api.post<CatalogProposalDTO>(`${pathOf(id)}/reject`, body),
  );
}
