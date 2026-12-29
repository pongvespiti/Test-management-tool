'use client';

import { totalOf, type RunCaseDTO, type RunDTO } from '@tmt/shared';
import { Clock, ListPlus, MousePointerClick, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  type CSSProperties,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { PageHeader } from '@/components/common/page-header';
import { askToClose } from '@/hooks/use-close-guard';
import { useDefects } from '@/services/defects';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useElementWidth } from '@/hooks/use-element-width';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useT } from '@/lib/i18n';
import { LogTimeDialog } from '@/features/time/log-time-dialog';
import { useOptions } from '@/services/options';
import { useMembers } from '@/services/projects';
import { useRun, useRunCases } from '@/services/runs';
import { toId } from '@/lib/forms';
import { notifyInfo } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { AddCasesDialog } from './dialogs/add-cases-dialog';
import { JunitImportDialog } from './dialogs/junit-import-dialog';
import { RunPageForms } from './run-page-forms';
import { DraftStore, draftsKey, oldDraftsKey, useDraftIds } from './drafts';
import { useRunKeys } from './use-run-keys';
import { FocusHead } from './frame/focus-head';
import { PhoneHead } from './frame/phone-head';
import { PHONE_QUERY, WIDE_QUERY } from './frame/screens';
import { useCoverApp } from './frame/use-cover-app';
import { isTextEntry } from '../collab/dom';
import { RunBulkBar } from './run-bulk-bar';
import { MissingRunCase } from './missing-run-case';
import { RunCasePanel } from './run-case-panel';
import { RunCaseList, type ListSelection, type ScrollRequest } from './run-case-list';
import { RunCaseToolbar } from './run-case-toolbar';
import {
  assignableMembers,
  groupBySection,
  makeMatcher,
  nextUntested,
  NO_FILTERS,
  pathKey,
  sectionOptions,
  tagOptions,
} from './run-cases';
import { RunBarProvider, type RunBarContextValue } from './frame/bar-context';
import type { BarMessage } from './frame/message-line';
import { PageBar } from './frame/page-bar';
import { PositionRow } from './frame/position-row';
import { RunHead } from './frame/run-head';
import { RunStrip } from './frame/run-strip';
import { SidePanel, type SideTab } from './frame/side-panel';
import { UndoOfferProvider } from './frame/undo-offer';
import { RunDefectsCard } from './run-defects-card';
import { RunTimeCard } from './run-time-card';
import { RunTimer, RunTimerContext } from './run-timer';
import { isUnsent, useOutboxSnapshot } from './unsent/outbox-provider';
import { isUndoing, liveSave } from './unsent/unsent-model';
import { useUndoSave } from './use-undo';
import { ConflictHost } from './unsent/unsent-line';
import { RunEnvironment } from './unit/run-environment';
import { AwayDialog, RunTimerButton } from './run-timer-ui';
import { SplitResizer } from './split-resizer';
import { useSaveSplitPercent } from './use-save-split-percent';
import { SPLIT_HANDLE_PX, useSplitPercent } from './use-split-percent';
import { useRunUrlState } from './use-run-url-state';

const EMPTY: RunCaseDTO[] = [];
/** How often the page checks whether the person has been idle. */
const IDLE_CHECK_MS = 10_000;
/** Events that count as the person working on the page. */
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
const NO_IDS: ReadonlySet<number> = new Set();
/** Below this height of the list and the case the page scrolls (only a very low window). */
const MIN_WORK = '18rem';
/** The case panel never gets narrower than this when the divider is dragged (px). */
const CASE_PANEL_MIN_PX = 480;
type DialogKind = 'edit' | 'add' | 'rerun' | 'duplicate' | 'junit' | 'time';

function Loading() {
  return (
    <div className="flex justify-center py-10">
      <Spinner />
    </div>
  );
}

/** Route `/projects/[projectId]/runs/[runId]` (deep link `?case=<runCaseId>`). */
export function RunPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RunPageContent />
    </Suspense>
  );
}

function RunPageContent() {
  const t = useT();
  const { projectId } = useProject();
  const params = useParams<{ runId?: string | string[] }>();
  const raw = params?.runId;
  const runId = toId(Array.isArray(raw) ? raw[0] : raw);
  const run = useRun(projectId, runId);
  const { user } = useAuth();

  if (runId === null || (run.isError && !run.data)) {
    return (
      <>
        <PageHeader
          help="run"
          title="Test run"
          breadcrumbs={[{ label: 'Test plans', href: routes.plans(projectId) }, { label: 'Run' }]}
        />
        <div className="flex max-w-[560px] flex-col gap-4">
          <ErrorAlert
            error={run.error ?? new Error('This run address is not valid.')}
            onRetry={runId === null ? undefined : () => void run.refetch()}
          />
          <Button asChild variant="outline" className="w-fit">
            <Link href={routes.plans(projectId)}>{t('Back to test plans')}</Link>
          </Button>
        </div>
      </>
    );
  }
  if (!run.data) return <Loading />;
  // Drafts belong to one person: a new sign-in starts the page afresh.
  const staleSince = run.isError ? run.dataUpdatedAt : null;
  return (
    <UndoOfferProvider key={`${user?.id}:${run.data.id}`}>
      <ConflictHost runId={run.data.id}>
        <RunExecution run={run.data} staleSince={staleSince} onReload={() => void run.refetch()} />
      </ConflictHost>
    </UndoOfferProvider>
  );
}

function RunExecution({
  run,
  staleSince,
  onReload,
}: {
  run: RunDTO;
  /** When the shown data was read, if reading it again failed. */
  staleSince: number | null;
  onReload: () => void;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const { user, me } = useAuth();
  const url = useRunUrlState();
  const { update, filters } = url;
  const casesQ = useRunCases(projectId, run.id);
  const members = useMembers(projectId);
  const [store] = useState(
    () => new DraftStore(draftsKey(user?.id ?? 0, run.id), oldDraftsKey(run.id)),
  );
  const { entries } = useOutboxSnapshot();
  // Rows show what was saved but not yet answered; the counts above show what the server has.
  const unsent = useMemo(
    () =>
      new Map(
        entries
          // A save that is being undone is not what the case will show.
          .filter((e) => e.runId === run.id && isUnsent(e) && (!e.saves.length || liveSave(e)))
          .map((e) => [e.runCaseId, (liveSave(e) ?? e).draft.status]),
      ),
    [entries, run.id],
  );
  const [timer] = useState(() => new RunTimer());
  const options = useOptions();
  const idleMinutes = options.data?.timer.idleMinutes ?? 0;
  const draftIds = useDraftIds(store);
  const inline = useMediaQuery(WIDE_QUERY);
  const phone = useMediaQuery(PHONE_QUERY);
  /** The case stands in the page frame (wide, phone); between them it is a drawer. */
  const docked = inline || phone;
  /** Phone: the case list lies over the case. */
  const [listOpen, setListOpen] = useState(false);
  const focus = inline && url.focus;
  /** The case list folded away in the focus view. */
  const [listHidden, setListHidden] = useState(false);
  useCoverApp(focus);
  const workRef = useRef<HTMLDivElement>(null);
  const workWidth = useElementWidth(workRef);
  const split = useSplitPercent({
    limits: options.data?.limits.runListPercent,
    saved: me?.preferences.runListPercent ?? null,
    containerPx: workWidth,
    minSecondPx: CASE_PANEL_MIN_PX,
  });
  const saveSplit = useSaveSplitPercent();
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const [selection, setSelection] = useState<{ key: string; ids: ReadonlySet<number> }>({
    key: '',
    ids: NO_IDS,
  });
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest>({ id: null, mode: 'center' });

  const locked = run.planStatus === 'completed';
  const canExecute = can('execute') && !locked;
  const canWrite = can('writePlans') && !locked;
  const canImport = can('importAutomation') && !locked;
  const canAssign = can('assignTopics') && !locked;
  const canBulk = canExecute || canWrite || canAssign;
  const defects = useDefects(projectId, { runId: run.id }).data;

  // ------------------------------------------------------------------ filtering & grouping
  const cases = casesQ.data ?? EMPTY;
  const casesById = useMemo(() => new Map(cases.map((c) => [c.id, c])), [cases]);
  const tester = run.tester;
  const meId = user?.id ?? null;
  const filtered = useMemo(
    () => cases.filter(makeMatcher(filters, { tester }, meId)),
    [cases, filters, tester, meId],
  );
  const groups = useMemo(() => groupBySection(filtered), [filtered]);
  const navOrder = useMemo(() => groups.flatMap((g) => g.cases.map((c) => c.id)), [groups]);
  const visibleIds = useMemo(() => new Set(navOrder), [navOrder]);
  const fullPos = useMemo(() => {
    const order = groupBySection(cases).flatMap((g) => g.cases.map((c) => c.id));
    return new Map(order.map((id, i) => [id, i]));
  }, [cases]);
  const sections = useMemo(() => sectionOptions(cases), [cases]);
  const tags = useMemo(() => tagOptions(cases), [cases]);
  const assigneeOptions = useMemo(
    () => [
      { value: 'me', label: 'Assigned to me' },
      { value: 'none', label: 'Unassigned' },
      ...assignableMembers(members.data ?? []),
    ],
    [members.data],
  );
  const active = url.caseId !== null ? (casesById.get(url.caseId) ?? null) : null;

  // ------------------------------------------------------------------ selection (bulk)
  // The selection belongs to the filters it was made with; removed cases drop out of it.
  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);
  const selected = useMemo(() => {
    if (selection.key !== filtersKey) return NO_IDS;
    const kept = [...selection.ids].filter((id) => casesById.has(id));
    return kept.length === selection.ids.size ? selection.ids : new Set(kept);
  }, [selection, filtersKey, casesById]);
  const lastClicked = useRef<number | null>(null);

  const toggleSelect = useCallback(
    (id: number, range: boolean) => {
      const next = new Set(selected);
      const from = lastClicked.current === null ? -1 : navOrder.indexOf(lastClicked.current);
      const to = navOrder.indexOf(id);
      if (range && from >= 0 && to >= 0) {
        const on = !selected.has(id);
        for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
          const x = navOrder[i];
          if (x === undefined) continue;
          if (on) next.add(x);
          else next.delete(x);
        }
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      lastClicked.current = id;
      setSelection({ key: filtersKey, ids: next });
    },
    [selected, navOrder, filtersKey],
  );
  const setMany = useCallback(
    (ids: number[], on: boolean) => {
      const next = new Set(selected);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      setSelection({ key: filtersKey, ids: next });
    },
    [selected, filtersKey],
  );
  const clearSelection = useCallback(
    () => setSelection({ key: filtersKey, ids: NO_IDS }),
    [filtersKey],
  );
  // Many cases at once is work for a computer.
  const listSelection: ListSelection | undefined =
    canBulk && !phone
      ? { ids: selected, toggle: toggleSelect, setMany, allIds: navOrder }
      : undefined;

  // ------------------------------------------------------------------ navigation
  // The URL (`?case=`) updates a render later; quick key repeats continue from the intended case.
  const currentRef = useRef(url.caseId);
  useEffect(() => {
    currentRef.current = url.caseId;
  }, [url.caseId]);

  const select = useCallback(
    (id: number, mode: ScrollRequest['mode']) => {
      const rc = casesById.get(id);
      if (rc) {
        const key = pathKey(rc.sectionPath);
        setCollapsed((prev) => {
          if (!prev.has(key)) return prev;
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
      currentRef.current = id;
      setScrollRequest({ id, mode });
      update({ caseId: id });
    },
    [casesById, update],
  );

  const move = (delta: 1 | -1): boolean => {
    if (navOrder.length === 0) return false;
    const cur = currentRef.current;
    let target: number | undefined;
    const idx = cur === null ? -1 : navOrder.indexOf(cur);
    if (cur === null) target = delta > 0 ? navOrder[0] : navOrder[navOrder.length - 1];
    else if (idx >= 0) target = navOrder[idx + delta];
    else {
      // The current case is filtered out: continue from its place in the whole run.
      const pos = fullPos.get(cur) ?? -1;
      const after = navOrder.filter((id) => (fullPos.get(id) ?? 0) > pos);
      const before = navOrder.filter((id) => (fullPos.get(id) ?? 0) < pos);
      target = delta > 0 ? after[0] : before[before.length - 1];
    }
    if (target === undefined) return false;
    select(target, 'nearest');
    return true;
  };

  /** The filter the list had no untested case left in, with the number left in the run. */
  const [noneLeft, setNoneLeft] = useState<{ key: string; count: number } | null>(null);
  /** The person went to a case by hand: its result bar stays, also on a run to be judged. */
  const [editingCase, setEditingCase] = useState(false);

  const isToTest = (id: number) => casesById.get(id)?.status === 'untested' && !unsent.has(id);
  /** Opens the next untested case of the filtered list; false when it has none left. */
  const toNextUntested = (): boolean => {
    const target = nextUntested(navOrder, currentRef.current, isToTest, fullPos);
    if (target !== undefined) {
      setNoneLeft(null);
      select(target, 'nearest');
      return true;
    }
    const current = currentRef.current;
    const count = cases.filter((c) => c.id !== current && isToTest(c.id)).length;
    if (count > 0) setNoneLeft({ key: filtersKey, count });
    return false;
  };

  const onNext = () => {
    setEditingCase(false);
    // The next row of the list, passing over results that still wait to be saved.
    const step = () => {
      const at = currentRef.current === null ? -1 : (fullPos.get(currentRef.current) ?? -1);
      const target = navOrder.find((id) => (fullPos.get(id) ?? 0) > at && !unsent.has(id));
      if (target === undefined) notifyInfo('That was the last case in the list.');
      else select(target, 'nearest');
    };
    // A filter without the untested cases (a retest of NG or blocked ones) is walked row by row.
    if (filters.status.length > 0 && !filters.status.includes('untested')) return step();
    const current = currentRef.current;
    if (cases.some((c) => c.id !== current && isToTest(c.id))) toNextUntested();
    else step();
  };

  // First visit on a wide screen: open the first untested case.
  const autoSelected = useRef(false);
  useEffect(() => {
    if (autoSelected.current || !docked || url.caseId !== null || !casesQ.data) return;
    autoSelected.current = true;
    const first = navOrder.find((id) => casesById.get(id)?.status === 'untested') ?? navOrder[0];
    if (first !== undefined) {
      currentRef.current = first;
      update({ caseId: first });
    }
  }, [docked, url.caseId, casesQ.data, navOrder, casesById, update]);

  // Drafts restored from an earlier visit: drop those of removed cases or already saved values.
  const pruned = useRef(false);
  useEffect(() => {
    if (pruned.current || !casesQ.data) return;
    pruned.current = true;
    store.prune(casesQ.data, new Set(entries.filter(isUndoing).map((e) => e.runCaseId)));
  }, [casesQ.data, store, entries]);

  // Leaving or reloading the page keeps the drafts, including the time of a running timer.
  useEffect(() => {
    const onHide = () => store.persist();
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [store]);

  // Idle detection: stop the timers after `idleMinutes` without activity (0 = off, and off until
  // the setting has arrived).
  useEffect(() => {
    timer.setIdleMinutes(idleMinutes);
  }, [timer, idleMinutes]);
  useEffect(() => {
    const touch = () => timer.touch();
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, touch, { passive: true });
    document.addEventListener('visibilitychange', touch);
    const check = window.setInterval(() => timer.check(), IDLE_CHECK_MS);
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, touch);
      document.removeEventListener('visibilitychange', touch);
      window.clearInterval(check);
    };
  }, [timer]);

  // ------------------------------------------------------------------ undo of the last save
  /** Rises when an undo gave a case its typed values back: the case panel reads them anew. */
  const [restored, setRestored] = useState(0);
  const onRestored = useCallback(
    (runCaseId: number) => {
      update({ caseId: runCaseId });
      setRestored((n) => n + 1);
    },
    [update],
  );
  useUndoSave({ projectId, runId: run.id, store, onRestored });

  // ------------------------------------------------------------------ keyboard shortcuts
  const queued = entries.some((e) => e.runId === run.id && (isUnsent(e) || e.state === 'refused'));
  const toJudge =
    canWrite &&
    run.judgement === null &&
    run.counts.untested === 0 &&
    totalOf(run.counts) > 0 &&
    !queued;
  const judging = toJudge && !editingCase;
  const [tab, setTab] = useState<SideTab>('cases');
  /** The unit editor holds changes: leaving its tab asks first. */
  const unitDirty = useRef(false);
  const changeTab = (next: SideTab, then?: () => void) => {
    if (next === tab) return then?.();
    const go = () => {
      unitDirty.current = false;
      setTab(next);
      then?.();
    };
    if (tab === 'unit' && unitDirty.current) askToClose(go);
    else go();
  };

  // Only going to another case brings the result keys back on a run that waits to be judged.
  const moveByHand = (delta: 1 | -1) => {
    const moved = move(delta);
    if (moved) setEditingCase(true);
    return moved;
  };
  const untestedByHand = () => {
    if (toNextUntested()) setEditingCase(true);
  };
  const { formRef, attachForm } = useRunKeys({
    currentRef,
    canExecute: canExecute && !judging,
    move: moveByHand,
    nextUntested: untestedByHand,
    // One level per press: the field being typed in, the panel, the focus view.
    onEscape: (target) => {
      if (!focus) return false;
      if (isTextEntry(target)) (target as HTMLElement).blur();
      else if (tab !== 'cases') changeTab('cases');
      else update({ focus: false });
      return true;
    },
    onFocusKey: inline ? () => update({ focus: !focus }) : undefined,
    onViewAll: focus ? () => changeTab(tab === 'unit' ? 'cases' : 'unit') : undefined,
  });

  // ------------------------------------------------------------------ render
  const getDraft = useCallback(() => formRef.current?.getDraft() ?? null, [formRef]);
  const openCase = useCallback(
    (id: number) => {
      setEditingCase(true);
      setListOpen(false);
      select(id, 'nearest');
    },
    [select],
  );
  const closeCase = useCallback(() => update({ caseId: null }), [update]);
  const closeDialog = () => setDialog(null);

  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const messages: BarMessage[] = [];
  if (noneLeft && noneLeft.key === filtersKey) {
    messages.push({
      key: 'none-left',
      node: (
        <p role="status" className="flex flex-wrap items-center gap-x-3 text-sm">
          {t('No untested case in this filter · {count} more in the run', {
            count: noneLeft.count,
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7"
            onClick={() => update(NO_FILTERS)}
          >
            {t('Clear filters')}
          </Button>
        </p>
      ),
    });
  }
  const barValue: RunBarContextValue = {
    slot,
    judging,
    messages,
    onEditCase: () => setEditingCase(true),
  };

  // Widths of the two panes and the divider (the list's share is unknown until the options arrive).
  const splitStyle = {
    '--run-handle': `${SPLIT_HANDLE_PX}px`,
    ...(split.percent === null
      ? {}
      : { '--run-list-fr': `${split.percent}fr`, '--run-case-fr': `${100 - split.percent}fr` }),
  } as CSSProperties;

  const detail = active ? (
    <RunCasePanel
      key={`${active.id}:${restored}`}
      rc={active}
      run={run}
      store={store}
      editable={canExecute}
      canDefects={can('writeDefects')}
      canComment={can('comment')}
      onNext={onNext}
      onClose={docked ? undefined : closeCase}
      formRef={attachForm}
      getDraft={getDraft}
    />
  ) : url.caseId !== null && casesQ.data ? (
    <MissingRunCase onClose={closeCase} />
  ) : casesQ.isPending ? (
    <Loading />
  ) : (
    <EmptyState
      icon={<MousePointerClick className="size-6" strokeWidth={1.6} />}
      title={t('Select a case')}
      description={t('Pick a case in the list to record its result. Move with J / K (or ↓ / ↑).')}
    />
  );

  let listBody;
  if (casesQ.isPending)
    listBody = <p className="p-4 text-sm text-muted-foreground">{t('Loading cases…')}</p>;
  else if (casesQ.isError && !casesQ.data)
    listBody = (
      <div className="p-4">
        <ErrorAlert error={casesQ.error} onRetry={() => void casesQ.refetch()} />
      </div>
    );
  else if (cases.length === 0)
    listBody = (
      <EmptyState
        icon={<ListPlus className="size-6" strokeWidth={1.6} />}
        title={t('No cases in this run')}
        description={t("Add cases from the suite's library to start testing.")}
        action={
          canWrite && !phone ? (
            <Button onClick={() => setDialog('add')}>
              <ListPlus />

              {t('Add cases')}
            </Button>
          ) : undefined
        }
      />
    );
  else if (filtered.length === 0)
    listBody = (
      <EmptyState
        compact
        icon={<SearchX className="size-6" strokeWidth={1.6} />}
        title={t('No cases match')}
        description={t('Change or clear the filters.')}
      />
    );
  else
    listBody = (
      <RunCaseList
        groups={groups}
        collapsed={collapsed}
        onToggleGroup={(key) =>
          setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
          })
        }
        onCollapseAll={(collapse) =>
          setCollapsed(collapse ? new Set(groups.map((g) => g.key)) : new Set())
        }
        activeId={url.caseId}
        onOpen={openCase}
        selection={listSelection}
        draftIds={draftIds}
        unsent={unsent}
        scrollRequest={scrollRequest}
      />
    );

  const staleAt = staleSince ?? (casesQ.isError && casesQ.data ? casesQ.dataUpdatedAt : null);
  const readOnly = locked ? 'completed' : can('execute') ? null : 'role';
  // The panel of the open case brings its own bar; otherwise the page's bar is shown.
  const panelHasBar = active !== null && canExecute;
  const bar = (
    <div
      ref={setSlot}
      data-run-bar
      className={cn(
        'min-w-0 border border-border bg-card px-3 py-2 empty:hidden',
        !phone && (inline || url.caseId === null)
          ? 'rounded-xl shadow-xs'
          : 'border-x-0 border-b-0',
        !docked && url.caseId === null && 'sticky bottom-0 z-[3]',
      )}
    >
      {!panelHasBar && (
        <PageBar
          run={run}
          readOnly={readOnly}
          judging={judging}
          messages={messages}
          onEditCase={barValue.onEditCase}
        />
      )}
    </div>
  );
  const caseIndex = url.caseId === null ? -1 : navOrder.indexOf(url.caseId);
  // One element for the three places: in the focus head it is bare.
  const positionRow = navOrder.length > 0 && url.caseId !== null && (
    <PositionRow
      index={caseIndex}
      count={navOrder.length}
      onPrevious={() => moveByHand(-1)}
      onNext={() => moveByHand(1)}
      onNextUntested={untestedByHand}
      bare={focus}
    />
  );
  const folded = phone ? !listOpen && tab === 'cases' : focus && listHidden && tab === 'cases';

  const casePane = (
    <>
      <div className="flex flex-none flex-col gap-2 border-b p-3">
        <RunCaseToolbar
          filters={filters}
          onChange={(patch) => update(patch)}
          counts={run.counts}
          assigneeOptions={assigneeOptions}
          tags={tags}
          sections={sections}
          shown={filtered.length}
          total={cases.length}
          keepTextOnEscape={focus}
        />
        {active && !visibleIds.has(active.id) && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted px-3 py-1.5"
          >
            <p className="text-sm">
              <MonoId>{active.displayId}</MonoId>{' '}
              {t('stays open but the filters hide it in the list.')}
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => {
                setScrollRequest({ id: active.id, mode: 'center' });
                update(NO_FILTERS);
              }}
            >
              {t('Clear filters')}
            </Button>
          </div>
        )}
        {canBulk && selected.size > 0 && (
          <RunBulkBar
            runId={run.id}
            ids={[...selected]}
            casesById={casesById}
            canExecute={canExecute}
            canAssign={canAssign}
            canRemove={canWrite}
            onDone={clearSelection}
          />
        )}
      </div>
      <div className="min-h-0 flex-1">{listBody}</div>
    </>
  );

  return (
    <RunTimerContext.Provider value={timer}>
      <RunBarProvider value={barValue}>
        <div
          data-run-frame
          style={{ '--run-min-work': MIN_WORK } as CSSProperties}
          data-run-focus={focus || undefined}
          data-run-phone={phone || undefined}
          className={
            inline
              ? cn(
                  'fixed inset-x-0 bottom-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(var(--run-min-work),1fr)_auto] gap-2 overflow-y-auto overscroll-contain bg-background p-3',
                  // The focus view lies over the app's header and menu, under dialogs and menus.
                  focus ? 'top-0 z-[45]' : 'top-[61px] z-[1] lg:left-60',
                )
              : phone
                ? 'fixed inset-x-0 top-[61px] bottom-0 z-[1] grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] bg-background'
                : 'flex flex-col gap-3'
          }
        >
          <div className="flex min-w-0 flex-col gap-2">
            {phone ? (
              <PhoneHead
                run={run}
                tab={tab}
                onTab={changeTab}
                onList={() => setListOpen(true)}
                onRerun={canWrite ? () => setDialog('rerun') : undefined}
                onDuplicate={canWrite ? () => setDialog('duplicate') : undefined}
              />
            ) : focus ? (
              <FocusHead
                run={run}
                position={positionRow}
                listHidden={listHidden}
                onToggleList={() => {
                  if (!listHidden && tab !== 'cases') changeTab('cases', () => setListHidden(true));
                  else setListHidden(!listHidden);
                }}
                onLeave={() => update({ focus: false })}
              />
            ) : (
              <RunHead
                run={run}
                actions={{
                  onEdit: canWrite ? () => setDialog('edit') : undefined,
                  onAddCases: canWrite ? () => setDialog('add') : undefined,
                  onRerun: canWrite ? () => setDialog('rerun') : undefined,
                  onDuplicate: canWrite ? () => setDialog('duplicate') : undefined,
                  onJunit: canImport ? () => setDialog('junit') : undefined,
                  onFocus: inline ? () => update({ focus: true }) : undefined,
                }}
              />
            )}
            {staleAt !== null && (
              <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-warning">
                {t('Data from {time}', {
                  time: new Date(staleAt).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                })}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7"
                  onClick={() => {
                    onReload();
                    void casesQ.refetch();
                  }}
                >
                  {t('Try again')}
                </Button>
              </p>
            )}
            {!phone && (
              <RunStrip
                run={run}
                statusFilter={filters.status}
                onStatusFilter={(status) => {
                  changeTab('cases', () => update({ status }));
                }}
                tab={tab}
                onTab={changeTab}
                variant={focus ? 'focus' : 'normal'}
              />
            )}
          </div>

          <div
            ref={workRef}
            data-run-split
            style={splitStyle}
            className={cn(
              'grid min-h-0 grid-cols-[minmax(0,1fr)]',
              inline
                ? 'grid-cols-[minmax(0,var(--run-list-fr,1fr))_var(--run-handle)_minmax(0,var(--run-case-fr,1fr))] grid-rows-[minmax(0,1fr)]'
                : phone
                  ? 'grid-rows-[minmax(0,1fr)]'
                  : 'h-[70vh]',
              focus && folded && 'grid-cols-[0px_0px_minmax(0,1fr)]',
            )}
          >
            <SidePanel
              tab={tab}
              onTab={changeTab}
              hidden={folded}
              onShowCases={() => (phone ? setListOpen(true) : setListHidden(false))}
              // Phone: over the whole page under the app's header.
              className={
                phone ? 'fixed inset-x-0 top-[61px] bottom-0 z-[46] rounded-none' : undefined
              }
              onClose={phone ? () => changeTab('cases', () => setListOpen(false)) : undefined}
              caseCount={cases.length}
              defectCount={defects?.total}
              cases={
                <section
                  aria-label={t('Cases in this run')}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  {casePane}
                </section>
              }
              unit={
                <RunEnvironment
                  run={run}
                  canChangeUnit={canExecute}
                  onRerun={canWrite ? () => setDialog('rerun') : undefined}
                  onEdit={canWrite && !phone ? () => setDialog('edit') : undefined}
                  dirtyRef={unitDirty}
                />
              }
              time={
                <div className="flex flex-col gap-3">
                  {canExecute && (
                    <div className="flex flex-wrap gap-2">
                      <RunTimerButton timer={timer} />
                      <Button type="button" variant="outline" onClick={() => setDialog('time')}>
                        <Clock />
                        {t('Log time')}
                      </Button>
                    </div>
                  )}
                  <RunTimeCard run={run} />
                </div>
              }
              defects={<RunDefectsCard projectId={projectId} runId={run.id} />}
            />

            {inline && (
              <SplitResizer
                percent={split.percent}
                bounds={split.bounds}
                step={split.step}
                trackPx={split.trackPx}
                onChange={split.setPercent}
                onCommit={saveSplit}
                className={cn(folded && 'invisible')}
              />
            )}

            {docked && (
              <div
                className={cn(
                  'flex min-h-0 min-w-0 flex-col overflow-clip bg-card',
                  !phone && 'rounded-xl border',
                )}
              >
                {!focus && positionRow}
                {/* Keyed by the case: a new case starts scrolled to the top. */}
                <section
                  key={url.caseId ?? 'none'}
                  aria-label={t('Selected case')}
                  data-run-panel
                  className="@container/case relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-5 max-md:px-3"
                >
                  {detail}
                </section>
              </div>
            )}
          </div>

          {(docked || url.caseId === null) && bar}
        </div>

        {!docked && (
          <Sheet open={url.caseId !== null} onOpenChange={(o) => !o && closeCase()}>
            <SheetContent
              side="right"
              data-page-shortcuts
              className="w-full gap-0 overflow-hidden p-0 sm:max-w-[720px] [&>button:last-child]:hidden"
            >
              <SheetTitle className="sr-only">{t('Selected case')}</SheetTitle>
              <SheetDescription className="sr-only">
                {t('Record the result of the selected run case')}
              </SheetDescription>
              {positionRow}
              <div
                data-run-panel
                className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-5"
              >
                {detail}
              </div>
              {url.caseId !== null && bar}
            </SheetContent>
          </Sheet>
        )}
      </RunBarProvider>

      <RunPageForms run={run} open={dialog} onClose={closeDialog} />
      <AddCasesDialog open={dialog === 'add'} run={run} onClose={closeDialog} />
      <JunitImportDialog open={dialog === 'junit'} run={run} onClose={closeDialog} />
      <LogTimeDialog open={dialog === 'time'} run={run} onClose={closeDialog} />
      {canExecute && (
        <AwayDialog timer={timer} onCount={(seconds) => formRef.current?.addWaiting(seconds)} />
      )}
    </RunTimerContext.Provider>
  );
}
