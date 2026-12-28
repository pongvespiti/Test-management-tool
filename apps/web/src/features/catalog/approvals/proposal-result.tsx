'use client';

import type { CatalogProposalDTO } from '@tmt/shared';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  notSaved = false,
}: {
  proposal: CatalogProposalDTO;
  /** The person has just decided: the form that had the focus is gone. */
  focus: boolean;
  /** Somebody else decided first: what the person pressed was not saved. */
  notSaved?: boolean;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const [finalising, setFinalising] = useState(false);
  const { status, decision, label, class: cls } = proposal;
  const approved = decision?.approved;
  /** Asked for Final: the set was there with its own label, or the approver chose Develop. */
  const staysDevelop = approved?.set.label === 'develop' && label === 'final';
  return (
    <section
      ref={focus ? focusNotice : undefined}
      tabIndex={-1}
      data-request-result={proposal.id}
      aria-label={t('Result|request')}
      className="flex flex-col items-start gap-2.5 outline-none"
    >
      {notSaved && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>{t('Your decision was not saved')}</AlertTitle>
          <AlertDescription>{t('Somebody else ended this request first.')}</AlertDescription>
        </Alert>
      )}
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
        <p className="text-sm">{t('The request asked for Final, but the set is Develop.')}</p>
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
