'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useComments } from '@/services/collab';
import { useRunCase } from '@/services/runs';

export type CaseTab = 'result' | 'history' | 'defects' | 'runs' | 'comments';

const LIST_CLASS =
  'h-auto w-full flex-wrap justify-start gap-1 rounded-none border-b bg-transparent p-0';
const TRIGGER_CLASS =
  '-mb-px h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2 text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-none';

/**
 * The tab bar of the case panel: Result (with a dot while the draft has unsaved changes), History,
 * Defects, Other runs and Comments, each with its count once known.
 */
export function CaseTabBar({
  rc,
  unsaved,
}: {
  rc: Pick<RunCaseDTO, 'id' | 'defectCount'>;
  /** The draft differs from the saved result. */
  unsaved: boolean;
}) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const comments = useComments(projectId, 'run_case', rc.id);
  const count = (n: number | undefined) => (n === undefined ? '' : ` (${n})`);

  return (
    <TabsList className={LIST_CLASS} aria-label={t('Case sections')}>
      <TabsTrigger value="result" className={cn(TRIGGER_CLASS)}>
        {t('Result')}
        {unsaved && (
          <>
            <span
              aria-hidden
              data-testid="unsaved-dot"
              className="size-2 rounded-full bg-[#f59f00]"
            />
            <span className="sr-only">{t('Unsaved changes')}</span>
          </>
        )}
      </TabsTrigger>
      <TabsTrigger value="history" className={TRIGGER_CLASS}>
        {t('History')}
        {count(detail.data?.history.length)}
      </TabsTrigger>
      <TabsTrigger value="defects" className={TRIGGER_CLASS}>
        {t('Defects')}
        {count(detail.data?.defects.length ?? rc.defectCount)}
      </TabsTrigger>
      <TabsTrigger value="runs" className={TRIGGER_CLASS}>
        {t('Other runs')}
        {count(detail.data?.otherRuns.length)}
      </TabsTrigger>
      <TabsTrigger value="comments" className={TRIGGER_CLASS}>
        {t('Comments')}
        {count(comments.data?.length)}
      </TabsTrigger>
    </TabsList>
  );
}
