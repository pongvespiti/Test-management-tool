'use client';

import type { CaseSetDTO } from '@tmt/shared';
import { ListPlus, Plus } from 'lucide-react';
import { Suspense, useCallback, useMemo } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState, Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { formatDateTime, formatRelative } from '@/lib/format';
import { toId } from '@/lib/forms';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useCaseSets } from '@/services/case-sets';
import { useSuites } from '@/services/library';
import { CaseSetDetail } from './case-set-detail';
import { CaseSetForm } from './case-set-form';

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
  const suiteId = toId(params.get('suite'));
  const selectedId = toId(params.get('set'));
  const suites = useSuites(projectId);
  const list = useCaseSets(projectId, suiteId);
  const sets = useMemo(() => list.data ?? [], [list.data]);
  const editor = useModalTarget<{ caseSet: CaseSetDTO | null }>();

  const set = useCallback(
    (key: 'suite' | 'set', value: number | null) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, String(value));
        if (key === 'suite') next.delete('set');
        return next;
      }),
    [setParams],
  );

  const newButton = can('writeLibrary') && (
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
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3">
          <ComboboxSelect
            aria-label={t('Suite')}
            className="w-[280px] max-w-full"
            options={(suites.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
            value={suiteId === null ? null : String(suiteId)}
            onChange={(v) => set('suite', toId(v))}
            placeholder={t('All suites')}
            clearLabel={t('All suites')}
            emptyText={t('No suites')}
          />
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t('{count} sets', { count: sets.length })}
          </p>
        </div>
        <div className="border-t">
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
              <Table className="min-w-[620px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t('Name')}</TableHead>
                    <TableHead className="w-[200px]">{t('Suite')}</TableHead>
                    <TableHead className="w-[90px] text-right">{t('Cases')}</TableHead>
                    <TableHead className="w-[170px]">{t('Updated')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sets.map((s) => (
                    <TableRow
                      key={s.id}
                      aria-label={s.name}
                      tabIndex={0}
                      className="cursor-pointer"
                      onClick={() => set('set', s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          set('set', s.id);
                        }
                      }}
                    >
                      <TableCell className="max-w-0 whitespace-normal">
                        <p className="truncate text-sm font-medium">{s.name}</p>
                        {s.description && (
                          <p className="truncate text-xs text-muted-foreground">{s.description}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{s.suiteName}</TableCell>
                      <TableCell className="text-right">{s.caseCount}</TableCell>
                      <TableCell>
                        <p
                          className="text-sm text-muted-foreground"
                          title={formatDateTime(s.updatedAt)}
                        >
                          {formatRelative(s.updatedAt)}
                        </p>
                        {s.updatedBy && (
                          <p className="text-xs text-muted-foreground">{s.updatedBy.displayName}</p>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </QueryState>
        </div>
      </Card>

      <Sheet open={selectedId !== null} onOpenChange={(o) => !o && set('set', null)}>
        <SheetContent aria-describedby={undefined} className="w-full gap-0 sm:max-w-[640px]">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>{t('Case set')}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {selectedId !== null && (
              <CaseSetDetail
                id={selectedId}
                onEdit={(s) => editor.open({ caseSet: s })}
                onDeleted={() => set('set', null)}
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
              defaultSuiteId={suiteId}
              onDone={(saved) => {
                editor.close();
                if (saved && !editor.target?.caseSet) set('set', saved.id);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
