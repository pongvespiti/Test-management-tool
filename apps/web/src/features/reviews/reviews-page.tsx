'use client';

import type { ReviewDecision, TestCaseDTO } from '@tmt/shared';
import { ArrowRight, ClipboardCheck, FunnelX } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { BulkBar, BulkBarButton } from '@/components/common/bulk-bar';
import { confirmAction } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { LoadingOverlay, SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ReviewDialog } from '@/features/cases/review-dialogs';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { formatRelative, pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useBulkCases, useSuites } from '@/services/library';
import { useReviewQueue } from '@/services/shared-steps';
import { BulkSendBackDialog } from './bulk-send-back-dialog';
import { ReviewAside } from './review-aside';
import { REVIEW_MODES } from './review-case-body';
import { isTyping, ReviewReader } from './review-reader';
import {
  countByScope,
  filterReviews,
  groupBySuite,
  REVIEW_SCOPES,
  reviewScopeOf,
} from './reviews-model';

/** The server returns at most this many cases (oldest requests first). */
const QUEUE_LIMIT = 500;

/** Case ids by suite (bulk approval works per suite). */
export function idsBySuite(cases: readonly Pick<TestCaseDTO, 'id' | 'suiteId'>[]) {
  const bySuite = new Map<number, number[]>();
  for (const c of cases) bySuite.set(c.suiteId, [...(bySuite.get(c.suiteId) ?? []), c.id]);
  return bySuite;
}

/** Review queue: cases in review (oldest request first) with approve / request changes for leads. */
export function ReviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <ReviewQueue />
    </Suspense>
  );
}

function ReviewQueue() {
  const t = useT();
  const { projectId, can, project } = useProject();
  const { user } = useAuth();
  const isLead = can('reviewCases');
  const [params, setParams] = useUrlSearchParams();
  const scope = reviewScopeOf(params.get('scope'), params.get('mine'));
  const queue = useReviewQueue(projectId, false);
  const suites = useSuites(projectId, true);
  const bulk = useBulkCases(projectId);
  const decision = useModalTarget<{ testCase: TestCaseDTO; decision: ReviewDecision }>();
  const sendBack = useModalTarget<'send-back'>();
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set());
  const [focusId, setFocusId] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  // How to read the case (full / side by side / changes only) is remembered per browser.
  const [mode, setMode] = useStoredChoice('tmt:reviewMode', REVIEW_MODES, 'full');
  const items = useMemo(() => queue.data ?? [], [queue.data]);

  // Search filters instantly; the address follows after a short pause.
  const urlText = params.get('q') ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const commitText = useDebouncedCallback(
    (value: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value.trim()) next.set('q', value.trim());
        else next.delete('q');
        return next;
      }),
    300,
  );

  const meId = user?.id ?? null;
  const counts = useMemo(() => countByScope(items, meId), [items, meId]);
  const shown = useMemo(
    () => filterReviews(items, { scope, text, meId }),
    [items, scope, text, meId],
  );
  // Only cases still shown count as selected.
  const selected = useMemo(() => shown.filter((c) => picked.has(c.id)), [shown, picked]);
  const focused = shown.find((c) => c.id === focusId) ?? shown[0] ?? null;

  const suiteName = useMemo(() => {
    const map = new Map((suites.data ?? []).map((s) => [s.id, s.name]));
    return (id: number) => map.get(id) ?? `Suite #${id}`;
  }, [suites.data]);
  const groups = useMemo(() => groupBySuite(shown, suiteName), [shown, suiteName]);
  const focusedDefs = useMemo(
    () => (suites.data ?? []).find((s) => s.id === focused?.suiteId)?.fieldDefs ?? [],
    [suites.data, focused?.suiteId],
  );

  // E opens the reader on the picked case (not while typing or with a dialog open).
  useEffect(() => {
    if (!focused || reading) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'e' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target) || document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      e.preventDefault();
      setReading(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused, reading]);

  const toggle = (id: number, on: boolean) =>
    setPicked(() => {
      const next = new Set(selected.map((c) => c.id));
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const approveSelected = () => {
    const chosen = [...selected];
    confirmAction({
      title: translateNow('Approve {cases}?', { cases: pluralize(chosen.length, 'case') }),
      message: 'The cases become Ready. Use “Send back with a note” to return them instead.',
      confirmLabel: 'Approve',
      onConfirm: async () => {
        let affected = 0;
        try {
          for (const [suiteId, ids] of idsBySuite(chosen)) {
            const res = await bulk.mutateAsync({ suiteId, ids, action: 'approve' });
            affected += res.affected;
          }
          notifySuccess(translateNow('Approved {cases}.', { cases: pluralize(affected, 'case') }));
          setPicked(new Set());
        } catch (err) {
          notifyError(
            err,
            affected > 0
              ? translateNow('Approved {affected}, then failed', { affected })
              : 'Approve failed',
          );
        }
      },
    });
  };

  const filtering = text.trim() !== '';

  let body;
  if (queue.isPending) {
    body = <p className="p-4 text-sm text-muted-foreground">{t('Loading the review queue…')}</p>;
  } else if (queue.isError) {
    body = (
      <div className="p-4">
        <ErrorAlert
          error={queue.error}
          title={t('Reviews could not be loaded')}
          onRetry={() => void queue.refetch()}
        />
      </div>
    );
  } else if (shown.length === 0 && (filtering || items.length > 0)) {
    body = (
      <EmptyState
        compact
        icon={<FunnelX className="size-6" strokeWidth={1.6} />}
        title={
          filtering || scope === 'all'
            ? t('No cases match')
            : scope === 'mine'
              ? t('Nothing is waiting for you')
              : t('No case is waiting for any lead')
        }
        action={
          filtering ? (
            <Button
              variant="outline"
              onClick={() => {
                commitText.cancel();
                setText('');
                setParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.delete('q');
                  return next;
                });
              }}
            >
              {t('Clear filters')}
            </Button>
          ) : undefined
        }
      />
    );
  } else if (shown.length === 0) {
    body = (
      <EmptyState
        icon={<ClipboardCheck className="size-6" strokeWidth={1.6} />}
        title={t('No test cases are waiting for review')}
        description={t(
          'Testers send cases here with “Submit for review” in the case panel or the bulk actions of the test case library.',
        )}
        action={
          <Button asChild variant="outline">
            <Link href={routes.cases(projectId)}>
              {t('Open the test case library')}
              <ArrowRight />
            </Link>
          </Button>
        }
      />
    );
  } else {
    body = (
      <ul aria-label={t('Cases waiting for review')}>
        {isLead &&
          (selected.length > 0 ? (
            <li>
              <BulkBar
                count={selected.length}
                total={shown.length}
                onSelectAll={(on) => setPicked(on ? new Set(shown.map((c) => c.id)) : new Set())}
                onClear={() => setPicked(new Set())}
              >
                <BulkBarButton onClick={approveSelected} disabled={bulk.isPending}>
                  {t('Approve selected')}
                </BulkBarButton>
                <BulkBarButton onClick={() => sendBack.open('send-back')}>
                  {t('Send back with a note')}
                </BulkBarButton>
              </BulkBar>
            </li>
          ) : (
            <li className="flex items-center gap-3 border-b bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground">
              <Checkbox
                aria-label={t('Select all cases in the queue')}
                checked={false}
                onCheckedChange={(on) =>
                  setPicked(on === true ? new Set(shown.map((c) => c.id)) : new Set())
                }
              />
              {t('Select all')}
            </li>
          ))}
        {groups.map((g) => (
          <li key={g.suiteId}>
            <p className="flex items-baseline gap-2 px-4 pt-3 pb-1">
              <span className="text-sm font-semibold">{g.name}</span>
              <span className="text-xs text-muted-foreground">{g.cases.length}</span>
            </p>
            <ul>
              {g.cases.map((c) => {
                const r = c.review;
                const line = [
                  c.displayId,
                  ...c.sectionPath,
                  r.requestedBy?.displayName,
                  r.reviewer ? r.reviewer.displayName : t('Any lead'),
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <li
                    key={c.id}
                    className={cn(
                      'flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0',
                      focused?.id === c.id && 'bg-accent shadow-[inset_3px_0_0_var(--primary)]',
                    )}
                  >
                    {isLead && (
                      <Checkbox
                        aria-label={t('Select {displayId}', { displayId: c.displayId })}
                        checked={selected.some((s) => s.id === c.id)}
                        onCheckedChange={(on) => toggle(c.id, on === true)}
                      />
                    )}
                    <button
                      type="button"
                      aria-pressed={focused?.id === c.id}
                      className="min-w-0 flex-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setFocusId(c.id)}
                    >
                      <span className="block truncate text-sm font-semibold">{c.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{line}</span>
                    </button>
                    <span className="hidden text-xs whitespace-nowrap text-muted-foreground sm:inline">
                      {r.requestedAt ? formatRelative(r.requestedAt) : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        help="reviews"
        title="Case reviews"
        meta={queue.data ? t('{count} waiting', { count: items.length }) : undefined}
        subtitle={
          project.requireCaseReview
            ? t('Test cases waiting for a lead’s approval. Only approved cases become Ready.')
            : t('Test cases waiting for a lead’s approval.')
        }
        actions={
          <SegmentedControl
            aria-label={t('Which cases to show')}
            options={REVIEW_SCOPES.map((s) => ({
              value: s.value,
              label: `${t(s.label)} ${counts[s.value]}`,
            }))}
            value={scope}
            onChange={(v) =>
              setParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete('mine');
                if (v === 'all') next.delete('scope');
                else next.set('scope', v);
                return next;
              })
            }
          />
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Card className="gap-0 overflow-hidden py-0">
          <div className="px-4 pt-3.5 pb-3">
            <SearchInput
              aria-label={t('Search cases')}
              placeholder={t('Search cases…')}
              value={text}
              count={queue.data ? pluralize(shown.length, 'case') : undefined}
              onValueChange={(v) => {
                setText(v);
                commitText.run(v);
              }}
              onClear={() => {
                commitText.cancel();
                setText('');
                setParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.delete('q');
                  return next;
                });
              }}
            />
            {queue.data && items.length >= QUEUE_LIMIT && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t('(oldest {limit})', { limit: QUEUE_LIMIT })}
              </p>
            )}
          </div>
          <div className="relative border-t">
            <LoadingOverlay visible={queue.isFetching && !queue.isPending} />
            {body}
          </div>
        </Card>
        {focused && (
          <ReviewAside
            testCase={focused}
            fieldDefs={focusedDefs}
            suiteName={suiteName(focused.suiteId)}
            mode={mode}
            onMode={setMode}
            onExpand={() => setReading(true)}
            canDecide={isLead}
            onApprove={() => decision.open({ testCase: focused, decision: 'approve' })}
            onSendBack={() => decision.open({ testCase: focused, decision: 'request_changes' })}
          />
        )}
      </div>
      <ReviewReader
        open={reading && shown.length > 0}
        items={shown}
        focusedId={focused?.id ?? null}
        onFocus={setFocusId}
        onClose={() => setReading(false)}
        scopeLabel={t(REVIEW_SCOPES.find((x) => x.value === scope)?.label ?? 'All')}
        fieldDefsOf={(suiteId) =>
          (suites.data ?? []).find((x) => x.id === suiteId)?.fieldDefs ?? []
        }
        suiteName={suiteName}
        canDecide={isLead}
        mode={mode}
        onMode={setMode}
      />
      {decision.target && (
        <ReviewDialog
          open={decision.opened}
          mode={decision.target.decision}
          testCase={decision.target.testCase}
          formKey={decision.key}
          onClose={decision.close}
        />
      )}
      {sendBack.opened && (
        <BulkSendBackDialog
          key={sendBack.key}
          cases={selected}
          onClose={sendBack.close}
          onDone={() => {
            sendBack.close();
            setPicked(new Set());
          }}
        />
      )}
    </>
  );
}
