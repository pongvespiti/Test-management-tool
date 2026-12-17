'use client';

import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useRunCase } from '@/services/runs';
import { CommentsPanel } from '../collab/comments-panel';
import { CaseEvidence } from './case-evidence';
import { CaseHistory, CaseOtherRuns } from './case-history';
import { ResultForm } from './result-form';
import { RunCaseDefects } from './run-case-defects';
import type { RunCaseBodyProps } from './run-case-panel-props';
import { FieldLabel } from './run-ui';

/**
 * Everything of a run case below its description in the older layout of the GUI-test panel:
 * result entry, evidence, linked defects, and the History / Comments / Other runs tabs. The normal
 * panel uses `RunCaseWork` (five tabs, one save bar) instead.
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
      <CaseEvidence rc={rc} canUpload={editable} />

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
          <CaseHistory rc={rc} />
        </TabsContent>
        <TabsContent value="comments" className="pt-1">
          <CommentsPanel entityType="run_case" entityId={rc.id} canComment={canComment} />
        </TabsContent>
        <TabsContent value="runs" className="pt-1">
          <CaseOtherRuns rc={rc} />
        </TabsContent>
      </Tabs>
    </>
  );
}
