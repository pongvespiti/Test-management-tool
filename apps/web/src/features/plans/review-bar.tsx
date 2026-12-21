'use client';

import type { PlanDTO, ReportReviewDTO, SignSlotDTO } from '@tmt/shared';
import { CheckCircle2, PenLine, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { translateNow, useT } from '@/lib/i18n';
import { useMembers } from '@/services/projects';
import { signatureUrl, useReviewAction, type ReviewAction } from '@/services/reviews';
import { formatDate, formatDateTime } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';

export const REVIEW_TONES = {
  draft: { fg: '#495057', bg: '#F1F3F5' },
  submitted: { fg: '#1864AB', bg: '#E7F5FF' },
  checked: { fg: '#5F3DC4', bg: '#F3F0FF' },
  approved: { fg: '#2B8A3E', bg: '#EBFBEE' },
  waitingCheck: { fg: '#2B8A3E', bg: '#EBFBEE' },
  changed: { fg: '#B35C00', bg: '#FFF4E6' },
} as const;

export type ReviewState = keyof typeof REVIEW_TONES;

/** What the status pill says. */
export function reviewState(r: ReportReviewDTO | undefined): ReviewState {
  if (!r || r.status === 'draft') return r?.changedAfterApprovalAt ? 'changed' : 'draft';
  if (r.status === 'approved') return r.complete ? 'approved' : 'waitingCheck';
  return r.status;
}

export const REVIEW_LABELS: Record<ReviewState, string> = {
  draft: 'Draft',
  submitted: 'Waiting for check',
  checked: 'Waiting for approval',
  approved: 'Approved',
  waitingCheck: 'Approved – waiting for lead check',
  changed: 'Changed – sign again',
};

export function ReviewPill({ review }: { review: ReportReviewDTO | undefined }) {
  const t = useT();
  const state = reviewState(review);
  return <StatusPill tone={REVIEW_TONES[state]}>{t(REVIEW_LABELS[state])}</StatusPill>;
}

/** One box of the paper form: label, signature picture, name and date. */
function SignBox({
  label,
  slot,
  sign,
  review,
  planId,
}: {
  label: string;
  slot: 'made' | 'checked' | 'approved';
  sign: SignSlotDTO | null;
  review: ReportReviewDTO | undefined;
  planId: number;
}) {
  const t = useT();
  const { projectId } = useProject();
  return (
    <div
      role="group"
      aria-label={t('{label} box', { label })}
      className="flex w-32 flex-col overflow-hidden rounded-md border text-center"
    >
      <div className="border-b bg-muted/60 py-0.5 text-xs font-semibold">{label}</div>
      <div className="flex h-12 items-center justify-center bg-white">
        {sign && review?.id ? (
          // eslint-disable-next-line @next/next/no-img-element -- served by the API
          <img
            src={signatureUrl(projectId, planId, review.id, slot, sign.at)}
            alt={`Signature of ${sign.by?.displayName ?? ''}`}
            className="max-h-11 max-w-[118px] object-contain"
          />
        ) : null}
      </div>
      <div
        className="min-h-[2.2rem] border-t px-1 py-0.5 text-[11px] leading-tight text-muted-foreground"
        title={sign ? formatDateTime(sign.at) : undefined}
      >
        {sign ? (
          <>
            <div className="truncate font-medium text-foreground">{sign.by?.displayName}</div>
            {sign.for && (
              <div className="truncate">
                {t('for {displayName}', { displayName: sign.for.displayName })}
              </div>
            )}
            <div>{formatDate(sign.at)}</div>
          </>
        ) : (
          '—'
        )}
      </div>
    </div>
  );
}

/**
 * Status and sign-off boxes (Approve / Check / Make, as on the paper form) of one report or the
 * test plan document, with the buttons the caller's role may press. `beforeSign` may return a
 * warning (unreviewed rows, open comments) shown before Check / Approve.
 */
export function ReviewBar({
  plan,
  topic,
  review,
  name,
  beforeSign,
}: {
  plan: PlanDTO;
  /** Topic of the report, or `@plan` for the test plan document. */
  topic: string;
  review: ReportReviewDTO | undefined;
  /** How the report is called in messages, e.g. "Unit operation report". */
  name: string;
  beforeSign?: () => string | null;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const { isAdmin, me } = useAuth();
  const action = useReviewAction(projectId, plan.id);
  const [approvingFor, setApprovingFor] = useState(false);
  const state = reviewState(review);
  const made = review?.made ?? null;
  const checked = review?.checked ?? null;
  const approved = review?.approved ?? null;
  const signedAny = Boolean(made || checked || approved);

  const run = async (kind: ReviewAction, forUserId?: number) => {
    try {
      await action.mutateAsync({ action: kind, topic, forUserId });
      notifySuccess(
        {
          submit: translateNow('{name} submitted for review.', { name }),
          check: translateNow('{name} checked.', { name }),
          approve: translateNow('{name} approved.', { name }),
          reset: translateNow('Signatures of {name} cleared.', { name }),
          ensure: '',
        }[kind],
      );
    } catch (err) {
      notifyError(err, 'Could not sign');
    }
  };

  const signWithWarning = (kind: 'check' | 'approve', go: () => void) => {
    if (!me?.hasSignature) {
      notifyError(
        new Error('Save your signature first: account menu → My signature.'),
        'No signature',
      );
      return;
    }
    const warning = beforeSign?.() ?? null;
    if (!warning) return go();
    confirmAction({
      title: kind === 'check' ? 'Check anyway?' : 'Approve anyway?',
      message: warning,
      confirmLabel: kind === 'check' ? 'Check' : 'Approve',
      onConfirm: go,
    });
  };

  const mayApprove = can('approveReports') || isAdmin;
  const buttons = (
    <div className="flex flex-wrap gap-2">
      {!made && can('submitReports') && (
        <Button size="sm" loading={action.isPending} onClick={() => void run('submit')}>
          {!action.isPending && <Send />}
          {t('Submit for review')}
        </Button>
      )}
      {!checked && (made || approved) && can('checkReports') && (
        <Button
          size="sm"
          loading={action.isPending}
          onClick={() => signWithWarning('check', () => void run('check'))}
        >
          {!action.isPending && <ShieldCheck />}
          {t('Check')}
        </Button>
      )}
      {!approved && mayApprove && (
        <Button
          size="sm"
          loading={action.isPending}
          onClick={() =>
            signWithWarning('approve', () =>
              can('approveReports') ? void run('approve') : setApprovingFor(true),
            )
          }
        >
          {!action.isPending && <CheckCircle2 />}
          {can('approveReports') ? t('Approve') : t('Approve for a manager…')}
        </Button>
      )}
      {signedAny && (can('resetReports') || isAdmin) && (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            confirmAction({
              title: 'Clear all signatures?',
              message: 'Make, Check and Approve become empty; the document goes back to Draft.',
              confirmLabel: 'Clear',
              danger: true,
              onConfirm: () => run('reset'),
            })
          }
        >
          <RotateCcw />

          {t('Clear signatures')}
        </Button>
      )}
      {!me?.hasSignature && (can('submitReports') || can('checkReports') || mayApprove) && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <PenLine className="size-3.5" />

          {t('Save your signature: account menu → My signature')}
        </span>
      )}
    </div>
  );

  return (
    <div
      role="status"
      aria-label={t('Review status')}
      className="flex flex-col gap-3 rounded-xl border bg-card px-5 py-3 shadow-xs lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ReviewPill review={review} />
          {review && review.openComments > 0 && (
            <span className="text-muted-foreground">
              {t('{openComments} open comments', { openComments: review.openComments })}
            </span>
          )}
        </div>
        {state === 'changed' && (
          <p className="text-sm text-[#7A3E00]">
            {t('Changed after signing on')} {formatDateTime(review?.changedAfterApprovalAt)}
            {review?.changedBy && ` by ${review.changedBy.displayName}`}
            {review?.changeNote && ` — ${review.changeNote}`}
            {t('. All signatures were cleared.')}
          </p>
        )}
        {buttons}
      </div>
      <div className="flex shrink-0 gap-2">
        <SignBox
          label={t('Approve')}
          slot="approved"
          sign={approved}
          review={review}
          planId={plan.id}
        />
        <SignBox
          label={t('Check')}
          slot="checked"
          sign={checked}
          review={review}
          planId={plan.id}
        />
        <SignBox label={t('Make')} slot="made" sign={made} review={review} planId={plan.id} />
      </div>
      <ApproveForDialog
        open={approvingFor}
        onClose={() => setApprovingFor(false)}
        onApprove={async (userId) => {
          await run('approve', userId);
          setApprovingFor(false);
        }}
      />
    </div>
  );
}

/** Admins approve for a manager who agreed but cannot open TMT. */
function ApproveForDialog({
  open,
  onClose,
  onApprove,
}: {
  open: boolean;
  onClose: () => void;
  onApprove: (userId: number) => Promise<void>;
}) {
  const t = useT();
  const { projectId } = useProject();
  const members = useMembers(projectId);
  const managers = (members.data ?? []).filter((m) => m.role === 'manager');
  const [picked, setPicked] = useState('');
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Approve for a manager')}</DialogTitle>
          <DialogDescription>
            {t('You sign with your own signature; the box says which manager you approved for.')}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="approve-for">{t('Manager')}</Label>
          <Select value={picked} onValueChange={setPicked}>
            <SelectTrigger id="approve-for" aria-label={t('Manager')} className="w-full">
              <SelectValue placeholder={t('Choose the manager')} />
            </SelectTrigger>
            <SelectContent>
              {managers.map((m) => (
                <SelectItem key={m.user.id} value={String(m.user.id)}>
                  {m.user.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!picked} onClick={() => void onApprove(Number(picked))}>
            {t('Approve')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
