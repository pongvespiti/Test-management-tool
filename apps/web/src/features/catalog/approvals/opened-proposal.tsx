'use client';

import type { CatalogProposalDetailDTO } from '@tmt/shared';
import { useState, type ReactNode, type RefObject } from 'react';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useCatalogProposal } from '@/services/catalog-proposals';
import { typedIds } from '../set-form-model';
import { useCanEditCatalog } from '../use-catalog-rights';
import { ApprovalEffect } from './approval-effect';
import { DecisionForm } from './decision-form';
import { decisionEffect, decisionValues, kindOf, startsTooEarly } from './decision-model';
import { RequestDetails } from './evidence-details';
import { ProposalResult } from './proposal-result';
import { useDecision, type AskFirst } from './use-decision';

/** The opened request (picture 9): what was sent, what an approval does, and the decision. */
export function OpenedProposal({
  proposalId,
  askRef,
}: {
  proposalId: number;
  askRef: RefObject<AskFirst | null>;
}) {
  const canEdit = useCanEditCatalog();
  const query = useCatalogProposal(proposalId);
  const [decided, setDecided] = useState<{ mine: boolean } | null>(null);
  // A record from the cache is only good when it was just checked: the decision counts for it.
  const [seen, setSeen] = useState<CatalogProposalDetailDTO | null>(null);
  if (!seen && query.data && !query.isFetching && !query.isError) setSeen(query.data);

  const newest = query.data ?? seen;
  if (!seen || !newest)
    return query.isError ? (
      <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
    ) : (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  if (newest.status !== 'waiting')
    return (
      <Parts>
        <RequestDetails proposal={newest} />
        <ProposalResult
          proposal={newest}
          focus={decided !== null}
          notSaved={decided?.mine === false}
        />
      </Parts>
    );
  return canEdit ? (
    <WaitingDecision opened={seen} askRef={askRef} onDecided={(mine) => setDecided({ mine })} />
  ) : (
    <WaitingToRead proposal={newest} />
  );
}

function WaitingDecision({
  opened,
  askRef,
  onDecided,
}: {
  opened: CatalogProposalDetailDTO;
  askRef: RefObject<AskFirst | null>;
  onDecided: (mine: boolean) => void;
}) {
  const t = useT();
  const decision = useDecision({ opened, askRef, onDecided });
  const { effect, seen, tooEarly, isRetired } = decision;
  return (
    <Parts>
      <RequestDetails proposal={seen} />
      <>
        <h3 className="text-sm font-semibold">{t('If you approve')}</h3>
        <ApprovalEffect
          effect={effect}
          ids={typedIds(decision.values)}
          seen={seen}
          tooEarly={tooEarly}
          isRetired={isRetired}
        />
      </>
      <DecisionForm decision={decision} />
    </Parts>
  );
}

/** For people who do not decide: the same without the form. */
function WaitingToRead({ proposal }: { proposal: CatalogProposalDetailDTO }) {
  const t = useT();
  const kind = kindOf(proposal);
  const values = decisionValues(proposal, kind);
  const effect = decisionEffect(proposal, kind, values, proposal.existingSet);
  return (
    <Parts>
      <RequestDetails proposal={proposal} />
      <>
        <h3 className="text-sm font-semibold">{t('If it is approved')}</h3>
        <ApprovalEffect
          effect={effect}
          ids={typedIds(values)}
          seen={proposal}
          tooEarly={startsTooEarly(proposal, effect)}
          isRetired={proposal.class.retired && effect.step === 'record'}
        />
      </>
    </Parts>
  );
}

/** Two or three parts beside each other, under each other on a small screen. */
function Parts({ children }: { children: ReactNode[] }) {
  return (
    <div
      className={cn(
        'grid divide-y rounded-xl border bg-card whitespace-normal lg:divide-x lg:divide-y-0',
        children.length === 3
          ? 'lg:grid-cols-[minmax(0,1.32fr)_minmax(0,0.92fr)_minmax(0,1.41fr)]'
          : 'lg:grid-cols-2',
      )}
    >
      {children.map((part, i) => (
        <div key={i} className="flex min-w-0 flex-col gap-3 p-4">
          {part}
        </div>
      ))}
    </div>
  );
}
