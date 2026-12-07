'use client';

import type { CaseSetDTO } from '@tmt/shared';
import { ListPlus, Plus } from 'lucide-react';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState, Spinner } from '@/components/common/error-alert';
import { SearchInput } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { RowMenu } from '@/components/common/row-menu';
import { SimpleListGroup, SimpleListRow } from '@/components/common/simple-list';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { formatDateTime, formatRelative } from '@/lib/format';
import { toId } from '@/lib/forms';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useCaseSets } from '@/services/case-sets';
import { CaseSetDetail } from './case-set-detail';
import { CaseSetForm } from './case-set-form';
import { caseSetMatches, groupCaseSetsBySuite } from './case-set-model';
import { useConfirmDeleteCaseSet } from './use-delete-case-set';

/** Case sets: named lists of cases of one suite, reused when creating or filling runs. */
export function CaseSetsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <CaseSets />
    </Suspense>
  );
}

function CaseSets() {
  const t = useT();
  const { projectId, can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const selectedId = toId(params.get('set'));
  const list = useCaseSets(projectId);
  const sets = useMemo(() => list.data ?? [], [list.data]);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const found = useMemo(() => sets.filter((s) => caseSetMatches(s, needle)), [sets, needle]);
  const groups = useMemo(() => groupCaseSetsBySuite(found), [found]);
  const editor = useModalTarget<{ caseSet: CaseSetDTO | null }>();
  const canWrite = can('writeLibrary');

  const select = useCallback(
    (id: number | null) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (id === null) next.delete('set');
        else next.set('set', String(id));
        return next;
      }),
    [setParams],
  );
  const confirmDelete = useConfirmDeleteCaseSet((s) => {
    if (s.id === selectedId) select(null);
  });

  const newButton = canWrite && (
    <Button onClick={() => editor.open({ caseSet: null })}>
      <Plus />
      {t('New case set')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="case-sets"
        title="Case sets"
        subtitle={t(
          'Named lists of cases (smoke, regression …) to pick when you create a run or add cases to one.',
        )}
        actions={newButton}
      />
      <Card className="gap-0 overflow-hidden py-0">
        <QueryState query={list}>
          {sets.length === 0 ? (
            <EmptyState
              icon={<ListPlus className="size-6" strokeWidth={1.6} />}
              title={t('No case sets yet')}
              description={t(
                'In Test cases, select cases and choose Add to case set, or create an empty set here.',
              )}
            />
          ) : (
            <>
              <div className="p-4">
                <SearchInput
                  aria-label={t('Search case sets')}
                  placeholder={t('Search name, description or suite')}
                  value={q}
                  onValueChange={setQ}
                  count={
                    needle
                      ? t('{shown} of {total}', { shown: found.length, total: sets.length })
                      : t('{count} sets', { count: sets.length })
                  }
                />
              </div>
              {found.length === 0 ? (
                <p className="border-t px-5 py-6 text-sm text-muted-foreground">
                  {t('No case sets match the search.')}
                </p>
              ) : (
                groups.map((g) => (
                  <SimpleListGroup key={g.suiteId} name={g.suiteName} count={g.sets.length}>
                    {g.sets.map((s) => (
                      <SimpleListRow
                        key={s.id}
                        title={s.name}
                        subtitle={s.description ?? undefined}
                        active={s.id === selectedId}
                        onOpen={() => select(s.id)}
                        meta={
                          <span
                            title={
                              s.updatedBy
                                ? `${formatDateTime(s.updatedAt)} · ${s.updatedBy.displayName}`
                                : formatDateTime(s.updatedAt)
                            }
                          >
                            {t('{count} cases', { count: s.caseCount })} ·{' '}
                            {formatRelative(s.updatedAt)}
                          </span>
                        }
                        menu={
                          <RowMenu
                            name={s.name}
                            items={[
                              { label: 'Open|menu', onSelect: () => select(s.id) },
                              {
                                label: 'Edit',
                                onSelect: () => editor.open({ caseSet: s }),
                                visible: canWrite,
                              },
                              {
                                label: 'Delete',
                                onSelect: () => confirmDelete(s),
                                destructive: true,
                                visible: canWrite,
                              },
                            ]}
                          />
                        }
                      />
                    ))}
                  </SimpleListGroup>
                ))
              )}
            </>
          )}
        </QueryState>
      </Card>

      <Sheet open={selectedId !== null} onOpenChange={(o) => !o && select(null)}>
        <SheetContent aria-describedby={undefined} className="w-full gap-0 sm:max-w-[640px]">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>{t('Case set')}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {selectedId !== null && (
              <CaseSetDetail
                id={selectedId}
                onEdit={(s) => editor.open({ caseSet: s })}
                onDeleted={() => select(null)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={editor.opened} onOpenChange={(o) => !o && editor.close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editor.target?.caseSet ? t('Edit case set') : t('New case set')}
            </DialogTitle>
          </DialogHeader>
          {editor.target && (
            <CaseSetForm
              key={editor.key}
              projectId={projectId}
              caseSet={editor.target.caseSet}
              defaultSuiteId={null}
              onDone={(saved) => {
                editor.close();
                if (saved && !editor.target?.caseSet) select(saved.id);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
