'use client';

import type { CatalogProposalDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { RichText } from '@/components/common/rich-text';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ProposedIds, RunCode, senderText } from '../approvals/proposal-parts';
import { ProposalStatusPill } from '../approvals/proposal-status-pill';
import { SetLabelPill } from '../set-label-pill';

/** A request that waits, in one line (picture 3): its IDs, the run, the sender and `actions`. */
export function WaitingRequest({
  proposal,
  actions,
}: {
  proposal: CatalogProposalDTO;
  actions?: ReactNode;
}) {
  const t = useT();
  const { status, evidence, kind, label } = proposal;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
      <ProposalStatusPill status={status} />
      <ProposedIds proposal={proposal} />
      <span className="text-muted-foreground">
        <RichText text="Read in {run}" values={{ run: <RunCode evidence={evidence} /> }} />
      </span>
      {kind === 'new_configuration' && <SetLabelPill label={label} />}
      <span className="ml-auto flex flex-wrap items-center gap-3 text-muted-foreground">
        {t('{name}, {date}', {
          name: senderText(proposal, t),
          date: formatDate(proposal.createdAt),
        })}
        {actions}
      </span>
    </div>
  );
}
