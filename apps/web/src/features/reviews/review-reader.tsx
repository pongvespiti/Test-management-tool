'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import { Check, ChevronLeft, ChevronRight, Minimize2, MessageSquareWarning } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { REVIEW_BUTTON } from '@/features/cases/review-dialogs';
import { formatShortDate } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { ApiError } from '@/services/client';
import { useProject } from '@/providers/project-provider';
import { useReviewDecision } from '@/services/shared-steps';
import { RequestLine, ReviewModeTabs } from './review-aside';
import { ReviewCaseBody, type ReviewMode } from './review-case-body';
import type { ChangeItem } from './review-case-model';
import { useReviewDiff } from './use-review-diff';

const CHANGE_DOT: Record<ChangeItem['kind'], string> = {
  edited: 'bg-warning',
  new: 'bg-success',
  removed: 'bg-destructive',
  field: 'bg-primary',
};

/** True when the key press belongs to a text field, so a letter shortcut must not fire. */
export function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/** The numbered list of changes in the Review column ("Step 2 edited — “once” → “twice”"). */
function ChangeList({ changes }: { changes: ChangeItem[] }) {
  const t = useT();
  if (changes.length === 0) return null;
  return (
    <ol className="flex flex-col gap-2" aria-label={t('Changes')}>
      {changes.map((c, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 rounded-md border bg-card px-3 py-2 text-sm"
        >
          <span
            className={cn(
              'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white',
              CHANGE_DOT[c.kind],
            )}
          >
            {i + 1}
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {c.kind === 'field' ? t(c.label) : t(c.label, { no: c.no ?? 0 })}
            {c.detail && <span className="text-muted-foreground"> — {c.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The case in the middle of the reader and the Review column at its right. */
function ReaderCase({
  testCase,
  fieldDefs,
  suiteName,
  canDecide,
  mode,
  onMode,
  onDecided,
}: {
  testCase: TestCaseDTO;
  fieldDefs: FieldDef[];
  suiteName: string;
  canDecide: boolean;
  mode: ReviewMode;
  onMode: (mode: ReviewMode) => void;
  /** The case left the queue: go to the next one. */
  onDecided: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const [compared, setCompared] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { query, olds, was, diff } = useReviewDiff(testCase, fieldDefs, compared);
  const decide = useReviewDecision(projectId);
  const noteId = `reader-note-${testCase.id}`;

  const submit = async (decision: 'approve' | 'request_changes') => {
    if (decision === 'request_changes' && note.trim() === '') {
      setError('Say what needs to change');
      return;
    }
    try {
      const saved = await decide.mutateAsync({ caseId: testCase.id, decision, note });
      notifySuccess(
        decision === 'approve'
          ? translateNow('{displayId} approved — it is Ready.', { displayId: saved.displayId })
          : translateNow('Changes requested — {displayId} is back in Draft.', {
              displayId: saved.displayId,
            }),
      );
      onDecided();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_REVIEW_STATE') {
        notifyError(err, 'This case is no longer in review');
        onDecided();
      } else
        notifyError(
          err,
          decision === 'approve' ? 'Could not approve' : 'Could not request changes',
        );
    }
  };

  return (
    <>
      <div className="min-w-0 overflow-y-auto px-6 py-5">
        <p className="text-xs text-primary">
          <MonoId>{testCase.displayId}</MonoId> · {t('Version')} {testCase.version}
        </p>
        <h2 className="mt-1 text-2xl font-semibold [overflow-wrap:anywhere]">{testCase.title}</h2>
        <RequestLine testCase={testCase} />
        <Tabs value={mode} onValueChange={(v) => onMode(v as ReviewMode)} className="mt-3 gap-3">
          <ReviewModeTabs />
          <TabsContent value={mode}>
            <QueryState query={query}>
              <ReviewCaseBody
                testCase={testCase}
                suiteName={suiteName}
                diff={diff}
                was={was}
                mode={mode}
              />
            </QueryState>
          </TabsContent>
        </Tabs>
      </div>
      <aside
        aria-label={t('Review')}
        className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l bg-muted/30 p-5"
      >
        <p className="text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">
          {t('Review')}
        </p>
        {olds.length > 0 && (
          <div className="flex items-center gap-2">
            <Label
              htmlFor={`${noteId}-compare`}
              className="text-sm font-normal text-muted-foreground"
            >
              {t('Compare with')}
            </Label>
            <Select
              value={String(was?.version ?? '')}
              onValueChange={(v) => setCompared(Number(v))}
            >
              <SelectTrigger id={`${noteId}-compare`} size="sm" className="bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {olds.map((v) => (
                  <SelectItem key={v.version} value={String(v.version)}>
                    {t('v{version} · {date}', {
                      version: v.version,
                      date: formatShortDate(v.changedAt),
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {diff && (
          <>
            <p className="text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">
              {t('{count} changes', { count: diff.changes.length })}
            </p>
            <ChangeList changes={diff.changes} />
          </>
        )}
        {canDecide && (
          <div className="mt-auto flex flex-col gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor={noteId} className={error ? 'text-destructive' : undefined}>
                {t('Note to the requester')}{' '}
                <span className="font-normal text-muted-foreground">
                  {t('(needed to send back)')}
                </span>
              </Label>
              <Textarea
                id={noteId}
                rows={4}
                maxLength={5000}
                placeholder={t('What should be fixed?')}
                aria-invalid={!!error}
                value={note}
                onChange={(e) => {
                  setNote(e.currentTarget.value);
                  setError(null);
                }}
              />
              {error && <p className="text-xs text-destructive">{t(error)}</p>}
            </div>
            <Button
              className={cn('w-full', REVIEW_BUTTON.approve)}
              loading={decide.isPending}
              onClick={() => void submit('approve')}
            >
              <Check /> {t('Approve')}
            </Button>
            <Button
              variant="outline"
              className="w-full bg-card"
              disabled={decide.isPending}
              onClick={() => void submit('request_changes')}
            >
              <MessageSquareWarning /> {t('Send back with a note')}
            </Button>
          </div>
        )}
      </aside>
    </>
  );
}

/**
 * Case reviews, expanded (variant C, key E): the queue on the left, the whole case in the middle
 * and the Review column on the right (changes, compare-with version, note, decisions). J and K
 * move between cases, Esc closes. A decision moves on to the next case by itself.
 */
export function ReviewReader({
  open,
  items,
  focusedId,
  onFocus,
  onClose,
  scopeLabel,
  fieldDefsOf,
  suiteName,
  canDecide,
  mode,
  onMode,
}: {
  open: boolean;
  items: readonly TestCaseDTO[];
  focusedId: number | null;
  onFocus: (id: number) => void;
  onClose: () => void;
  scopeLabel: string;
  fieldDefsOf: (suiteId: number) => FieldDef[];
  suiteName: (suiteId: number) => string;
  canDecide: boolean;
  mode: ReviewMode;
  onMode: (mode: ReviewMode) => void;
}) {
  const t = useT();
  const [filter, setFilter] = useState('');
  const [hideQueue, setHideQueue] = useState(false);
  const index = Math.max(
    0,
    items.findIndex((c) => c.id === focusedId),
  );
  const current = items[index] ?? null;
  const listed = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? items.filter((c) => `${c.displayId} ${c.title}`.toLowerCase().includes(q)) : items;
  }, [items, filter]);

  const go = (step: number) => {
    const next = items[index + step];
    if (next) onFocus(next.id);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'j') {
        e.preventDefault();
        const next = items[index + 1];
        if (next) onFocus(next.id);
      } else if (k === 'k') {
        e.preventDefault();
        const prev = items[index - 1];
        if (prev) onFocus(prev.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, index, onFocus]);

  /** After a decision the case drops out of `items`: the one that took its place is shown. */
  const afterDecision = () => {
    const next = items[index + 1] ?? items[index - 1];
    if (next) onFocus(next.id);
    else onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          // Keys J, K and Esc work from the window; no button should look pressed on opening.
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="top-3 left-3 grid h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
          <DialogTitle className="text-base">{t('Case reviews')}</DialogTitle>
          <span className="text-sm text-muted-foreground">· {scopeLabel}</span>
          <span className="flex-1" />
          <Button variant="outline" size="sm" disabled={index <= 0} onClick={() => go(-1)}>
            <ChevronLeft />
            {t('Previous')}
            <Kbd>K</Kbd>
          </Button>
          <span className="text-sm text-muted-foreground">
            {t('Case {n} of {total}', {
              n: items.length === 0 ? 0 : index + 1,
              total: items.length,
            })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={index >= items.length - 1}
            onClick={() => go(1)}
          >
            {t('Next')}
            <Kbd>J</Kbd>
            <ChevronRight />
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            <Minimize2 />
            {t('Close')}
            <Kbd>Esc</Kbd>
          </Button>
        </div>
        <div
          className={cn(
            'grid min-h-0',
            hideQueue ? 'grid-cols-[minmax(0,1fr)_340px]' : 'grid-cols-[260px_minmax(0,1fr)_340px]',
          )}
        >
          {!hideQueue && (
            <nav
              aria-label={t('Cases waiting for review')}
              className="flex min-h-0 flex-col border-r"
            >
              <div className="p-3">
                <Input
                  aria-label={t('Filter queue')}
                  placeholder={t('Filter queue')}
                  value={filter}
                  onChange={(e) => setFilter(e.currentTarget.value)}
                />
              </div>
              <ul className="min-h-0 flex-1 overflow-y-auto">
                {listed.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-current={c.id === current?.id}
                      onClick={() => onFocus(c.id)}
                      className={cn(
                        'block w-full border-b px-4 py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        c.id === current?.id &&
                          'bg-accent text-accent-foreground shadow-[inset_3px_0_0_var(--primary)]',
                      )}
                    >
                      <MonoId className="block text-xs">{c.displayId}</MonoId>
                      <span className="block [overflow-wrap:anywhere]">{c.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                variant="link"
                size="sm"
                className="justify-start px-4"
                onClick={() => setHideQueue(true)}
              >
                <ChevronLeft /> {t('Hide queue')}
              </Button>
            </nav>
          )}
          {current ? (
            <ReaderBody
              key={current.id}
              testCase={current}
              fieldDefs={fieldDefsOf(current.suiteId)}
              suiteName={suiteName(current.suiteId)}
              canDecide={canDecide}
              mode={mode}
              onMode={onMode}
              onDecided={afterDecision}
              queueHidden={hideQueue}
              onShowQueue={() => setHideQueue(false)}
            />
          ) : (
            <p className="col-span-2 p-6 text-sm text-muted-foreground">
              {t('Nothing is waiting for you')}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** `ReaderCase` with a "Show queue" link when the queue is folded away. */
function ReaderBody({
  queueHidden,
  onShowQueue,
  ...props
}: React.ComponentProps<typeof ReaderCase> & { queueHidden: boolean; onShowQueue: () => void }) {
  const t = useT();
  return (
    <>
      {queueHidden && (
        <Button
          variant="link"
          size="sm"
          className="absolute top-16 left-3 z-10"
          onClick={onShowQueue}
        >
          <ChevronRight /> {t('Show queue')}
        </Button>
      )}
      <ReaderCase {...props} />
    </>
  );
}
