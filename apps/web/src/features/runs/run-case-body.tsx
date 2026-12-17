'use client';

import { type CaseRunHistoryItem, type ResultHistoryDTO, type RunCaseDTO } from '@tmt/shared';
import { RESULT_SOURCE_LABELS } from '@/lib/labels';
import { Clock, History } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { ErrorAlert } from '@/components/common/error-alert';
import { StepsView } from '@/components/common/steps-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useT } from '@/lib/i18n';
import { useRunCase } from '@/services/runs';
import { formatDateTime, formatRelative } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { AttachmentsPanel } from '../collab/attachments-panel';
import { CommentsPanel } from '../collab/comments-panel';
import { ResultForm } from './result-form';
import { RunCaseDefects } from './run-case-defects';
import type { RunCaseBodyProps } from './run-case-panel-props';
import { FieldLabel } from './run-ui';
import { formatClock } from './time';

/**
 * Everything of a run case below its description: result entry, evidence, linked defects, and the
 * History / Comments / Other runs tabs. Shared by the normal panel and the GUI-test (legacy) panel
 * until the result entry is rebuilt (chunk 5 of the Run page plan).
 */
export function RunCaseBody({
  rc,
  run,
  store,
  editable,
  canDefects,
  canComment,
  onNext,
  formRef,
  getDraft,
}: RunCaseBodyProps) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const history = detail.data?.history ?? [];
  const otherRuns = detail.data?.otherRuns ?? [];
  const retry = () => void detail.refetch();

  return (
    <>
      <ResultForm
        key={rc.id}
        ref={formRef}
        rc={rc}
        runId={run.id}
        store={store}
        editable={editable}
        onNext={onNext}
      />

      <Separator />
      <section className="flex flex-col gap-2">
        <FieldLabel>
          {t('Evidence (')}
          {detail.data?.attachments.length ?? rc.attachmentCount})
        </FieldLabel>
        {detail.isError ? (
          <ErrorAlert error={detail.error} onRetry={retry} />
        ) : (
          <AttachmentsPanel
            entityType="run_case"
            entityId={rc.id}
            attachments={detail.data?.attachments ?? []}
            canUpload={editable}
            pasteToUpload
          />
        )}
      </section>

      <section className="flex flex-col gap-2">
        <FieldLabel>
          {t('Linked defects (')}
          {detail.data?.defects.length ?? rc.defectCount})
        </FieldLabel>
        <RunCaseDefects
          rc={rc}
          run={run}
          defects={detail.data?.defects}
          loading={detail.isPending}
          canWrite={canDefects}
          getDraft={getDraft}
        />
      </section>

      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">
            {t('History')}
            {history.length ? ` (${history.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="comments">{t('Comments')}</TabsTrigger>
          <TabsTrigger value="runs">
            {t('Other runs')}
            {otherRuns.length ? ` (${otherRuns.length})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="history" className="pt-1">
          {detail.isError ? (
            <ErrorAlert error={detail.error} onRetry={retry} />
          ) : detail.isPending ? (
            <p className="text-sm text-muted-foreground">{t('Loading history…')}</p>
          ) : history.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <History className="size-4" aria-hidden />

              {t('No results recorded yet.')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {history.map((h) => (
                <HistoryItem key={h.id} item={h} rc={rc} />
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="comments" className="pt-1">
          <CommentsPanel entityType="run_case" entityId={rc.id} canComment={canComment} />
        </TabsContent>
        <TabsContent value="runs" className="pt-1">
          {otherRuns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {detail.isPending ? t('Loading…') : t('This case has not been run elsewhere.')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {otherRuns.map((r) => (
                <OtherRun key={r.runCaseId} item={r} projectId={projectId} />
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function HistoryItem({ item: h, rc }: { item: ResultHistoryDTO; rc: RunCaseDTO }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const hasSteps = Boolean(h.stepResults?.length) && rc.steps.length > 0;
  return (
    <li className="border-b border-[#edf0f2] pb-2">
      <div className="flex flex-wrap items-center gap-2">
        <ResultBadge status={h.status} />
        <span className="text-sm">
          {h.executedBy?.displayName ?? t('Unknown')}{' '}
          <span className="text-xs text-muted-foreground" title={formatDateTime(h.executedAt)}>
            · {formatDateTime(h.executedAt)}
          </span>
        </span>
        <Badge variant="secondary">{RESULT_SOURCE_LABELS[h.source]}</Badge>
        {h.elapsedSec ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3" aria-hidden />
            {formatClock(h.elapsedSec)}
          </span>
        ) : null}
      </div>
      {h.actualResult && (
        <p className={`mt-1 text-sm whitespace-multiline ${open ? '' : 'line-clamp-3'}`}>
          {h.actualResult}
        </p>
      )}
      {h.remark && (
        <p className="mt-0.5 text-xs whitespace-multiline text-muted-foreground">
          {t('Remark: {remark}', { remark: h.remark })}
        </p>
      )}
      {hasSteps && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="mt-1 h-6 px-2 text-xs"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? t('Hide step results') : t('Show step results')}
          </Button>
          {open && (
            <div className="mt-1.5">
              <StepsView steps={rc.steps} results={h.stepResults} />
            </div>
          )}
        </>
      )}
    </li>
  );
}

function OtherRun({ item: r, projectId }: { item: CaseRunHistoryItem; projectId: number }) {
  const t = useT();
  return (
    <li className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm">
          <Link
            href={routes.run(projectId, r.runId, { case: r.runCaseId })}
            className="text-primary hover:underline"
          >
            {t('Run {runCode}', { runCode: r.runCode })}
          </Link>{' '}
          <span className="font-mono text-xs text-muted-foreground">{r.planDocNo}</span>
        </p>
        <p className="truncate text-xs text-muted-foreground" title={r.planTitle}>
          {r.releaseName ? `${r.releaseName} · ` : ''}
          {r.executedAt
            ? `${formatRelative(r.executedAt)}${r.executedBy ? ` · ${r.executedBy.displayName}` : ''}`
            : t('Not executed')}
        </p>
      </div>
      <ResultBadge status={r.status} />
    </li>
  );
}
