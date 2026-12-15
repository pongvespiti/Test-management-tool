'use client';

import { type StandRequestDTO } from '@tmt/shared';
import { STAND_REQUEST_KIND_LABELS, STAND_REQUEST_STATUS_LABELS } from '@/lib/labels';
import { Wrench } from 'lucide-react';
import { useState } from 'react';
import { DateInput } from '@/components/common/date-input';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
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
import { Textarea } from '@/components/ui/textarea';
import { useStandRequestAction, useStandRequests } from '@/services/stands';
import { notifyError, notifySuccess } from '@/lib/notify';
import { STAND_REQUEST_STATUS_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { groupRequests, requestMatches } from './stand-attention-model';
import { standsText, useStandsDates, useStandsT, type StandsT } from './stand-i18n';

type Action = 'accept' | 'reject' | 'done';
/** The request a notification opened comes into view once it is listed. */
const scrollTo = (el: HTMLLIElement | null) => el?.scrollIntoView({ block: 'center' });
const isOpen = (r: StandRequestDTO) => r.status === 'requested' || r.status === 'accepted';

export function describeRequest(
  r: StandRequestDTO,
  t: StandsT = (text) => standsText('en', text),
): string {
  const what = t(STAND_REQUEST_KIND_LABELS[r.kind]);
  if (r.kind === 'other') return r.title ? `${what}: ${r.title}` : what;
  return r.model ? `${what} ${r.model}` : what;
}

/**
 * Install / uninstall requests. Technicians see the ones sent to them with Accept / Reject / Done;
 * testers see the ones they sent and can cancel while open.
 */
export function StandRequests({
  highlight,
  standId,
  compact = false,
}: {
  /** Request to scroll to and mark (from a notification link). */
  highlight?: number | null;
  /** Only this stand (stand dialog). */
  standId?: number;
  compact?: boolean;
}) {
  const { user, isTechnician } = useAuth();
  const t = useStandsT();
  const fmt = useStandsDates();
  const [scope, setScope] = useState<'mine' | 'all'>(standId ? 'all' : 'mine');
  const [status, setStatus] = useState<'open' | 'any'>(standId ? 'any' : 'open');
  const query = useStandRequests({
    scope,
    status: status === 'open' ? 'open' : undefined,
    standId,
  });
  const act = useStandRequestAction();
  const [dialog, setDialog] = useState<{ request: StandRequestDTO; action: Action } | null>(null);
  const [text, setText] = useState('');
  const items = (query.data ?? []).filter((r) => requestMatches(r, text, describeRequest(r, t)));
  const groups = standId ? [{ status: null, items }] : groupRequests(items);

  const cancel = async (r: StandRequestDTO) => {
    try {
      await act.mutateAsync({ requestId: r.id, action: 'cancel' });
      notifySuccess(t('Request cancelled.'));
    } catch (err) {
      notifyError(err, t('Could not cancel the request'));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {!standId && (
        <div role="group" aria-label={t('Request filters')} className="flex flex-wrap gap-3">
          <SegmentedControl
            aria-label={t('Whose requests')}
            value={scope}
            onChange={setScope}
            options={[
              { value: 'mine', label: t(isTechnician ? 'Sent to me' : 'Mine') },
              { value: 'all', label: t('Everyone') },
            ]}
          />
          <SegmentedControl
            aria-label={t('Request status')}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'open', label: t('Open') },
              { value: 'any', label: t('All') },
            ]}
          />
          <SearchInput
            aria-label={t('Find a stand or unit')}
            placeholder={t('Find a stand or unit')}
            className="w-[260px] max-w-full"
            value={text}
            onValueChange={setText}
            onClear={() => setText('')}
          />
        </div>
      )}
      <QueryState query={query}>
        {items.length === 0 ? (
          <EmptyState
            compact={compact}
            icon={<Wrench className="size-6" strokeWidth={1.6} />}
            title={t(status === 'open' ? 'No open requests' : 'No requests')}
            description={
              isTechnician
                ? t(
                    'Requests to install or uninstall units on stands show up here, with a notification.',
                  )
                : t(
                    'Ask a technician to install, uninstall or replace a unit from a stand card or the button above.',
                  )
            }
          />
        ) : (
          <div role="group" aria-label={t('Stand requests')} className="flex flex-col gap-3">
            {groups.map((g) => (
              <section key={g.status ?? 'all'} className="flex flex-col gap-2">
                {g.status && (
                  <h3 className="flex items-baseline gap-2 text-[13px] font-semibold text-foreground/80">
                    {t(STAND_REQUEST_STATUS_LABELS[g.status])}
                    <span className="font-medium text-muted-foreground">{g.items.length}</span>
                  </h3>
                )}
                <ul
                  aria-label={
                    g.status ? t(STAND_REQUEST_STATUS_LABELS[g.status]) : t('Stand requests')
                  }
                  className="flex flex-col gap-2"
                >
                  {g.items.map((r) => {
                    const mineToDo = isOpen(r) && (r.technician.id === user?.id || !!user?.isAdmin);
                    const mineToCancel =
                      isOpen(r) && (r.requestedBy.id === user?.id || !!user?.isAdmin);
                    const isMarked = highlight === r.id;
                    return (
                      <li
                        key={r.id}
                        ref={isMarked ? scrollTo : undefined}
                        aria-current={isMarked ? 'true' : undefined}
                        className={cn(
                          'flex flex-wrap items-start gap-3 rounded-xl border bg-card p-3',
                          isMarked && 'border-primary ring-2 ring-primary/30',
                        )}
                      >
                        <div className="flex min-w-[240px] flex-1 flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Under a state heading the pill would only repeat it. */}
                            {!g.status && (
                              <StatusPill tone={STAND_REQUEST_STATUS_TONES[r.status]}>
                                {t(STAND_REQUEST_STATUS_LABELS[r.status])}
                              </StatusPill>
                            )}
                            <span className="font-semibold">{describeRequest(r, t)}</span>
                            {r.standCode && (
                              <span className="text-sm text-muted-foreground">
                                {t('at {code} · {zone}', {
                                  code: r.standCode,
                                  zone: r.zoneName ?? '',
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-sm">
                            {r.status === 'accepted' || r.status === 'done' ? (
                              <>
                                <strong>
                                  {t('On {date}', { date: fmt.date(r.scheduledDate) })}
                                </strong>
                                {r.scheduledDate !== r.requestedDate && (
                                  <span className="text-muted-foreground">
                                    {' '}
                                    {t('(asked for {date})', { date: fmt.date(r.requestedDate) })}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <strong>
                                  {t('Asked for {date}', { date: fmt.date(r.requestedDate) })}
                                </strong>
                              </>
                            )}
                            <span className="text-muted-foreground">
                              {' '}
                              · {r.requestedBy.displayName} → {r.technician.displayName}
                              {r.project && ` · ${r.project.key}`}
                            </span>
                          </p>
                          {r.note && <p className="text-sm text-muted-foreground">“{r.note}”</p>}
                          {r.technicianNote && (
                            <p className="text-sm">
                              <span className="text-muted-foreground">{t('Technician:')} </span>
                              {r.technicianNote}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {t('Updated {when}', { when: fmt.relative(r.updatedAt) })}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {mineToDo && r.status === 'requested' && (
                            <Button
                              size="sm"
                              onClick={() => setDialog({ request: r, action: 'accept' })}
                            >
                              {t('Accept')}
                            </Button>
                          )}
                          {mineToDo && (
                            <Button
                              size="sm"
                              variant={r.status === 'accepted' ? 'default' : 'outline'}
                              onClick={() => setDialog({ request: r, action: 'done' })}
                            >
                              {t('Done')}
                            </Button>
                          )}
                          {mineToDo && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDialog({ request: r, action: 'reject' })}
                            >
                              {t('Reject')}
                            </Button>
                          )}
                          {mineToCancel && !mineToDo && (
                            <Button size="sm" variant="ghost" onClick={() => void cancel(r)}>
                              {t('Cancel request')}
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </QueryState>
      {dialog && (
        <ActionDialog
          key={`${dialog.request.id}-${dialog.action}`}
          request={dialog.request}
          action={dialog.action}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

const ACTION_TEXT: Record<Action, { title: string; button: string; done: string }> = {
  accept: { title: 'Accept request', button: 'Accept', done: 'Request accepted.' },
  reject: { title: 'Reject request', button: 'Reject', done: 'Request rejected.' },
  done: { title: 'Mark as done', button: 'Done', done: 'Done — the stand is updated.' },
};

function ActionDialog({
  request: r,
  action,
  onClose,
}: {
  request: StandRequestDTO;
  action: Action;
  onClose: () => void;
}) {
  const act = useStandRequestAction();
  const [day, setDay] = useState<string | null>(r.requestedDate);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const t = useStandsT();
  const fmt = useStandsDates();
  const text = ACTION_TEXT[action];

  const submit = async () => {
    if (action === 'reject' && note.trim() === '') {
      setError(t('Say why, so the requester can plan again'));
      return;
    }
    try {
      if (action === 'accept')
        await act.mutateAsync({
          requestId: r.id,
          action,
          body: { scheduledDate: day ?? undefined, technicianNote: note },
        });
      else if (action === 'reject')
        await act.mutateAsync({ requestId: r.id, action, body: { technicianNote: note } });
      else await act.mutateAsync({ requestId: r.id, action, body: { technicianNote: note } });
      notifySuccess(t(text.done));
      onClose();
    } catch (err) {
      notifyError(err, t('Could not update the request'));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(text.title)}</DialogTitle>
          <DialogDescription>
            {r.standCode
              ? t('{what} at {code}, asked by {name} for {date}.', {
                  what: describeRequest(r, t),
                  code: r.standCode,
                  name: r.requestedBy.displayName,
                  date: fmt.date(r.requestedDate),
                })
              : t('{what}, asked by {name} for {date}.', {
                  what: describeRequest(r, t),
                  name: r.requestedBy.displayName,
                  date: fmt.date(r.requestedDate),
                })}
            {action === 'done' &&
              r.kind !== 'other' &&
              (r.kind === 'uninstall'
                ? t(' The stand will show as empty.')
                : t(' The stand will show {model}.', { model: r.model ?? '' }))}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {action === 'accept' && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="accept-day" className="text-sm font-medium">
                {t('Day you will do it')}
              </label>
              <DateInput
                id="accept-day"
                value={day}
                onChange={setDay}
                clearable={false}
                formatValue={fmt.date}
                locale={fmt.locale}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="action-note" className="text-sm font-medium">
              {t(action === 'reject' ? 'Reason' : 'Note (optional)')}
            </label>
            <Textarea
              id="action-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={!!error}
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              variant={action === 'reject' ? 'destructive' : 'default'}
              loading={act.isPending}
            >
              {t(text.button)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
