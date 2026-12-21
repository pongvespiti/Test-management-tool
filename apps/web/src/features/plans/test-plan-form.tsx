'use client';

import {
  EMPTY_LIBRARY,
  PLAN_REVIEW_TOPIC,
  type AttachmentDTO,
  type PlanDTO,
  type TestPlanDocDTO,
  type DeviceTable,
  type TestPlanItemDTO,
  type TestPlanTopicDTO,
  shownDeviceTable,
} from '@tmt/shared';
import {
  ArrowDown,
  ArrowUp,
  ClipboardList,
  Copy,
  EyeOff,
  FileSpreadsheet,
  MessageSquarePlus,
  Pencil,
  Printer,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { PlanColumnsMenu, useHiddenPlanColumns } from './plan-columns-menu';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { HEAD_ROW, SectionCard, TH } from '@/features/reports/report-ui';
import { attachmentUrl, useComments } from '@/services/collab';
import { usePlans } from '@/services/plans';
import { usePlanReviews } from '@/services/reviews';
import { useEditTestPlan, useTestPlan, type TestPlanEdit } from '@/services/test-plan';
import { formatDate } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { Composer, ReportComments } from './report-comments';
import { ReviewBar, ReviewPill } from './review-bar';
import { DeviceTableSheet } from './device-table-sheet';
import { DeviceTableView, withCell } from './device-table-view';
import { DeviceTableFooter } from './device-table-footer';
import { DeviceTableViews, summaryText } from './device-table-views';
import {
  DeviceViewBar,
  DeviceViewContext,
  useDeviceView,
  useDeviceViewState,
} from './device-view-bar';
import { TestPlanRowDialog } from './test-plan-row-dialog';

const RESULT_TONES: Record<string, { fg: string; bg: string }> = {
  PASS: { fg: '#2B8A3E', bg: '#EBFBEE' },
  'PASS WITH CONDITION': { fg: '#0B7285', bg: '#E3FAFC' },
  'NOT PASS': { fg: '#C92A2A', bg: '#FFF5F5' },
  'IN PROGRESS': { fg: '#E67700', bg: '#FFF9DB' },
};
const GREY = 'bg-[#D9D9D9]/70';

const FIELD_LABELS = {
  subTopic: 'Sub topic',
  purpose: 'Purpose',
  category: 'Test category',
  environment: 'Test environment',
  device: 'Device under test',
  pic: 'PIC',
  result: 'Result',
  docNo: 'Doc No.',
  remark: 'Remark',
} as const;

const NO_COMPARE = '__none__';

/** How a row differs from the same topic + sub-topic of the compared step. */
export interface RowDiff {
  isNew: boolean;
  changed: Set<string>;
}

const COMPARED = [
  'purpose',
  'category',
  'environment',
  'device',
  'pic',
  'docNo',
  'remark',
] as const;

/** Rows are matched by topic and sub-topic name (case and spaces do not matter). */
export function buildDiff(
  other: TestPlanDocDTO | null,
): (topic: string, row: TestPlanItemDTO) => RowDiff | null {
  if (!other) return () => null;
  const norm = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
  const key = (topic: string, sub: string) => `${norm(topic)}|${norm(sub)}`;
  const byKey = new Map<string, TestPlanItemDTO>();
  for (const t of other.topics) for (const r of t.rows) byKey.set(key(t.name, r.subTopic), r);
  const value = (r: TestPlanItemDTO, f: (typeof COMPARED)[number]) =>
    f === 'device' || f === 'pic' || f === 'docNo' ? r.shown[f] : r[f];
  return (topic, row) => {
    const before = byKey.get(key(topic, row.subTopic));
    if (!before) return { isNew: true, changed: new Set() };
    const changed = new Set<string>(
      COMPARED.filter((f) => value(before, f).trim() !== value(row, f).trim()),
    );
    if (before.notTested !== row.notTested) changed.add('subTopic');
    return { isNew: false, changed };
  };
}

/** Number of open comments on a cell. */
function OpenCount({ n }: { n: number }) {
  const t = useT();
  if (n === 0) return null;
  return (
    <span
      className="absolute top-1 right-1 rounded-full bg-[#F59F00] px-1.5 text-[10px] font-bold text-white"
      aria-label={t(n > 1 ? '{count} open comments' : '{count} open comment', { count: n })}
    >
      {n}
    </span>
  );
}

function Generated() {
  const t = useT();
  return (
    <span className="ml-1 rounded bg-[#E7F5FF] px-1 text-[10px] font-semibold text-[#1864AB]">
      {t('from runs')}
    </span>
  );
}

/** Device under test: a table (stored or from the runs) or the typed text, with its footer. */
function DeviceCell({
  row,
  editable,
  onSave,
  onReset,
}: {
  row: TestPlanItemDTO;
  editable: boolean;
  onSave: (table: DeviceTable) => Promise<boolean>;
  onReset: () => void;
}) {
  const t = useT();
  const view = useDeviceView();
  const [own, setOwn] = useState<{ global: boolean; collapsed: boolean } | null>(null);
  const table = shownDeviceTable(row);
  if (!table)
    return (
      <>
        {row.shown.device}
        {!row.device && row.shown.device && <Generated />}
      </>
    );
  const globalCollapsed = view?.collapsed ?? false;
  // A row's own choice holds until "Collapse all" / "Expand all" is switched again.
  const collapsed = own && own.global === globalCollapsed ? own.collapsed : globalCollapsed;
  const edited = row.deviceTableEdited;
  const label = t('Device under test of {no} {subTopic}', { no: row.no, subTopic: row.subTopic });
  const onSaveCell = editable
    ? (ri: number, ci: number, value: string) => void onSave(withCell(table, ri, ci, value))
    : undefined;
  return (
    <div className="flex flex-col items-start gap-1.5">
      {!collapsed &&
        (view ? (
          <DeviceTableViews
            table={table}
            view={view.view}
            settings={view.settings}
            library={view.library}
            runs={row.deviceRuns}
            axes={view.axes}
            label={label}
            onSaveCell={onSaveCell}
            onShowAll={() => view.showAll(row, table)}
          />
        ) : (
          <DeviceTableView table={table} label={label} onSaveCell={onSaveCell} />
        ))}
      <DeviceTableFooter
        edited={!!row.deviceTable}
        editedBy={edited?.by?.displayName}
        summary={summaryText(table, view?.library ?? EMPTY_LIBRARY)}
        collapsed={collapsed}
        onToggle={() => setOwn({ global: globalCollapsed, collapsed: !collapsed })}
        onReset={editable && row.deviceTable ? onReset : undefined}
      />
    </div>
  );
}

function Pictures({ list }: { list: AttachmentDTO[] }) {
  const { projectId } = useProject();
  if (list.length === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-1">
      {list.map((a) => (
        <a key={a.id} href={attachmentUrl(projectId, a.id)} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
          <img
            src={attachmentUrl(projectId, a.id)}
            alt={a.fileName}
            className="max-h-28 max-w-[220px] rounded border bg-white object-contain"
          />
        </a>
      ))}
    </div>
  );
}

/**
 * The plan's own test plan document: topics and sub-topics as the team writes them, every cell
 * editable, grey rows for what this step does not test, values from the linked suites' runs.
 */
export function TestPlanFormView({
  plan,
  editable,
  onExport,
}: {
  plan: PlanDTO;
  editable: boolean;
  onExport: () => void;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const doc = useTestPlan(projectId, plan.id);
  const edit = useEditTestPlan(projectId, plan.id);
  const reviews = usePlanReviews(projectId, plan.id);
  const [editing, setEditing] = useState<TestPlanItemDTO | null>(null);
  const [allOf, setAllOf] = useState<{ row: TestPlanItemDTO; table: DeviceTable } | null>(null);
  const dut = useDeviceViewState((row, table) => setAllOf({ row, table }));
  const [copying, setCopying] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [compareWith, setCompareWith] = useState<number | null>(null);
  const other = useTestPlan(projectId, compareWith);
  const otherPlans = (usePlans(projectId).data ?? []).filter((p) => p.id !== plan.id);
  const diffOf = useMemo(() => buildDiff(other.data ?? null), [other.data]);
  const [cellComment, setCellComment] = useState<{ anchor: string; label: string } | null>(null);
  const reviewOf = (topic: string) =>
    reviews.data?.find((r) => r.topic.toLowerCase() === topic.toLowerCase());
  const planReview = reviewOf(PLAN_REVIEW_TOPIC);
  const topics = doc.data?.topics ?? [];
  const columns = useHiddenPlanColumns();
  const hidden = columns.hidden;
  const rowsOf = topics.flatMap((topic) => topic.rows);
  const emptyColumns = new Set(
    [
      ['Purpose', 'purpose'],
      ['Test category', 'category'],
    ].flatMap(([title, field]) =>
      rowsOf.length > 0 && rowsOf.every((r) => !r[field as 'purpose' | 'category']) ? [title!] : [],
    ),
  );
  const comments = useComments(projectId, 'topic_report', planReview?.id ?? null);
  const openByAnchor = new Map<string, number>();
  for (const c of comments.data ?? []) {
    if (c.anchor && c.parentId === null && !c.resolvedAt)
      openByAnchor.set(c.anchor, (openByAnchor.get(c.anchor) ?? 0) + 1);
  }
  const openAt = (anchor: string) => openByAnchor.get(anchor) ?? 0;
  const anchorLabel = (anchor: string): string | null => {
    const topicMatch = /^topic:(\d+)$/.exec(anchor);
    if (topicMatch) {
      const topic = topics.find((x) => x.id === Number(topicMatch[1]));
      return topic ? `Topic ${topic.no} ${topic.name}` : null;
    }
    const m = /^row:(\d+):(\w+)$/.exec(anchor);
    const r = m && topics.flatMap((topic) => topic.rows).find((x) => x.id === Number(m[1]));
    return r && m
      ? `${r.no} ${r.subTopic} · ${FIELD_LABELS[m[2] as keyof typeof FIELD_LABELS] ?? m[2]}`
      : null;
  };
  const jumpTo = (anchor: string) => {
    const el = document.querySelector<HTMLElement>(`[data-anchor="${anchor}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    el.animate?.([{ outline: '3px solid #F59F00' }, { outline: '3px solid transparent' }], {
      duration: 1600,
    });
  };

  const run = async (e: TestPlanEdit, done?: string) => {
    try {
      await edit.mutateAsync(e);
      if (done) notifySuccess(done);
      return true;
    } catch (err) {
      notifyError(err, 'Could not save the test plan');
      return false;
    }
  };

  const addTopic = () => {
    const name = window.prompt('Name of the new topic');
    if (name?.trim()) void run({ kind: 'addTopic', name: name.trim() });
  };

  return (
    <div className="flex flex-col gap-4">
      <ReviewBar
        plan={plan}
        topic={PLAN_REVIEW_TOPIC}
        review={planReview}
        name="Test plan"
        beforeSign={() => {
          const rows = topics.flatMap((topic) => topic.rows);
          const unmarked = rows.filter((r) => !r.leadReviewed && !r.managerReviewed).length;
          const open = planReview?.openComments ?? 0;
          const parts = [
            unmarked > 0 && `${unmarked} row(s) are not marked as reviewed`,
            open > 0 && `${open} comment(s) are still open`,
          ].filter(Boolean);
          return parts.length ? `${parts.join(' and ')}.` : null;
        }}
      />
      <SectionCard
        title={t('Test plan')}
        subtitle={t(
          'The document of this step: click a row to edit it. Grey rows are not tested in this step; their data is kept for the next steps.',
        )}
        actions={
          <>
            <PlanColumnsMenu
              hidden={hidden}
              onToggle={columns.toggle}
              onShowAll={columns.showAll}
            />
            {can('commentReports') && (
              <Button
                variant={reviewMode ? 'secondary' : 'outline'}
                aria-pressed={reviewMode}
                onClick={() => setReviewMode((v) => !v)}
              >
                <MessageSquarePlus />
                {reviewMode ? t('Review mode: click a cell') : t('Review mode')}
              </Button>
            )}
            {editable && !reviewMode && (
              <>
                <Button variant="outline" onClick={() => setCopying(true)}>
                  <Copy />

                  {t('Copy from step…')}
                </Button>
                <Button variant="outline" onClick={addTopic}>
                  <Plus />

                  {t('Topic')}
                </Button>
              </>
            )}
            <Select
              value={compareWith ? String(compareWith) : NO_COMPARE}
              onValueChange={(v) => setCompareWith(v === NO_COMPARE ? null : Number(v))}
            >
              <SelectTrigger aria-label={t('Compare with step')} className="w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_COMPARE}>{t('No comparison')}</SelectItem>
                {otherPlans.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {t('Compare with {docNo} · {title}', { docNo: p.docNo, title: p.title })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {compareWith && (
              <Button variant="ghost" asChild>
                <Link href={routes.testPlanForm(projectId, compareWith)}>
                  {t('Open that step')}
                </Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link href={routes.testPlanPrint(projectId, plan.id)}>
                <Printer />

                {t('Print / PDF')}
              </Link>
            </Button>
            <Button variant="outline" onClick={onExport}>
              <FileSpreadsheet />

              {t('Export test plan')}
            </Button>
          </>
        }
        flush
      >
        {doc.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : doc.isError ? (
          <div className="px-5 pb-5">
            <ErrorAlert error={doc.error} onRetry={() => void doc.refetch()} />
          </div>
        ) : topics.length === 0 ? (
          <EmptyState
            compact
            icon={<ClipboardList className="size-6" strokeWidth={1.6} />}
            title={t('No topics yet')}
            description={t(
              'Copy the test plan of an earlier step, add a topic, or add test runs to the plan.',
            )}
          />
        ) : (
          <DeviceViewContext.Provider value={dut.state}>
            <DeviceViewBar
              state={dut.state}
              tables={topics.flatMap((topic) =>
                topic.rows.flatMap((r) => {
                  const table = shownDeviceTable(r);
                  return table ? [table] : [];
                }),
              )}
              onView={dut.setView}
              onAxes={dut.setAxes}
              onCollapsed={dut.setCollapsed}
            />
            <ScrollEdges>
              <ScrollArea type="auto" className="[&_[data-slot=table-container]]:overflow-visible">
                <Table className="min-w-max">
                  <TableHeader>
                    <TableRow className={HEAD_ROW}>
                      {[
                        'No.',
                        'Topic',
                        'Sub No.',
                        'Sub topic',
                        'Purpose',
                        'Test category',
                        'Test environment',
                        'Device under test',
                        'PIC',
                        'Result',
                        'Doc No.',
                        'Remark',
                        'Report',
                      ]
                        .filter((h) => !hidden.has(h))
                        .map((h) => (
                          <TableHead
                            key={h}
                            className={cn(
                              TH,
                              h === 'No.' && 'pl-5',
                              (h === 'No.' || h === 'Topic' || h === 'Sub No.') && 'text-center',
                              // Only the sub-topic stays in view while the rest scrolls.
                              h === 'Sub topic' &&
                                'sticky left-0 z-20 shadow-[1px_0_0_var(--border)]',
                              // A column nobody filled in stays narrow: its title wraps.
                              emptyColumns.has(h) &&
                                'w-20 min-w-0 text-center leading-tight whitespace-normal',
                            )}
                          >
                            {h}
                          </TableHead>
                        ))}
                      <TableHead className={cn(TH, 'pr-5')}>
                        <span className="sr-only">{t('Actions')}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topics.map((topic, ti) => (
                      <TopicRows
                        key={topic.id}
                        topic={topic}
                        emptyColumns={emptyColumns}
                        hidden={hidden}
                        first={ti === 0}
                        last={ti === topics.length - 1}
                        editable={editable}
                        onEdit={setEditing}
                        run={run}
                        reviewOf={reviewOf}
                        reviewMode={reviewMode}
                        diffOf={(r) => diffOf(topic.name, r)}
                        openAt={openAt}
                        onCell={(anchor, label) => setCellComment({ anchor, label })}
                      />
                    ))}
                  </TableBody>
                </Table>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </ScrollEdges>
          </DeviceViewContext.Provider>
        )}
      </SectionCard>
      <DeviceTableSheet
        row={allOf?.row ?? null}
        table={allOf?.table ?? null}
        library={dut.state.library}
        onClose={() => setAllOf(null)}
      />
      <ReportComments
        plan={plan}
        topic={PLAN_REVIEW_TOPIC}
        review={planReview}
        anchorLabel={anchorLabel}
        onJump={jumpTo}
      />
      <Dialog open={cellComment !== null} onOpenChange={(o) => !o && setCellComment(null)}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{t('Comment on {label}', { label: cellComment?.label })}</DialogTitle>
            <DialogDescription>
              {t(
                'The cell stays yellow until the comment is marked fixed. Add a picture and draw on it to point at the spot.',
              )}
            </DialogDescription>
          </DialogHeader>
          {cellComment && (
            <Composer
              plan={plan}
              topic={PLAN_REVIEW_TOPIC}
              reviewId={planReview?.id ?? null}
              anchor={cellComment.anchor}
              autoFocus
              onDone={() => setCellComment(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <TestPlanRowDialog
        row={editing}
        suites={doc.data?.suites ?? []}
        planId={plan.id}
        onClose={() => setEditing(null)}
        onChanged={(next: TestPlanDocDTO) => {
          const fresh = next.topics
            .flatMap((topic) => topic.rows)
            .find((r) => r.id === editing?.id);
          if (fresh) setEditing(fresh);
        }}
      />
      <CopyDialog
        open={copying}
        plan={plan}
        hasRows={topics.length > 0}
        onClose={() => setCopying(false)}
        onCopy={async (fromPlanId) => {
          if (await run({ kind: 'copy', fromPlanId }, 'Test plan copied.')) setCopying(false);
        }}
      />
    </div>
  );
}

function TopicRows({
  topic,
  emptyColumns,
  hidden,
  first,
  last,
  editable,
  onEdit,
  run,
  reviewOf,
  reviewMode,
  diffOf,
  openAt,
  onCell,
}: {
  topic: TestPlanTopicDTO;
  /** Titles of columns nobody filled in: their header and “—” are centered. */
  emptyColumns: ReadonlySet<string>;
  /** Titles of columns the user chose to hide. */
  hidden: ReadonlySet<string>;
  first: boolean;
  last: boolean;
  editable: boolean;
  onEdit: (row: TestPlanItemDTO) => void;
  run: (e: TestPlanEdit, done?: string) => Promise<boolean>;
  reviewOf: (topic: string) => Parameters<typeof ReviewPill>[0]['review'];
  reviewMode: boolean;
  diffOf: (row: TestPlanItemDTO) => RowDiff | null;
  openAt: (anchor: string) => number;
  onCell: (anchor: string, label: string) => void;
}) {
  const t = useT();
  const span = Math.max(1, topic.rows.length);
  const hiddenInBody = [
    'Purpose',
    'Test category',
    'Test environment',
    'PIC',
    'Result',
    'Doc No.',
    'Remark',
  ].filter((c) => hidden.has(c)).length;
  // With several sub-topics the topic sits in the middle of them; with one it lines up at the top.
  const valign = span > 1 ? 'align-middle' : 'align-top';
  // Rows marked “Not tested in this step” show on one line until opened (screen only).
  const [shown, setShown] = useState<ReadonlySet<TestPlanItemDTO['id']>>(new Set());
  const toggleShown = (id: TestPlanItemDTO['id']) =>
    setShown((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const topicCells = (
    <>
      <TableCell
        rowSpan={span}
        className={cn(
          'w-12 min-w-12 pl-5 text-center font-semibold text-muted-foreground tabular-nums',
          valign,
          // The topic cell also holds a row of tool icons; pad so the number sits on the name line.
          span > 1 && editable && !reviewMode && 'pb-10',
        )}
      >
        {topic.no}
      </TableCell>
      <TableCell
        rowSpan={span}
        data-anchor={`topic:${topic.id}`}
        className={cn(
          'max-w-[200px] min-w-[150px] text-center whitespace-normal',
          valign,
          openAt(`topic:${topic.id}`) > 0 && 'bg-[#FFF3BF]',
          reviewMode && 'cursor-crosshair',
        )}
        onClick={
          reviewMode
            ? () => onCell(`topic:${topic.id}`, `Topic ${topic.no} ${topic.name}`)
            : undefined
        }
      >
        <div className="font-semibold">{topic.name}</div>
        <OpenCount n={openAt(`topic:${topic.id}`)} />
        {editable && !reviewMode && (
          <div className="mt-1 flex flex-wrap justify-center gap-0.5">
            <IconButton
              label={t('Rename topic {name}', { name: topic.name })}
              className="size-7"
              onClick={() => {
                const name = window.prompt('Topic name', topic.name);
                if (name?.trim() && name.trim() !== topic.name)
                  void run({ kind: 'renameTopic', topicId: topic.id, name: name.trim() });
              }}
            >
              <Pencil className="size-3.5" />
            </IconButton>
            <IconButton
              label={t('Add a sub-topic to {name}', { name: topic.name })}
              className="size-7"
              onClick={() => void run({ kind: 'addRow', topicId: topic.id })}
            >
              <Plus className="size-3.5" />
            </IconButton>
            {!first && (
              <IconButton
                label={t('Move topic {name} up', { name: topic.name })}
                className="size-7"
                onClick={() => void run({ kind: 'moveTopic', topicId: topic.id, direction: 'up' })}
              >
                <ArrowUp className="size-3.5" />
              </IconButton>
            )}
            {!last && (
              <IconButton
                label={t('Move topic {name} down', { name: topic.name })}
                className="size-7"
                onClick={() =>
                  void run({ kind: 'moveTopic', topicId: topic.id, direction: 'down' })
                }
              >
                <ArrowDown className="size-3.5" />
              </IconButton>
            )}
            <IconButton
              label={t('Delete topic {name}', { name: topic.name })}
              className="size-7"
              onClick={() =>
                confirmDelete(`topic ${topic.name} and its ${topic.rows.length} sub-topic(s)`, () =>
                  run({ kind: 'deleteTopic', topicId: topic.id }),
                )
              }
            >
              <Trash2 className="size-3.5" />
            </IconButton>
          </div>
        )}
      </TableCell>
    </>
  );

  if (topic.rows.length === 0) {
    return (
      <TableRow className="hover:bg-transparent">
        {topicCells}
        <TableCell colSpan={12} className="text-sm text-muted-foreground">
          {t('No sub-topics — add one with +.')}
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {topic.rows.map((r, i) => {
        const grey = r.notTested && GREY;
        const cell = cn('align-top whitespace-pre-line', grey, editable && 'cursor-pointer');
        const open = editable ? () => onEdit(r) : undefined;
        const diff = diffOf(r);
        // Review mode: a click comments on the cell; otherwise it edits the row.
        const cellProps = (field: keyof typeof FIELD_LABELS, extra: string) => {
          const anchor = `row:${r.id}:${field}`;
          return {
            'data-anchor': anchor,
            className: cn(
              cell,
              'relative',
              extra,
              openAt(anchor) > 0 && 'bg-[#FFF3BF]',
              diff?.changed.has(field) && 'ring-2 ring-[#339AF0] ring-inset',
              reviewMode &&
                'cursor-crosshair hover:outline-2 hover:-outline-offset-2 hover:outline-[#F59F00]',
            ),
            onClick: reviewMode
              ? () => onCell(anchor, `${r.no} ${r.subTopic} · ${FIELD_LABELS[field]}`)
              : open,
          };
        };
        const tailCells = (
          <>
            {!hidden.has('Report') && (
              <TableCell className={cn('align-top', grey)}>
                <ReviewPill review={reviewOf(r.subTopic)} />
                <RowMarks row={r} run={run} />
              </TableCell>
            )}
            <TableCell className={cn('pr-5 align-top', grey)}>
              {editable && (
                <div className="flex justify-center gap-0.5">
                  <IconButton
                    label={t('Move {no} {subTopic} up', { no: r.no, subTopic: r.subTopic })}
                    className="size-7"
                    onClick={() => void run({ kind: 'moveRow', rowId: r.id, direction: 'up' })}
                  >
                    <ArrowUp className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={t('Move {no} {subTopic} down', { no: r.no, subTopic: r.subTopic })}
                    className="size-7"
                    onClick={() => void run({ kind: 'moveRow', rowId: r.id, direction: 'down' })}
                  >
                    <ArrowDown className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={
                      r.notTested
                        ? t('Test {no} {subTopic} in this step', { no: r.no, subTopic: r.subTopic })
                        : t('Not tested in this step: {no} {subTopic}', {
                            no: r.no,
                            subTopic: r.subTopic,
                          })
                    }
                    className={cn('size-7', r.notTested && 'bg-[#D9D9D9]')}
                    onClick={() =>
                      void run({
                        kind: 'updateRow',
                        rowId: r.id,
                        patch: { notTested: !r.notTested },
                      })
                    }
                  >
                    <EyeOff className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={t('Delete {no} {subTopic}', { no: r.no, subTopic: r.subTopic })}
                    className="size-7"
                    onClick={() =>
                      confirmDelete(`${r.no} ${r.subTopic}`, () =>
                        run({ kind: 'deleteRow', rowId: r.id }),
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </div>
              )}
            </TableCell>
          </>
        );
        const collapsed = r.notTested && !reviewMode && !shown.has(r.id);
        if (collapsed) {
          return (
            <TableRow
              key={r.id}
              aria-label={`${r.no} ${r.subTopic}`}
              className={cn('align-top text-muted-foreground hover:bg-transparent')}
            >
              {i === 0 && topicCells}
              <TableCell className={cell} onClick={open}>
                {r.no}
              </TableCell>
              <TableCell
                colSpan={9 - hiddenInBody}
                className={cn(cell, 'py-1.5 whitespace-normal')}
              >
                <div className="flex items-center gap-2">
                  <ExpandToggle
                    open={false}
                    label={t('Show {no} {subTopic}', { no: r.no, subTopic: r.subTopic })}
                    onClick={() => toggleShown(r.id)}
                  />
                  <span className="font-medium">{r.subTopic}</span>
                  <span className="text-[11px] font-semibold">{t('Not tested in this step')}</span>
                </div>
              </TableCell>
              {tailCells}
            </TableRow>
          );
        }
        return (
          <TableRow
            key={r.id}
            aria-label={`${r.no} ${r.subTopic}`}
            className={cn('align-top hover:bg-transparent', r.notTested && 'text-muted-foreground')}
          >
            {i === 0 && topicCells}
            <TableCell
              className={cn(
                cell,
                'w-16 text-center font-mono text-xs whitespace-nowrap text-muted-foreground',
              )}
              onClick={open}
            >
              {r.no}
            </TableCell>
            <TableCell
              {...cellProps(
                'subTopic',
                cn(
                  'sticky left-0 z-10 max-w-[240px] min-w-[180px] font-medium whitespace-normal shadow-[1px_0_0_var(--border)]',
                  // Opaque, so the columns that scroll under it stay hidden (same tone as the grey row).
                  r.notTested ? 'bg-[#E4E4E4]' : 'bg-card',
                ),
              )}
            >
              {r.subTopic}
              {diff?.isNew && (
                <span className="ml-1 rounded bg-[#339AF0] px-1 text-[10px] font-semibold text-white">
                  {t('new')}
                </span>
              )}
              {r.notTested && (
                <div className="flex items-center gap-1 text-[11px] font-semibold">
                  {!reviewMode && (
                    <ExpandToggle
                      open
                      label={t('Hide {no} {subTopic}', { no: r.no, subTopic: r.subTopic })}
                      onClick={() => toggleShown(r.id)}
                    />
                  )}
                  {t('Not tested in this step')}
                </div>
              )}
              <OpenCount n={openAt(`row:${r.id}:subTopic`)} />
            </TableCell>
            {!hidden.has('Purpose') && (
              <TableCell
                {...cellProps(
                  'purpose',
                  cn('max-w-[240px] text-sm', emptyColumns.has('Purpose') && 'text-center'),
                )}
              >
                {r.purpose || <span className="block text-center text-muted-foreground">—</span>}
                <OpenCount n={openAt(`row:${r.id}:purpose`)} />
              </TableCell>
            )}
            {!hidden.has('Test category') && (
              <TableCell
                {...cellProps(
                  'category',
                  cn('max-w-[220px] text-sm', emptyColumns.has('Test category') && 'text-center'),
                )}
              >
                {r.category}
                <OpenCount n={openAt(`row:${r.id}:category`)} />
              </TableCell>
            )}
            {!hidden.has('Test environment') && (
              <TableCell {...cellProps('environment', 'max-w-[240px] text-xs')}>
                {r.environment}
                <Pictures list={r.pictures.environment} />
                <OpenCount n={openAt(`row:${r.id}:environment`)} />
              </TableCell>
            )}
            <TableCell {...cellProps('device', 'min-w-[300px] text-xs')}>
              <DeviceCell
                row={r}
                editable={editable && !reviewMode}
                onSave={(table) =>
                  run({ kind: 'updateRow', rowId: r.id, patch: { deviceTable: table } })
                }
                onReset={() =>
                  void run({ kind: 'updateRow', rowId: r.id, patch: { deviceTable: null } })
                }
              />
              <Pictures list={r.pictures.device} />
              <OpenCount n={openAt(`row:${r.id}:device`)} />
            </TableCell>
            {!hidden.has('PIC') && (
              <TableCell {...cellProps('pic', 'text-sm whitespace-normal')}>
                {r.shown.pic}
                {!r.pic && r.shown.pic && <Generated />}
                <OpenCount n={openAt(`row:${r.id}:pic`)} />
              </TableCell>
            )}
            {!hidden.has('Result') && (
              <TableCell {...cellProps('result', '')}>
                {r.shown.result && (
                  <StatusPill
                    tone={RESULT_TONES[r.shown.result] ?? { fg: '#495057', bg: '#F1F3F5' }}
                  >
                    {r.shown.result}
                  </StatusPill>
                )}
                {!r.result && r.shown.result && <Generated />}
                <OpenCount n={openAt(`row:${r.id}:result`)} />
              </TableCell>
            )}
            {!hidden.has('Doc No.') && (
              <TableCell {...cellProps('docNo', 'font-mono text-xs')}>
                {r.shown.docNo}
                <OpenCount n={openAt(`row:${r.id}:docNo`)} />
              </TableCell>
            )}
            {!hidden.has('Remark') && (
              <TableCell {...cellProps('remark', 'max-w-[180px] text-sm')}>
                {r.remark}
                <OpenCount n={openAt(`row:${r.id}:remark`)} />
              </TableCell>
            )}
            {tailCells}
          </TableRow>
        );
      })}
    </>
  );
}

/** Lead / manager "reviewed" marks of a row; the caller toggles their own. */
function RowMarks({
  row,
  run,
}: {
  row: TestPlanItemDTO;
  run: (e: TestPlanEdit, done?: string) => Promise<boolean>;
}) {
  const t = useT();
  const { role } = useProject();
  const mine = role === 'manager' ? 'manager' : role === 'lead' ? 'lead' : null;
  const marks = [
    { key: 'lead' as const, label: 'Lead|reviewer', mark: row.leadReviewed },
    { key: 'manager' as const, label: 'Manager', mark: row.managerReviewed },
  ];
  return (
    <div className="mt-1 flex gap-1">
      {marks.map((m) => {
        const text = `${t(m.label)} ${m.mark ? '✓' : '–'}`;
        const title = m.mark
          ? t('Reviewed by {name}, {date}', {
              name: m.mark.by?.displayName ?? '',
              date: formatDate(m.mark.at),
            })
          : t(
              m.key === 'lead' ? 'Not reviewed by the lead yet' : 'Not reviewed by the manager yet',
            );
        const cls = cn(
          'rounded border px-1 text-[10px] font-semibold',
          m.mark ? 'border-[#B2F2BB] bg-[#EBFBEE] text-[#2B8A3E]' : 'text-muted-foreground',
        );
        return mine === m.key ? (
          <button
            key={m.key}
            type="button"
            title={title}
            aria-pressed={Boolean(m.mark)}
            aria-label={t(
              m.mark ? 'Unmark {no} {subTopic} as reviewed' : 'Mark {no} {subTopic} as reviewed',
              {
                no: row.no,
                subTopic: row.subTopic,
              },
            )}
            className={cn(cls, 'cursor-pointer hover:border-primary')}
            onClick={() => void run({ kind: 'markRow', rowId: row.id, on: !m.mark })}
          >
            {text}
          </button>
        ) : (
          <span key={m.key} title={title} className={cls}>
            {text}
          </span>
        );
      })}
    </div>
  );
}

/** Copies the test plan of another step (only while nobody edited this one). */
function CopyDialog({
  open,
  plan,
  hasRows,
  onClose,
  onCopy,
}: {
  open: boolean;
  plan: PlanDTO;
  hasRows: boolean;
  onClose: () => void;
  onCopy: (fromPlanId: number) => Promise<void>;
}) {
  const t = useT();
  const { projectId } = useProject();
  const plans = usePlans(projectId);
  const others = (plans.data ?? []).filter((p) => p.id !== plan.id);
  // Default: the latest plan created before this one.
  const earlier = others
    .filter((p) => p.createdAt < plan.createdAt)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [picked, setPicked] = useState<string>('');
  const value = picked || (earlier[0] ? String(earlier[0].id) : '');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Copy the test plan of another step')}</DialogTitle>
          <DialogDescription>
            {t(
              'Topics, sub-topics, texts, pictures, links and grey rows are copied; Result starts empty.',
            )}
            {hasRows &&
              ' This replaces the rows filled from the test runs; it is refused once someone edited this test plan.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="copy-from">{t('Copy from')}</Label>
          <Select value={value} onValueChange={setPicked}>
            <SelectTrigger id="copy-from" aria-label={t('Copy from')} className="w-full">
              <SelectValue placeholder={t('Choose a test plan')} />
            </SelectTrigger>
            <SelectContent>
              {others.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.docNo} · {p.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={!value}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await onCopy(Number(value));
              setBusy(false);
            }}
          >
            {t('Copy')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
