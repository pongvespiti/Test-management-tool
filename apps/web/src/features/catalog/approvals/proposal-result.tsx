'use client';

import type { CatalogProposalDTO } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { CATALOG_PROPOSAL_KIND_LABELS } from '@/lib/labels';
import { ReviewDialog } from '../change-points/review-dialog';
import { focusNotice } from '../focus-notice';
import { ReplacedIds } from '../id-grid';
import { SetLabelPill } from '../set-label-pill';
import { useCanEditCatalog } from '../use-catalog-rights';
import { ProposalAnswer } from './proposal-parts';
import { ProposalStatusPill } from './proposal-status-pill';

/** How a request ended, and what was saved in the end. */
export function ProposalResult({
  proposal,
  focus,
}: {
  proposal: CatalogProposalDTO;
  /** The person has just decided: the form that had the focus is gone. */
  focus: boolean;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const [finalising, setFinalising] = useState(false);
  const { status, decision, label, class: cls } = proposal;
  const approved = decision?.approved;
  /** Asked for Final; a request never changes the label of a set that exists. */
  const staysDevelop = approved?.set.label === 'develop' && label === 'final';
  return (
    <section
      ref={focus ? focusNotice : undefined}
      tabIndex={-1}
      aria-label={t('Result|request')}
      className="flex flex-col items-start gap-2.5 outline-none"
    >
      <ProposalStatusPill status={status} />
      <ProposalAnswer proposal={proposal} />
      {approved && (
        <>
          <h3 className="mt-1.5 flex flex-wrap items-center gap-2 text-sm font-semibold">
            {t('What was approved')}
            <SetLabelPill label={approved.set.label} />
          </h3>
          <p className="text-[13px] text-muted-foreground">
            {CATALOG_PROPOSAL_KIND_LABELS[approved.kind]}
          </p>
          <ReplacedIds
            label={t('What was approved')}
            before={approved.wrongSet}
            after={approved.set}
          />
        </>
      )}
      {staysDevelop && (
        <p className="text-sm">
          {t('The request asked for Final. The set was there already and stays Develop.')}
        </p>
      )}
      {staysDevelop && canEdit && (
        <Button size="sm" variant="outline" onClick={() => setFinalising(true)}>
          {t('Change to Final')}
        </Button>
      )}
      {finalising && approved && (
        <ReviewDialog
          opened={{ setId: approved.set.id, code: cls.code, modelId: cls.modelId }}
          mode="finalise"
          onClose={() => setFinalising(false)}
        />
      )}
    </section>
  );
}
