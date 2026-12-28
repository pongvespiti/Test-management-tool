'use client';

import type { CatalogProposalDTO } from '@tmt/shared';
import { useId, useRef, useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useWithdrawCatalogProposal } from '@/services/catalog-proposals';
import { useOptions } from '@/services/options';
import { changedDetails, isProposalShared } from '../catalog-errors';
import { ProposedIds } from './proposal-parts';
import { CompletedPlanNotice } from './run-lines';

/** Takes the own request back while it waits; the reason may be left out. */
export function WithdrawDialog({
  proposal,
  onClose,
}: {
  proposal: CatalogProposalDTO;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const maxReason = useOptions().data?.limits.catalog.maxReason;
  const withdraw = useWithdrawCatalogProposal();
  const [note, setNote] = useState('');
  const sent = useRef(false);
  const { code } = proposal.class;
  const requestClose = useCloseGuard({
    changed: note.trim() !== '' && !withdraw.isPending,
    saving: withdraw.isPending,
    onClose,
  });
  const isDecided = changedDetails(withdraw.error) !== null;
  const isShared = isProposalShared(withdraw.error);
  const send = async () => {
    try {
      await withdraw.mutateAsync({ id: proposal.id, body: { note } });
      sent.current = true;
      notifySuccess(translateNow('Request for {code} withdrawn.', { code }));
      onClose();
    } catch {
      // Shown in the dialog.
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          if (!sent.current) return;
          // The button that opened the dialog is gone: the focus goes to the answer, when the
          // request is opened on the page. Elsewhere the page itself places it.
          const result = document.querySelector<HTMLElement>(
            `[data-request-result="${proposal.id}"]`,
          );
          if (!result) return;
          e.preventDefault();
          result.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('Withdraw the request for {code}?', { code })}</DialogTitle>
          <DialogDescription>
            {t('The record does not change. The request stays in the list as withdrawn.')}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!isDecided && !isShared) void send();
          }}
        >
          <ProposedIds proposal={proposal} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id} className="gap-1">
              {t('Reason')}
              <span className="font-normal text-muted-foreground">{t('(optional)')}</span>
            </Label>
            <Input
              id={id}
              autoComplete="off"
              maxLength={maxReason}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          </div>
          <CompletedPlanNotice runs={proposal.runs} canApprove={false} />
          <ErrorAlert
            title={t('Could not withdraw the request')}
            error={
              isDecided
                ? new Error(t('It was decided meanwhile. Close this to see the answer.'))
                : isShared
                  ? new Error(
                      t(
                        'Somebody else read a unit with these IDs too, so the request stays for that run. Read your own run again instead, or ask a lead or manager to reject it.',
                      ),
                    )
                  : withdraw.error
            }
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={withdraw.isPending}
              onClick={requestClose}
            >
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              loading={withdraw.isPending}
              disabled={maxReason === undefined || isDecided || isShared}
            >
              {t('Withdraw|request')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
