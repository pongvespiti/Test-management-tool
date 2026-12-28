'use client';

import type { CatalogProposalDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight, Undo2 } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { MultilineText } from '@/components/common/multiline-text';
import { Button } from '@/components/ui/button';
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { CATALOG_PROPOSAL_KIND_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { SetLabelPill } from '../set-label-pill';
import { ProposalAnswer, ProposalUnit, ProposedIds, RunCode, senderText } from './proposal-parts';
import { ProposalStatusPill } from './proposal-status-pill';

export const PROPOSAL_COLUMNS = 6;
const CELL = 'px-2 py-3 align-middle whitespace-normal';

/** `mine`: the columns of My proposals (picture 9b), else those of the approver (picture 9). */
export function ProposalsHead({ mine }: { mine: boolean }) {
  const t = useT();
  const head = cn(TH, 'px-2');
  return (
    <TableHeader>
      <TableRow className={HEAD_ROW}>
        <TableHead className={cn(TH, mine ? 'w-[172px]' : 'w-[212px]', 'pl-5')}>
          {t('Request|proposal')}
        </TableHead>
        <TableHead className={cn(head, 'w-[104px]')}>{t('Unit|compare')}</TableHead>
        <TableHead className={head}>{mine ? t('What you proposed') : t('What changes')}</TableHead>
        <TableHead className={cn(head, mine ? 'w-[92px]' : 'w-[138px]')}>
          {mine ? t('Read in') : t('Sent by')}
        </TableHead>
        <TableHead className={cn(head, mine ? 'w-[21%]' : 'w-[190px]')}>
          {mine ? t('Status and answer') : t('Status')}
        </TableHead>
        <TableHead className={cn(TH, mine ? 'w-[142px]' : 'w-[104px]')}>
          <span className="sr-only">{t('Actions')}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
  );
}

/** "ACU60X has no IDs yet. Starts Dec 19, 2026" and the label, below the IDs of a new set. */
function NewSetLine({ proposal }: { proposal: CatalogProposalDTO }) {
  const t = useT();
  const { status, recorded, validFrom, label, class: cls } = proposal;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
      {status === 'waiting' && !recorded && (
        <span>{t('{code} has no IDs yet.', { code: cls.code })}</span>
      )}
      {validFrom && <span>{t('Starts {date}', { date: formatDate(validFrom) })}</span>}
      <SetLabelPill label={label} />
    </span>
  );
}

export interface ProposalRowProps {
  proposal: CatalogProposalDTO;
  mine: boolean;
  canEdit: boolean;
  opened: boolean;
  toggleRef?: Ref<HTMLButtonElement>;
  /** Opens or closes the request. */
  onToggle: () => void;
  onWithdraw: () => void;
}

/** One request; `opened`, its parts stand in a row of their own below it. */
export function ProposalRow({
  proposal,
  mine,
  canEdit,
  opened,
  toggleRef,
  onToggle,
  onWithdraw,
}: ProposalRowProps) {
  const t = useT();
  const { kind, status, note, label, own } = proposal;
  const { code } = proposal.class;
  const name = CATALOG_PROPOSAL_KIND_LABELS[kind];
  const isWaiting = status === 'waiting';
  const Chevron = opened ? ChevronDown : ChevronRight;
  const sent = formatDate(proposal.createdAt);
  // My proposals has the whole request in its row; only one opened by a link can be closed there.
  const canToggle = !mine || opened;
  let action: ReactNode = null;
  if (mine && isWaiting && own)
    action = (
      <Button
        size="sm"
        variant="outline"
        aria-label={t('Withdraw the request for {code}', { code })}
        onClick={onWithdraw}
      >
        <Undo2 /> {t('Withdraw|request')}
      </Button>
    );
  else if (!mine && isWaiting && canEdit && !opened)
    action = (
      <Button
        size="sm"
        variant="outline"
        aria-label={t('Review the request for {code}', { code })}
        onClick={onToggle}
      >
        {t('Review|request')}
      </Button>
    );
  return (
    <TableRow className={opened ? 'border-b-0 bg-accent/30 hover:bg-accent/30' : undefined}>
      <TableCell className={cn(CELL, 'pl-3')}>
        {canToggle ? (
          <Button
            ref={toggleRef}
            variant="ghost"
            className="h-auto min-h-8 gap-1.5 px-1.5 py-1 text-left font-semibold whitespace-normal"
            aria-expanded={opened}
            aria-label={`${name}, ${code}`}
            onClick={onToggle}
          >
            <Chevron aria-hidden className="text-muted-foreground" />
            {name}
          </Button>
        ) : (
          <span className="block pl-2 text-sm font-semibold">{name}</span>
        )}
        {mine && (
          <span
            className={cn('block text-[13px] text-muted-foreground', canToggle ? 'pl-7' : 'pl-2')}
          >
            {t('Sent {date}', { date: sent })}
          </span>
        )}
      </TableCell>
      <TableCell className={CELL}>
        <ProposalUnit cls={proposal.class} />
      </TableCell>
      <TableCell className={CELL}>
        <ProposedIds proposal={proposal} />
        {!mine && kind === 'new_configuration' && <NewSetLine proposal={proposal} />}
        {mine && (
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            {note && (
              <MultilineText
                value={note}
                className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]"
              />
            )}
            {kind === 'new_configuration' && <SetLabelPill label={label} />}
          </span>
        )}
      </TableCell>
      <TableCell className={cn(CELL, 'text-[13px] [overflow-wrap:anywhere]')}>
        {mine ? (
          <>
            <RunCode evidence={proposal.evidence} />
            {proposal.evidence.runDeleted && (
              <span className="block text-muted-foreground">{t('Run deleted')}</span>
            )}
            {proposal.runLeftAt !== null && (
              <span className="block text-muted-foreground">{t('Read again meanwhile')}</span>
            )}
          </>
        ) : (
          <>
            <span className="block text-sm">{senderText(proposal, t)}</span>
            <span className="block text-muted-foreground">{sent}</span>
          </>
        )}
      </TableCell>
      <TableCell className={CELL}>
        <ProposalStatusPill status={status} />
        {(mine || !isWaiting) && !opened && (
          <span className="mt-1 block">
            <ProposalAnswer proposal={proposal} />
          </span>
        )}
      </TableCell>
      <TableCell className={cn(CELL, 'pr-4 text-right')}>{action}</TableCell>
    </TableRow>
  );
}
