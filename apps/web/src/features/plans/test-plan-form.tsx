'use client';

import { PLAN_REVIEW_TOPIC, type PlanDTO, type TestPlanRowDTO } from '@tmt/shared';
import { ClipboardList, FileSpreadsheet, Pencil, RotateCcw } from 'lucide-react';
import { useId, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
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
import { Input } from '@/components/ui/input';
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
import { Textarea } from '@/components/ui/textarea';
import { HEAD_ROW, SectionCard, TH } from '@/features/reports/report-ui';
import { useSaveTopicNotes, useTestPlanForm } from '@/lib/api/plans';
import { usePlanReviews } from '@/lib/api/reviews';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { ReportComments } from './report-comments';
import { ReviewBar, ReviewPill } from './review-bar';

const RESULTS = ['PASS', 'PASS WITH CONDITION', 'NOT PASS', 'IN PROGRESS', 'NOT STARTED'];
const GENERATED = '__generated__';

const RESULT_TONES: Record<string, { fg: string; bg: string }> = {
  PASS: { fg: '#2B8A3E', bg: '#EBFBEE' },
  'PASS WITH CONDITION': { fg: '#0B7285', bg: '#E3FAFC' },
  'NOT PASS': { fg: '#C92A2A', bg: '#FFF5F5' },
  'IN PROGRESS': { fg: '#E67700', bg: '#FFF9DB' },
};

function Edited() {
  return (
    <span className="ml-1 rounded bg-accent px-1 text-[10px] font-semibold text-accent-foreground">
      edited
    </span>
  );
}

/**
 * The test plan form as it will be exported: one row per sub-topic. Purpose, category, devices,
 * PIC, result, Doc No. and remark can be typed over; empty values fall back to the generated ones.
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
  const form = useTestPlanForm(projectId, plan.id);
  const reviews = usePlanReviews(projectId, plan.id);
  const [editing, setEditing] = useState<TestPlanRowDTO | null>(null);
  const rows = form.data?.rows ?? [];
  const reviewOf = (topic: string) =>
    reviews.data?.find((r) => r.topic.toLowerCase() === topic.toLowerCase());
  const planReview = reviewOf(PLAN_REVIEW_TOPIC);

  return (
    <div className="flex flex-col gap-4">
      <ReviewBar plan={plan} topic={PLAN_REVIEW_TOPIC} review={planReview} name="Test plan" />
      <SectionCard
        title="Test plan"
        subtitle="What the exported test plan shows. Values come from the test runs and the summary report texts; edit a row to type over them."
        actions={
          <Button variant="outline" onClick={onExport}>
            <FileSpreadsheet />
            Export test plan
          </Button>
        }
        flush
      >
        {form.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : form.isError ? (
          <div className="px-5 pb-5">
            <ErrorAlert error={form.error} onRetry={() => void form.refetch()} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            compact
            icon={<ClipboardList className="size-6" strokeWidth={1.6} />}
            title="No topics yet"
            description="Add test runs to the plan; each suite becomes a sub-topic of the test plan."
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
                    <span className="sr-only">Edit</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const n = r.notes;
                  return (
                    <TableRow key={r.value} className="align-top hover:bg-transparent">
                      <TableCell className="pl-5 font-semibold">{r.no}</TableCell>
                      <TableCell className="max-w-[160px] font-semibold whitespace-normal">
                        {r.topic}
                      </TableCell>
                      <TableCell>{r.subNo}</TableCell>
                      <TableCell className="max-w-[200px] font-medium whitespace-normal">
                        {r.subTopic}
                      </TableCell>
                      <TableCell className="max-w-[240px] text-sm whitespace-pre-line">
                        {r.shown.purpose || <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="max-w-[220px] text-sm whitespace-pre-line">
                        {r.shown.category || <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="max-w-[320px] text-xs whitespace-pre-line">
                        {r.shown.devices}
                        {n.devices && <Edited />}
                      </TableCell>
                      <TableCell className="text-sm whitespace-normal">
                        {r.shown.pic}
                        {n.pic && <Edited />}
                      </TableCell>
                      <TableCell>
                        <StatusPill
                          tone={RESULT_TONES[r.shown.result] ?? { fg: '#495057', bg: '#F1F3F5' }}
                        >
                          {r.shown.result}
                        </StatusPill>
                        {n.result && <Edited />}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.shown.docNo}</TableCell>
                      <TableCell className="max-w-[180px] text-sm whitespace-pre-line">
                        {r.shown.remark}
                      </TableCell>
                      <TableCell>
                        <ReviewPill review={reviewOf(r.value)} />
                      </TableCell>
                      <TableCell className="pr-5">
                        {editable && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${r.subNo} ${r.subTopic}`}
                            onClick={() => setEditing(r)}
                          >
                            <Pencil />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
      <ReportComments plan={plan} topic={PLAN_REVIEW_TOPIC} review={planReview} />
      <RowDialog
        row={editing}
        projectId={projectId}
        planId={plan.id}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

interface Draft {
  purpose: string;
  scope: string;
  devices: string;
  pic: string;
  result: string;
  docNo: string;
  planRemark: string;
}

function RowDialog({
  row,
  projectId,
  planId,
  onClose,
}: {
  row: TestPlanRowDTO | null;
  projectId: number;
  planId: number;
  onClose: () => void;
}) {
  const save = useSaveTopicNotes(projectId, planId);
  const id = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [shownFor, setShownFor] = useState<TestPlanRowDTO | null>(null);
  if (row !== shownFor) {
    setShownFor(row);
    setDraft(
      row
        ? {
            purpose: row.shown.purpose,
            scope: row.shown.category,
            devices: row.notes.devices,
            pic: row.notes.pic,
            result: row.notes.result,
            docNo: row.notes.docNo,
            planRemark: row.notes.planRemark,
          }
        : null,
    );
  }
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const submit = async () => {
    if (!row || !draft) return;
    try {
      await save.mutateAsync({ topic: row.value, ...draft });
      notifySuccess(`${row.subNo} ${row.subTopic} saved.`);
      onClose();
    } catch (err) {
      notifyError(err, 'Could not save the row');
    }
  };

  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>
            {row?.subNo} {row?.subTopic}
          </DialogTitle>
          <DialogDescription>
            Empty Device under test, PIC and Result use the values generated from the test runs.
            Purpose and Test category are the texts of this topic&apos;s summary report.
          </DialogDescription>
        </DialogHeader>
        {row && draft && (
          <form
            id={`${id}-form`}
            className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto pr-1"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-purpose`}>Purpose</Label>
              <Textarea
                id={`${id}-purpose`}
                rows={2}
                maxLength={4000}
                value={draft.purpose}
                onChange={(e) => set({ purpose: e.currentTarget.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-scope`}>Test category</Label>
              <Textarea
                id={`${id}-scope`}
                rows={3}
                maxLength={4000}
                value={draft.scope}
                onChange={(e) => set({ scope: e.currentTarget.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`${id}-devices`}>Device under test</Label>
                {draft.devices && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => set({ devices: '' })}
                  >
                    <RotateCcw />
                    Use generated
                  </Button>
                )}
              </div>
              <Textarea
                id={`${id}-devices`}
                rows={4}
                maxLength={4000}
                placeholder={row.generated.devices}
                value={draft.devices}
                onChange={(e) => set({ devices: e.currentTarget.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-pic`}>PIC</Label>
                <Input
                  id={`${id}-pic`}
                  maxLength={200}
                  placeholder={row.generated.pic || 'Testers of the runs'}
                  value={draft.pic}
                  onChange={(e) => set({ pic: e.currentTarget.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-result`}>Result</Label>
                <Select
                  value={draft.result || GENERATED}
                  onValueChange={(v) => set({ result: v === GENERATED ? '' : v })}
                >
                  <SelectTrigger id={`${id}-result`} aria-label="Result" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GENERATED}>
                      From the results ({row.generated.result})
                    </SelectItem>
                    {RESULTS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-doc`}>Doc No. of the test report</Label>
                <Input
                  id={`${id}-doc`}
                  maxLength={60}
                  placeholder="e.g. 26TR-TEAM-11-047"
                  value={draft.docNo}
                  onChange={(e) => set({ docNo: e.currentTarget.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-remark`}>Remark</Label>
                <Input
                  id={`${id}-remark`}
                  maxLength={4000}
                  value={draft.planRemark}
                  onChange={(e) => set({ planRemark: e.currentTarget.value })}
                />
              </div>
            </div>
          </form>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} loading={save.isPending}>
            Save row
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
