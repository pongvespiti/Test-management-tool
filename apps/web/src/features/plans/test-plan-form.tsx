'use client';

import {
  PLAN_REVIEW_TOPIC,
  type AttachmentDTO,
  type PlanDTO,
  type TestPlanDocDTO,
  type TestPlanItemDTO,
  type TestPlanTopicDTO,
} from '@tmt/shared';
import {
  ArrowDown,
  ArrowUp,
  ClipboardList,
  Copy,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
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
import { HEAD_ROW, SectionCard, TH } from '@/features/reports/report-ui';
import { attachmentUrl } from '@/lib/api/collab';
import { usePlans } from '@/lib/api/plans';
import { usePlanReviews } from '@/lib/api/reviews';
import { useEditTestPlan, useTestPlan, type TestPlanEdit } from '@/lib/api/test-plan';
import { formatDate } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { ReportComments } from './report-comments';
import { ReviewBar, ReviewPill } from './review-bar';
import { TestPlanRowDialog } from './test-plan-row-dialog';

const RESULT_TONES: Record<string, { fg: string; bg: string }> = {
  PASS: { fg: '#2B8A3E', bg: '#EBFBEE' },
  'PASS WITH CONDITION': { fg: '#0B7285', bg: '#E3FAFC' },
  'NOT PASS': { fg: '#C92A2A', bg: '#FFF5F5' },
  'IN PROGRESS': { fg: '#E67700', bg: '#FFF9DB' },
};
const GREY = 'bg-[#D9D9D9]/70';

function Generated() {
  return (
    <span className="ml-1 rounded bg-[#E7F5FF] px-1 text-[10px] font-semibold text-[#1864AB]">
      from runs
    </span>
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
  const { projectId } = useProject();
  const doc = useTestPlan(projectId, plan.id);
  const edit = useEditTestPlan(projectId, plan.id);
  const reviews = usePlanReviews(projectId, plan.id);
  const [editing, setEditing] = useState<TestPlanItemDTO | null>(null);
  const [copying, setCopying] = useState(false);
  const reviewOf = (topic: string) =>
    reviews.data?.find((r) => r.topic.toLowerCase() === topic.toLowerCase());
  const planReview = reviewOf(PLAN_REVIEW_TOPIC);
  const topics = doc.data?.topics ?? [];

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
          const rows = topics.flatMap((t) => t.rows);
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
        title="Test plan"
        subtitle="The document of this step: click a row to edit it. Grey rows are not tested in this step; their data is kept for the next steps."
        actions={
          <>
            {editable && (
              <>
                <Button variant="outline" onClick={() => setCopying(true)}>
                  <Copy />
                  Copy from step…
                </Button>
                <Button variant="outline" onClick={addTopic}>
                  <Plus />
                  Topic
                </Button>
              </>
            )}
            <Button variant="outline" onClick={onExport}>
              <FileSpreadsheet />
              Export test plan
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
            title="No topics yet"
            description="Copy the test plan of an earlier step, add a topic, or add test runs to the plan."
          />
        ) : (
          <div className="overflow-x-auto">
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
                  ].map((h, i) => (
                    <TableHead key={h} className={cn(TH, i === 0 && 'pl-5')}>
                      {h}
                    </TableHead>
                  ))}
                  <TableHead className={cn(TH, 'pr-5')}>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topics.map((t, ti) => (
                  <TopicRows
                    key={t.id}
                    topic={t}
                    first={ti === 0}
                    last={ti === topics.length - 1}
                    editable={editable}
                    onEdit={setEditing}
                    run={run}
                    reviewOf={reviewOf}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
      <ReportComments plan={plan} topic={PLAN_REVIEW_TOPIC} review={planReview} />
      <TestPlanRowDialog
        row={editing}
        suites={doc.data?.suites ?? []}
        planId={plan.id}
        onClose={() => setEditing(null)}
        onChanged={(next: TestPlanDocDTO) => {
          const fresh = next.topics.flatMap((t) => t.rows).find((r) => r.id === editing?.id);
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
  topic: t,
  first,
  last,
  editable,
  onEdit,
  run,
  reviewOf,
}: {
  topic: TestPlanTopicDTO;
  first: boolean;
  last: boolean;
  editable: boolean;
  onEdit: (row: TestPlanItemDTO) => void;
  run: (e: TestPlanEdit, done?: string) => Promise<boolean>;
  reviewOf: (topic: string) => Parameters<typeof ReviewPill>[0]['review'];
}) {
  const span = Math.max(1, t.rows.length);
  const topicCells = (
    <>
      <TableCell rowSpan={span} className="pl-5 align-middle font-semibold">
        {t.no}
      </TableCell>
      <TableCell rowSpan={span} className="max-w-[180px] align-middle whitespace-normal">
        <div className="font-semibold">{t.name}</div>
        {editable && (
          <div className="mt-1 flex flex-wrap gap-0.5">
            <IconButton
              label={`Rename topic ${t.name}`}
              className="size-7"
              onClick={() => {
                const name = window.prompt('Topic name', t.name);
                if (name?.trim() && name.trim() !== t.name)
                  void run({ kind: 'renameTopic', topicId: t.id, name: name.trim() });
              }}
            >
              <Pencil className="size-3.5" />
            </IconButton>
            <IconButton
              label={`Add a sub-topic to ${t.name}`}
              className="size-7"
              onClick={() => void run({ kind: 'addRow', topicId: t.id })}
            >
              <Plus className="size-3.5" />
            </IconButton>
            {!first && (
              <IconButton
                label={`Move topic ${t.name} up`}
                className="size-7"
                onClick={() => void run({ kind: 'moveTopic', topicId: t.id, direction: 'up' })}
              >
                <ArrowUp className="size-3.5" />
              </IconButton>
            )}
            {!last && (
              <IconButton
                label={`Move topic ${t.name} down`}
                className="size-7"
                onClick={() => void run({ kind: 'moveTopic', topicId: t.id, direction: 'down' })}
              >
                <ArrowDown className="size-3.5" />
              </IconButton>
            )}
            <IconButton
              label={`Delete topic ${t.name}`}
              className="size-7"
              onClick={() =>
                confirmDelete(`topic ${t.name} and its ${t.rows.length} sub-topic(s)`, () =>
                  run({ kind: 'deleteTopic', topicId: t.id }),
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

  if (t.rows.length === 0) {
    return (
      <TableRow className="hover:bg-transparent">
        {topicCells}
        <TableCell colSpan={12} className="text-sm text-muted-foreground">
          No sub-topics — add one with +.
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {t.rows.map((r, i) => {
        const grey = r.notTested && GREY;
        const cell = cn('align-top whitespace-pre-line', grey, editable && 'cursor-pointer');
        const open = editable ? () => onEdit(r) : undefined;
        return (
          <TableRow
            key={r.id}
            aria-label={`${r.no} ${r.subTopic}`}
            className={cn('align-top hover:bg-transparent', r.notTested && 'text-muted-foreground')}
          >
            {i === 0 && topicCells}
            <TableCell className={cell} onClick={open}>
              {r.no}
            </TableCell>
            <TableCell
              className={cn(cell, 'max-w-[200px] font-medium whitespace-normal')}
              onClick={open}
            >
              {r.subTopic}
              {r.notTested && (
                <div className="text-[11px] font-semibold">Not tested in this step</div>
              )}
            </TableCell>
            <TableCell className={cn(cell, 'max-w-[240px] text-sm')} onClick={open}>
              {r.purpose || <span className="text-muted-foreground">—</span>}
            </TableCell>
            <TableCell className={cn(cell, 'max-w-[220px] text-sm')} onClick={open}>
              {r.category}
            </TableCell>
            <TableCell className={cn(cell, 'max-w-[240px] text-xs')} onClick={open}>
              {r.environment}
              <Pictures list={r.pictures.environment} />
            </TableCell>
            <TableCell className={cn(cell, 'max-w-[300px] text-xs')} onClick={open}>
              {r.shown.device}
              {!r.device && r.shown.device && <Generated />}
              <Pictures list={r.pictures.device} />
            </TableCell>
            <TableCell className={cn(cell, 'text-sm whitespace-normal')} onClick={open}>
              {r.shown.pic}
              {!r.pic && r.shown.pic && <Generated />}
            </TableCell>
            <TableCell className={cell} onClick={open}>
              {r.shown.result && (
                <StatusPill tone={RESULT_TONES[r.shown.result] ?? { fg: '#495057', bg: '#F1F3F5' }}>
                  {r.shown.result}
                </StatusPill>
              )}
              {!r.result && r.shown.result && <Generated />}
            </TableCell>
            <TableCell className={cn(cell, 'font-mono text-xs')} onClick={open}>
              {r.shown.docNo}
            </TableCell>
            <TableCell className={cn(cell, 'max-w-[180px] text-sm')} onClick={open}>
              {r.remark}
            </TableCell>
            <TableCell className={cn('align-top', grey)}>
              <ReviewPill review={reviewOf(r.subTopic)} />
              <RowMarks row={r} run={run} />
            </TableCell>
            <TableCell className={cn('pr-5 align-top', grey)}>
              {editable && (
                <div className="flex gap-0.5">
                  <IconButton
                    label={`Move ${r.no} ${r.subTopic} up`}
                    className="size-7"
                    onClick={() => void run({ kind: 'moveRow', rowId: r.id, direction: 'up' })}
                  >
                    <ArrowUp className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={`Move ${r.no} ${r.subTopic} down`}
                    className="size-7"
                    onClick={() => void run({ kind: 'moveRow', rowId: r.id, direction: 'down' })}
                  >
                    <ArrowDown className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={
                      r.notTested
                        ? `Test ${r.no} ${r.subTopic} in this step`
                        : `Not tested in this step: ${r.no} ${r.subTopic}`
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
                    label={`Delete ${r.no} ${r.subTopic}`}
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
  const { role } = useProject();
  const mine = role === 'manager' ? 'manager' : role === 'lead' ? 'lead' : null;
  const marks = [
    { key: 'lead' as const, label: 'Lead', mark: row.leadReviewed },
    { key: 'manager' as const, label: 'Manager', mark: row.managerReviewed },
  ];
  return (
    <div className="mt-1 flex gap-1">
      {marks.map((m) => {
        const text = `${m.label} ${m.mark ? '✓' : '–'}`;
        const title = m.mark
          ? `Reviewed by ${m.mark.by?.displayName ?? ''}, ${formatDate(m.mark.at)}`
          : `Not reviewed by the ${m.key} yet`;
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
            aria-label={`${m.mark ? 'Unmark' : 'Mark'} ${row.no} ${row.subTopic} as reviewed`}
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
          <DialogTitle>Copy the test plan of another step</DialogTitle>
          <DialogDescription>
            Topics, sub-topics, texts, pictures, links and grey rows are copied; Result starts
            empty.
            {hasRows &&
              ' This replaces the rows filled from the test runs; it is refused once someone edited this test plan.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="copy-from">Copy from</Label>
          <Select value={value} onValueChange={setPicked}>
            <SelectTrigger id="copy-from" aria-label="Copy from" className="w-full">
              <SelectValue placeholder="Choose a test plan" />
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
            Cancel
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
            Copy
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
