'use client';

import type { TestCaseDTO } from '@tmt/shared';
import { Download, ListChecks, Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState, Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { findSection } from '@/components/common/section-tree';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import {
  downloadSuiteExport,
  useCase,
  useCaseFacets,
  useCases,
  useSectionTree,
  useSuites,
} from '@/services/library';
import { notifyError } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { CaseDetail } from './case-detail';
import { CaseFormDialog } from './case-form';
import { CaseListPanel } from './case-list-panel';
import { SectionsToggle } from './sections-toggle';
import { SuitePanel } from './suite-panel';
import { pageSizeOf } from '@/components/common/paging-footer';
import { useAuth } from '@/providers/auth-provider';
import { useOptions } from '@/services/options';
import { useCasesUrlState } from './use-cases-url-state';

const NO_IDS: ReadonlySet<number> = new Set();

/** The suite and section panel, folded or not (owner's choice 3B), remembered per browser. */
const SECTIONS_PANEL_KEY = 'tmt:casesSectionsPanel';
const PANEL_STATES = ['open', 'closed'] as const;

/** Test case library: suite + section tree, searchable case table, detail panel and editor. */
export function CasesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <CaseLibrary />
    </Suspense>
  );
}

function CaseLibrary() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const url = useCasesUrlState();
  const { update } = url;
  const suites = useSuites(projectId);
  const suiteList = useMemo(() => suites.data ?? [], [suites.data]);
  const suite = suiteList.find((s) => s.id === url.suiteId) ?? suiteList[0] ?? null;
  const tree = useSectionTree(projectId, suite?.id ?? null);
  const { user } = useAuth();
  const options = useOptions();
  const ownerIds = url.owners.flatMap((p) => (p === 'me' ? (user ? [user.id] : []) : [p]));
  const listFilters = {
    sectionId: url.unsectioned ? undefined : (url.sectionId ?? undefined),
    unsectioned: url.unsectioned || undefined,
    q: url.q || undefined,
    caseType: url.types.length > 0 ? url.types : undefined,
    status: url.statuses.length > 0 ? url.statuses : undefined,
    priority: url.priority.length > 0 ? url.priority : undefined,
    ownerId: ownerIds.length > 0 ? ownerIds : undefined,
    tag: url.tag || undefined,
  };
  const sizes = options.data?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(url.size, sizes, options.data?.paging.listDefaultPageSize ?? 0);
  // The lists wait for the options: the server's page size comes from there.
  const cases = useCases(projectId, pageSize > 0 ? (suite?.id ?? null) : null, {
    ...listFilters,
    sort: url.sort ?? undefined,
    dir: url.sort ? url.dir : undefined,
    page: url.page,
    pageSize,
  });
  const facets = useCaseFacets(projectId, suite?.id ?? null, listFilters);
  const openCase = useCase(projectId, url.caseId);
  const editor = useModalTarget<{ testCase: TestCaseDTO | null }>();
  const wide = useMediaQuery('(min-width: 100em)');
  const [panel, setPanel] = useStoredChoice(SECTIONS_PANEL_KEY, PANEL_STATES, 'open');
  const panelOpen = panel === 'open';

  // A case linked from elsewhere may belong to another suite: switch to it.
  const linkedSuiteId = openCase.data?.suiteId;
  useEffect(() => {
    if (
      linkedSuiteId &&
      suite &&
      linkedSuiteId !== suite.id &&
      suiteList.some((s) => s.id === linkedSuiteId)
    )
      update({ suiteId: linkedSuiteId, sectionId: null, unsectioned: false });
  }, [linkedSuiteId, suite, suiteList, update]);

  // The selection belongs to one list scope; changing suite, section or filters clears it.
  const scope = [
    suite?.id,
    url.sectionId,
    url.unsectioned,
    url.q,
    url.types.join(','),
    url.statuses.join(','),
    url.priority.join(','),
    url.owners.join(','),
    url.tag,
  ].join('|');
  const [selection, setSelection] = useState({ scope, ids: NO_IDS });
  const selected = selection.scope === scope ? selection.ids : NO_IDS;
  const setSelected = useCallback(
    (ids: ReadonlySet<number>) => setSelection({ scope, ids }),
    [scope],
  );

  const sectionName = useCallback(
    (id: number) => findSection(tree.data?.sections ?? [], id)?.name ?? null,
    [tree.data],
  );
  const openCaseId = useCallback((id: number) => update({ caseId: id }, { push: true }), [update]);
  const closeCase = useCallback(() => update({ caseId: null }), [update]);

  if (suites.isPending || suites.isError) return <QueryState query={suites}>{null}</QueryState>;

  const header = (
    <PageHeader
      help="cases"
      title="Test cases"
      subtitle={project.name}
      actions={
        suite && (
          <>
            <Button
              variant="outline"
              onClick={() =>
                void downloadSuiteExport(projectId, suite).catch((e) =>
                  notifyError(e, 'Export failed'),
                )
              }
            >
              <Download />

              {t('Export')}
            </Button>
            {can('import') && (
              <Button asChild variant="outline">
                <Link href={routes.import(projectId, { suite: suite.id })}>
                  <Upload />

                  {t('Import from Excel')}
                </Link>
              </Button>
            )}
            {can('writeLibrary') && (
              <Button onClick={() => editor.open({ testCase: null })}>
                <Plus />

                {t('New case')}
              </Button>
            )}
          </>
        )
      }
    />
  );

  if (!suite)
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={<ListChecks className="size-6" strokeWidth={1.6} />}
            title={t('No test suites yet')}
            description={t(
              'Import an Excel workbook to create a suite with its cases, or create an empty suite first.',
            )}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {can('import') && (
                  <Button asChild>
                    <Link href={routes.import(projectId)}>
                      <Upload />

                      {t('Import from Excel')}
                    </Link>
                  </Button>
                )}
                {can('manageSuites') && (
                  <Button asChild variant="outline">
                    <Link href={routes.settingsSuites(projectId)}>{t('Create a suite')}</Link>
                  </Button>
                )}
              </div>
            }
          />
        </Card>
      </>
    );

  const selectedNode = url.sectionId ? findSection(tree.data?.sections ?? [], url.sectionId) : null;
  const inlineDetail = wide && url.caseId !== null;
  const detail = url.caseId !== null && (
    <CaseDetail
      caseId={url.caseId}
      suite={suite}
      sectionName={sectionName}
      onClose={closeCase}
      onEdit={(tc) => editor.open({ testCase: tc })}
      onOpenCase={openCaseId}
      showClose={inlineDetail}
    />
  );

  return (
    <>
      {header}
      <div
        className={cn(
          'grid items-start gap-4',
          panelOpen
            ? inlineDetail
              ? 'min-[62em]:grid-cols-[260px_minmax(0,1fr)_minmax(380px,460px)]'
              : 'min-[62em]:grid-cols-[280px_minmax(0,1fr)]'
            : inlineDetail && 'grid-cols-[minmax(0,1fr)_minmax(380px,460px)]',
        )}
      >
        {panelOpen && (
          <SuitePanel
            suites={suiteList}
            suite={suite}
            tree={tree}
            sectionId={url.sectionId}
            unsectioned={url.unsectioned}
            onSuiteChange={(id) =>
              update({ suiteId: id, sectionId: null, unsectioned: false, caseId: null })
            }
            onSectionChange={(id) => update({ sectionId: id, unsectioned: false })}
            onUnsectionedSelect={() => update({ unsectioned: true })}
          />
        )}
        <CaseListPanel
          leading={
            <SectionsToggle
              open={panelOpen}
              onToggle={() => setPanel(panelOpen ? 'closed' : 'open')}
              suites={suiteList}
              suite={suite}
              onSuiteChange={(id) =>
                update({ suiteId: id, sectionId: null, unsectioned: false, caseId: null })
              }
              sectionName={
                url.unsectioned
                  ? t('Unsectioned')
                  : url.sectionId
                    ? sectionName(url.sectionId)
                    : null
              }
              onClearSection={() => update({ sectionId: null, unsectioned: false })}
            />
          }
          suite={suite}
          tree={tree.data}
          url={url}
          onFilter={update}
          onClearAll={() =>
            update({ q: '', types: [], statuses: [], priority: [], owners: [], tag: '' })
          }
          counts={facets.data}
          sizes={sizes}
          cases={cases}
          showSection={!selectedNode || selectedNode.children.length > 0}
          onOpen={(tc) => openCaseId(tc.id)}
          selection={can('writeLibrary') ? { ids: selected, set: setSelected } : undefined}
        />
        {inlineDetail && (
          <Card className="sticky top-[77px] max-h-[calc(100vh-93px)] overflow-y-auto px-5">
            {detail}
          </Card>
        )}
      </div>

      <Sheet open={url.caseId !== null && !wide} onOpenChange={(o) => !o && closeCase()}>
        <SheetContent aria-describedby={undefined} className="w-full gap-0 sm:max-w-[680px]">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>{t('Test case')}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{!wide && detail}</div>
        </SheetContent>
      </Sheet>

      {editor.target && (
        <CaseFormDialog
          open={editor.opened}
          formKey={editor.key}
          projectId={projectId}
          suite={suite}
          tree={tree.data}
          testCase={editor.target.testCase}
          defaultSectionId={url.sectionId}
          onClose={(saved) => {
            editor.close();
            if (saved && !editor.target?.testCase) openCaseId(saved.id);
          }}
        />
      )}
    </>
  );
}
