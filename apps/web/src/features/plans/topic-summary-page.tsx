'use client';

import {
  MATRIX_GROUP_BY,
  type MatrixGroupBy,
  type PlanDTO,
  type ReportReviewDTO,
  type TopicJudgement,
  type TopicNotesDTO,
  type TopicSummaryDTO,
  type TopicSummaryGroup,
  type TopicSummaryPartDTO,
  type TopicTotals,
} from '@tmt/shared';
import { TOPIC_JUDGEMENT_LABELS } from '@/lib/labels';
import { ClipboardX, FileSpreadsheet, Info, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { MatrixCellBadge } from '@/components/common/badges';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { MultilineText } from '@/components/common/multiline-text';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { HEAD_ROW, Refreshing, SectionCard, TH } from '@/features/reports/report-ui';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import {
  downloadTopicSummary,
  usePlans,
  useSaveTopicNotes,
  useTopicSummary,
  type TopicSummaryParams,
} from '@/services/plans';
import { TOPIC_JUDGEMENT_TONES } from '@/lib/status';
import { useOptions } from '@/services/options';
import { usePlanReviews } from '@/services/reviews';
import { ReportComments } from './report-comments';
import { REVIEW_LABELS, REVIEW_TONES, ReviewBar, reviewState } from './review-bar';
import { formatDateTime, formatNumber, pluralize } from '@/lib/format';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useProject } from '@/providers/project-provider';
import { oneOf } from './plan-utils';

const NONE = '__none__';
const AUTO_RESULT = '__auto__';

export const COLUMN_LABELS: Record<MatrixGroupBy, string> = {
  summary: 'Summary group of the cases',
  section: 'Section',
  type: 'Case type (Normal / Abnormal / Boundary)',
};

const JUDGEMENT_TONES = TOPIC_JUDGEMENT_TONES;

const NOTE_FIELDS = [
  { key: 'purpose', label: 'Purpose' },
  { key: 'method', label: 'Test method' },
  { key: 'criteria', label: 'Judgement criteria' },
  { key: 'scope', label: 'Test scope' },
  { key: 'remarks', label: 'Remarks & raw data' },
] as const;
type NoteKey = (typeof NOTE_FIELDS)[number]['key'];
type NoteDraft = Record<NoteKey | 'docNo' | 'result', string>;

function JudgementPill({ judgement }: { judgement: TopicJudgement }) {
  return (
    <StatusPill tone={JUDGEMENT_TONES[judgement]}>{TOPIC_JUDGEMENT_LABELS[judgement]}</StatusPill>
  );
}

function percent(rate: number | null): string {
  return rate === null ? '—' : `${(rate * 100).toFixed(1)}%`;
}

function useSummaryParams(): [TopicSummaryParams, (patch: Partial<TopicSummaryParams>) => void] {
  const [search, setSearch] = useUrlSearchParams();
  const value: TopicSummaryParams = {
    topic: search.get('topic') ?? '',
    columns: oneOf(MATRIX_GROUP_BY, search.get('columns')) ?? 'summary',
    groupBy: search.get('groupBy') || null,
    refPlanId: toId(search.get('ref') ?? undefined),
  };
  const set = (patch: Partial<TopicSummaryParams>) => {
    const next = { ...value, ...patch };
    setSearch((prev) => {
      const q = new URLSearchParams(prev);
      for (const k of ['topic', 'columns', 'groupBy', 'ref']) q.delete(k);
      if (next.topic) q.set('topic', next.topic);
      if (next.columns !== 'summary') q.set('columns', next.columns);
      if (next.groupBy) q.set('groupBy', next.groupBy);
      if (next.refPlanId) q.set('ref', String(next.refPlanId));
      return q;
    });
  };
  return [value, set];
}

/**
 * Summary report of one topic (or sub-topic) of a test plan in the team's form: every test run of
 * it, groups A, B, C …, overall result, report texts, a reference plan and the Excel file.
 */
export function TopicSummaryBody({ plan }: { plan: PlanDTO }) {
  const t = useT();
  const { projectId, can } = useProject();
  const [params, setParams] = useSummaryParams();
  const summary = useTopicSummary(projectId, plan.id, plan.runs.length > 0 ? params : null);
  const plans = usePlans(projectId);
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const reviews = usePlanReviews(projectId, plan.id);
  const data = summary.data;
  // Managers write report texts too; nobody edits them on a completed plan.
  const editable = can('editReports') && plan.status !== 'completed';
  const reviewOf = (topic: string) =>
    reviews.data?.find((r) => r.topic.toLowerCase() === topic.toLowerCase());

  const onExport = async () => {
    setExporting(true);
    try {
      await downloadTopicSummary(projectId, plan, {
        ...params,
        topic: data?.topic ?? params.topic,
      });
    } catch (err) {
      notifyError(err, 'Could not export the summary report');
    } finally {
      setExporting(false);
    }
  };

  if (plan.runs.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<ClipboardX className="size-6" strokeWidth={1.6} />}
          title={t('No test runs yet')}
          description={t(
            'Add test runs to the plan; the summary report is built from their results.',
          )}
        />
      </Card>
    );
  }

  const otherPlans = (plans.data ?? []).filter((p) => p.id !== plan.id);

  return (
    <>
      <div className="flex flex-col gap-4">
        <SectionCard
          title={data ? `${data.topic} — team form` : t('Team form')}
          subtitle={t(
            "Every test run of a topic or sub-topic: groups A, B, C …, one column per function, as the team's summary sheet",
          )}
          actions={
            <Button
              variant="outline"
              onClick={() => void onExport()}
              loading={exporting}
              disabled={!data}
            >
              {!exporting && <FileSpreadsheet />}
              {t('Export Excel')}
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label={t('Topic')}>
              <Select
                value={data?.topic ?? params.topic}
                onValueChange={(topic) => setParams({ topic })}
              >
                <SelectTrigger aria-label={t('Topic')} className="w-full">
                  <SelectValue placeholder={t('Choose a topic')} />
                </SelectTrigger>
                <SelectContent>
                  {(data?.scopes ?? [{ value: params.topic, number: '', level: 1 as const }]).map(
                    (s) => (
                      <SelectItem key={s.value} value={s.value}>
                        <span className={cn(s.level === 2 && 'pl-4')}>
                          {s.number ? `${s.number}${s.level === 1 ? '.' : ''} ` : ''}
                          {s.value}
                        </span>
                        <TopicBadges review={reviewOf(s.value)} />
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('Function columns from')}>
              <Select
                value={params.columns}
                onValueChange={(v) => setParams({ columns: v as MatrixGroupBy })}
              >
                <SelectTrigger aria-label={t('Function columns from')} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATRIX_GROUP_BY.map((g) => (
                    <SelectItem key={g} value={g}>
                      {COLUMN_LABELS[g]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('Split into groups by')}>
              <Select
                value={params.groupBy ?? NONE}
                onValueChange={(v) => setParams({ groupBy: v === NONE ? null : v })}
              >
                <SelectTrigger aria-label={t('Split into groups by')} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t('Suite only')}</SelectItem>
                  {[
                    ...new Set([
                      ...(data?.groupByOptions ?? []),
                      ...(params.groupBy ? [params.groupBy] : []),
                    ]),
                  ].map((o) => (
                    <SelectItem key={o} value={o}>
                      {t('Suite + {o}', { o })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t('Reference (earlier step)')}>
              <Select
                value={params.refPlanId ? String(params.refPlanId) : NONE}
                onValueChange={(v) => setParams({ refPlanId: v === NONE ? null : Number(v) })}
              >
                <SelectTrigger aria-label={t('Reference plan')} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t('No reference')}</SelectItem>
                  {otherPlans.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.docNo} · {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </SectionCard>

        {summary.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : summary.isError ? (
          <ErrorAlert error={summary.error} onRetry={() => void summary.refetch()} />
        ) : data ? (
          <Refreshing active={summary.isPlaceholderData}>
            <div className="flex flex-col gap-4">
              <ReviewBar
                plan={plan}
                topic={data.topic}
                review={reviewOf(data.topic) ?? data.review}
                name={`${data.topic} report`}
              />
              <OverviewCard data={data} editable={editable} onEdit={() => setEditing(true)} />
              <PartView part={data.current} heading={t('Overall result')} projectId={projectId} />
              {data.reference && (
                <PartView
                  part={data.reference}
                  heading={t('Reference — {docNo} · {title}', {
                    docNo: data.reference.plan.docNo,
                    title: data.reference.plan.title,
                  })}
                  note="Results of an earlier test plan for reference only; not part of the overall result."
                  projectId={projectId}
                />
              )}
              <ReportComments
                plan={plan}
                topic={data.topic}
                review={reviewOf(data.topic) ?? data.review}
              />
            </div>
          </Refreshing>
        ) : null}
      </div>

      {data && (
        <NotesDialog
          open={editing}
          onClose={() => setEditing(false)}
          projectId={projectId}
          planId={plan.id}
          topic={data.topic}
          notes={data.notes}
        />
      )}
    </>
  );
}

/** Status and open comments of a report in the topic picker (not part of the option's name). */
function TopicBadges({ review }: { review: ReportReviewDTO | undefined }) {
  const t = useT();
  const state = reviewState(review);
  if (state === 'draft' && !review?.openComments) return null;
  return (
    <span aria-hidden className="ml-auto flex items-center gap-1 pl-2">
      {state !== 'draft' && (
        <span
          className="rounded-full px-1.5 text-[10px] font-semibold"
          style={{ color: REVIEW_TONES[state].fg, background: REVIEW_TONES[state].bg }}
        >
          {t(REVIEW_LABELS[state])}
        </span>
      )}
      {review && review.openComments > 0 && (
        <span className="rounded-full bg-[#FFE3E3] px-1.5 text-[10px] font-bold text-[#C92A2A]">
          {review.openComments}
        </span>
      )}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </div>
  );
}

function OverviewCard({
  data,
  editable,
  onEdit,
}: {
  data: TopicSummaryDTO;
  editable: boolean;
  onEdit: () => void;
}) {
  const t = useT();
  const n = data.notes;
  const facts: [string, string][] = [
    ...(n.docNo ? ([['Document No.', n.docNo]] as [string, string][]) : []),
    ...(data.current.builds.length
      ? ([['Build', data.current.builds.join(', ')]] as [string, string][])
      : []),
    ...data.current.commonEnvironment.map((e): [string, string] => [e.label, e.value]),
  ];
  return (
    <SectionCard
      title={t('Test overview')}
      subtitle={
        n.updatedAt
          ? `Saved ${formatDateTime(n.updatedAt)}${n.updatedBy ? ` by ${n.updatedBy.displayName}` : ''}`
          : t('Texts of the report; a new test plan starts from the last ones saved for this topic')
      }
      actions={
        editable && (
          <Button variant="outline" onClick={onEdit}>
            <Pencil />

            {t('Edit texts')}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {n.copiedFrom && (
          <div className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
            <Info aria-hidden className="mt-0.5 size-[18px] shrink-0 text-primary" />
            <span>
              {t('Copied from')} {n.copiedFrom.docNo} · {n.copiedFrom.title}.{' '}
              {editable ? t('Check them and save to keep them for this plan.') : ''}
            </span>
          </div>
        )}
        {facts.length > 0 && (
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-semibold text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {NOTE_FIELDS.map((f) => (
            <div key={f.key}>
              <p className="mb-1 text-sm font-semibold text-muted-foreground">{f.label}</p>
              <MultilineText value={n[f.key] || null} empty={t('Not written yet')} />
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  );
}

function TotalsCells({ t, strong = false }: { t: TopicTotals; strong?: boolean }) {
  const cls = cn('text-right tabular-nums', strong && 'font-semibold');
  return (
    <>
      <TableCell className={cls}>{formatNumber(t.configs)}</TableCell>
      <TableCell className={cls}>{formatNumber(t.checkpoints)}</TableCell>
      <TableCell className={cls}>{formatNumber(t.pass)}</TableCell>
      <TableCell className={cn(cls, t.ng > 0 && 'text-destructive')}>
        {formatNumber(t.ng)}
      </TableCell>
      <TableCell className={cls}>{formatNumber(t.na)}</TableCell>
      <TableCell className={cls}>{formatNumber(t.nt)}</TableCell>
      <TableCell className={cls}>{formatNumber(t.open)}</TableCell>
      <TableCell className={cls}>{percent(t.passRate)}</TableCell>
      <TableCell>
        <JudgementPill judgement={t.judgement} />
      </TableCell>
    </>
  );
}

function PartView({
  part,
  heading,
  note,
  projectId,
}: {
  part: TopicSummaryPartDTO;
  heading: string;
  note?: string;
  projectId: number;
}) {
  const t = useT();
  if (part.groups.length === 0) {
    return (
      <SectionCard title={heading} subtitle={note}>
        <p className="text-sm text-muted-foreground">
          {t('No test runs of this topic in {docNo}.', { docNo: part.plan.docNo })}
        </p>
      </SectionCard>
    );
  }
  return (
    <>
      <SectionCard title={heading} subtitle={note} flush>
        <div className="overflow-x-auto">
          <Table className="min-w-max">
            <TableHeader>
              <TableRow className={HEAD_ROW}>
                <TableHead className={cn(TH, 'pl-5')}>{t('Test group')}</TableHead>
                {['Configs', 'Checkpoints', 'Pass', 'NG', 'N/A', 'N/T', 'Open', 'Pass rate'].map(
                  (h) => (
                    <TableHead key={h} className={cn(TH, 'text-right')}>
                      {h}
                    </TableHead>
                  ),
                )}
                <TableHead className={TH}>{t('Judgement')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {part.groups.map((g) => (
                <TableRow key={g.letter}>
                  <TableCell className="pl-5">
                    <a
                      href={`#group-${part.plan.id}-${g.letter}`}
                      className="text-primary hover:underline"
                    >
                      {g.letter}. {g.title}
                    </a>
                  </TableCell>
                  <TotalsCells t={g.totals} />
                </TableRow>
              ))}
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableCell className="pl-5 font-semibold">{t('Total')}</TableCell>
                <TotalsCells t={part.totals} strong />
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <p className="px-5 py-3 text-xs text-muted-foreground">
          {t('Pass rate = Pass ÷ (Pass + NG). Open = blocked, in progress or untested functions.')}
        </p>
      </SectionCard>
      {part.groups.map((g) => (
        <GroupTable key={g.letter} group={g} part={part} projectId={projectId} />
      ))}
    </>
  );
}

function GroupTable({
  group: g,
  part,
  projectId,
}: {
  group: TopicSummaryGroup;
  part: TopicSummaryPartDTO;
  projectId: number;
}) {
  const t = useT();
  const hasBuild = part.builds.length > 0;
  return (
    <div id={`group-${part.plan.id}-${g.letter}`} className="scroll-mt-20">
      <SectionCard
        title={`${g.letter}. ${g.title}`}
        subtitle={`${pluralize(g.rows.length, 'test run')} · ${pluralize(g.columns.length, 'function')}`}
        actions={<JudgementPill judgement={g.totals.judgement} />}
        flush
      >
        <div className="overflow-x-auto">
          <Table className="min-w-max">
            <TableHeader>
              <TableRow className={HEAD_ROW}>
                <TableHead className={cn(TH, 'sticky left-0 z-[1] pl-5')}>{t('Test ID')}</TableHead>
                {g.envLabels.map((l) => (
                  <TableHead key={l} className={TH}>
                    {l}
                  </TableHead>
                ))}
                {hasBuild && <TableHead className={TH}>{t('Build')}</TableHead>}
                {g.columns.map((c) => (
                  <TableHead
                    key={c}
                    className={cn(
                      TH,
                      'h-auto min-w-[84px] py-2 text-center align-bottom leading-4 whitespace-normal',
                    )}
                  >
                    {c}
                  </TableHead>
                ))}
                <TableHead className={cn(TH, 'text-center')}>{t('Result')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {g.rows.map((r) => (
                <TableRow key={r.run.id} className="hover:bg-transparent">
                  <TableHead scope="row" className="sticky left-0 z-[1] bg-card pl-5 font-normal">
                    <Link
                      href={routes.run(projectId, r.run.id)}
                      className="font-mono text-sm font-semibold text-primary hover:underline"
                    >
                      {r.run.code}
                    </Link>
                  </TableHead>
                  {r.env.map((v, i) => (
                    <TableCell key={g.envLabels[i] ?? i} className="whitespace-nowrap">
                      {v ?? '—'}
                    </TableCell>
                  ))}
                  {hasBuild && (
                    <TableCell className="whitespace-nowrap">{r.build ?? '—'}</TableCell>
                  )}
                  {r.cells.map((cell, i) => (
                    <TableCell key={g.columns[i] ?? i} className="text-center">
                      <MatrixCellBadge cell={cell} />
                    </TableCell>
                  ))}
                  <TableCell className="text-center">
                    <MatrixCellBadge cell={r.overall} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}

function NotesDialog({
  open,
  onClose,
  projectId,
  planId,
  topic,
  notes,
}: {
  open: boolean;
  onClose: () => void;
  projectId: number;
  planId: number;
  topic: string;
  notes: TopicNotesDTO;
}) {
  const t = useT();
  const save = useSaveTopicNotes(projectId, planId);
  const results = useOptions().data?.topicSummaryResults;
  const formId = useId();
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  /** The texts the dialog opened with (saved, or taken over from an earlier plan). */
  const [start, setStart] = useState<NoteDraft | null>(null);
  const [shownFor, setShownFor] = useState<boolean>(false);
  if (open !== shownFor) {
    setShownFor(open);
    if (open) {
      const next: NoteDraft = {
        docNo: notes.docNo,
        result: notes.result,
        purpose: notes.purpose,
        method: notes.method,
        criteria: notes.criteria,
        scope: notes.scope,
        remarks: notes.remarks,
      };
      setDraft(next);
      setStart(next);
    }
  }
  const changed =
    open &&
    draft !== null &&
    start !== null &&
    (Object.keys(start) as (keyof NoteDraft)[]).some((key) => draft[key] !== start[key]);
  const requestClose = useCloseGuard({ changed, saving: save.isPending, onClose });

  const submit = async () => {
    if (!draft) return;
    try {
      await save.mutateAsync({ topic, ...draft });
      notifySuccess('Report texts saved.');
      onClose();
    } catch (err) {
      notifyError(err, 'Could not save the texts');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{t('Texts of the {topic} summary report', { topic })}</DialogTitle>
          <DialogDescription>
            {t(
              'Saved for this test plan. The next test plan of this topic starts from these texts.',
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          id={formId}
          className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pr-1"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-docNo`}>{t('Document No. of this report')}</Label>
            <Input
              id={`${formId}-docNo`}
              maxLength={60}
              placeholder={t('e.g. 26TR-TEAM-11-047')}
              value={draft?.docNo ?? ''}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, docNo: value } : d));
              }}
            />
            <p className="text-xs text-muted-foreground">
              {t('Shown in the test plan form and on the exported report of this topic.')}
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-result`}>{t('Result of this report')}</Label>
            <Select
              value={draft?.result || AUTO_RESULT}
              onValueChange={(v) =>
                setDraft((d) => (d ? { ...d, result: v === AUTO_RESULT ? '' : v } : d))
              }
              disabled={!results}
            >
              <SelectTrigger id={`${formId}-result`} aria-label={t('Result of this report')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AUTO_RESULT}>{t('From the results')}</SelectItem>
                {(results ?? []).map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {NOTE_FIELDS.map((f) => (
            <div key={f.key} className="grid gap-1.5">
              <Label htmlFor={`${formId}-${f.key}`}>{f.label}</Label>
              <Textarea
                id={`${formId}-${f.key}`}
                rows={3}
                maxLength={4000}
                value={draft?.[f.key] ?? ''}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setDraft((d) => (d ? { ...d, [f.key]: value } : d));
                }}
              />
            </div>
          ))}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={requestClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {t('Save texts')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
