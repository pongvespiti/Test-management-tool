'use client';

import type { SharedStepDTO } from '@tmt/shared';
import { Layers, Plus, Search } from 'lucide-react';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { RowMenu } from '@/components/common/row-menu';
import { SimpleList, SimpleListRow } from '@/components/common/simple-list';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useDeleteSharedStep, useSharedSteps } from '@/services/shared-steps';
import { formatDateTime, formatRelative, pluralize } from '@/lib/format';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { LoadingOverlay, SearchInput } from '@/components/common/list-controls';
import { matchesSharedStep } from '@/features/cases/shared-step-picker';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { SharedStepDetail } from './shared-step-detail';
import { SharedStepForm } from './shared-step-form';

/** Shared steps: reusable step sets that step-by-step cases include by reference. */
export function SharedStepsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <SharedStepLibrary />
    </Suspense>
  );
}

function SharedStepLibrary() {
  const t = useT();
  const { projectId, can } = useProject();
  const list = useSharedSteps(projectId);
  const remove = useDeleteSharedStep(projectId);
  const [params, setParams] = useUrlSearchParams();
  const selectedId = toId(params.get('step'));
  const [q, setQ] = useState('');
  const editor = useModalTarget<{ sharedStep: SharedStepDTO | null }>();
  const wide = useMediaQuery('(min-width: 75em)');
  const all = useMemo(() => list.data ?? [], [list.data]);
  const items = useMemo(() => all.filter((s) => matchesSharedStep(s, q)), [all, q]);

  // Opening a set adds a history entry (back closes it); closing replaces it.
  const select = useCallback(
    (id: number | null) =>
      setParams(
        (prev) => {
          if (id === null) prev.delete('step');
          else prev.set('step', String(id));
          return prev;
        },
        { push: id !== null },
      ),
    [setParams],
  );

  /** In use: deleting first copies the steps into every using case as plain steps (`?inline=true`). */
  const offerInline = (s: SharedStepDTO, usage: number) =>
    confirmAction({
      title: translateNow('“{name}” is used by {cases}', {
        name: s.name,
        cases: pluralize(usage, 'test case'),
      }),
      message: (
        <span className="flex flex-col gap-2">
          <span className="text-foreground">
            {t(
              'To delete it, its {steps} are first copied into {cases} as ordinary steps. The cases keep the same steps; they simply stop following this shared set.',
              {
                steps: pluralize(s.steps.length, 'step'),
                cases: usage === 1 ? t('that case') : t('those {usage} cases', { usage }),
              },
            )}
          </span>
          <span>{t('Runs that were already created are not affected.')}</span>
        </span>
      ),
      confirmLabel: `Delete and copy steps into the ${usage === 1 ? 'case' : `${usage} cases`}`,
      danger: true,
      onConfirm: () => doDelete(s, true),
    });

  const doDelete = async (s: SharedStepDTO, inline: boolean) => {
    try {
      await remove.mutateAsync({ id: s.id, inline });
      notifySuccess(
        inline
          ? translateNow('“{name}” deleted; its steps were copied into the cases that used it.', {
              name: s.name,
            })
          : translateNow('“{name}” deleted.', { name: s.name }),
      );
      if (selectedId === s.id) select(null);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SHARED_STEP_IN_USE') {
        const n = Number((err.details as { usageCount?: number } | undefined)?.usageCount ?? 0);
        offerInline(s, n || s.usageCount);
      } else notifyError(err, 'Could not delete the shared steps');
    }
  };

  const onDelete = (s: SharedStepDTO) => {
    if (s.usageCount > 0) offerInline(s, s.usageCount);
    else
      confirmAction({
        title: translateNow('Delete shared steps “{name}”?', { name: s.name }),
        message: 'No test case uses them. This cannot be undone.',
        confirmLabel: 'Delete',
        danger: true,
        onConfirm: () => doDelete(s, false),
      });
  };

  const newButton = (label: string) =>
    can('writeSharedSteps') && (
      <Button onClick={() => editor.open({ sharedStep: null })}>
        <Plus />
        {t(label)}
      </Button>
    );

  let body;
  if (list.isPending) {
    body = <p className="p-4 text-sm text-muted-foreground">{t('Loading shared steps…')}</p>;
  } else if (list.isError) {
    body = (
      <div className="p-4">
        <ErrorAlert
          error={list.error}
          title={t('Shared steps could not be loaded')}
          onRetry={() => void list.refetch()}
        />
      </div>
    );
  } else if (all.length === 0) {
    body = (
      <EmptyState
        icon={<Layers className="size-6" strokeWidth={1.6} />}
        title={t('No shared steps yet')}
        description={t(
          'Write steps that many cases repeat once — e.g. “Log in to the ACS app” or “Pair the Wi-Fi adapter” — and insert them into step-by-step cases.',
        )}
        action={newButton('New shared steps')}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        compact
        icon={<Search className="size-6" strokeWidth={1.6} />}
        title={t('No shared steps match')}
        description={t('Change the search text.')}
      />
    );
  } else {
    body = (
      <SimpleList label={t('Shared steps')}>
        {items.map((s) => (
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
                {pluralize(s.steps.length, 'step')} ·{' '}
                {s.usageCount > 0 ? pluralize(s.usageCount, 'case') : t('not used')} ·{' '}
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
                    onSelect: () => editor.open({ sharedStep: s }),
                    visible: can('writeSharedSteps'),
                  },
                  {
                    label: 'Delete',
                    onSelect: () => onDelete(s),
                    destructive: true,
                    visible: can('deleteLibrary'),
                  },
                ]}
              />
            }
          />
        ))}
      </SimpleList>
    );
  }

  const inlineDetail = wide && selectedId !== null;
  const detail = selectedId !== null && (
    <SharedStepDetail
      id={selectedId}
      onClose={() => select(null)}
      onEdit={(s) => editor.open({ sharedStep: s })}
      onDelete={onDelete}
      showClose={inlineDetail}
    />
  );

  return (
    <>
      <PageHeader
        help="shared-steps"
        title="Shared steps"
        subtitle={t(
          'Reusable step sets (log in, pair the adapter …) that step-by-step test cases include. Editing a set updates every case that uses it.',
        )}
        actions={newButton('New shared steps')}
      />
      <div
        className={cn(
          'grid items-start gap-4',
          inlineDetail && 'grid-cols-[minmax(0,1fr)_minmax(400px,560px)]',
        )}
      >
        <Card className="min-w-0 gap-0 py-0">
          {all.length > 0 && (
            <div className="p-4">
              <SearchInput
                placeholder={t('Search names and step text')}
                aria-label={t('Search shared steps')}
                value={q}
                onValueChange={setQ}
                count={
                  q.trim()
                    ? t('{shown} of {total}', { shown: items.length, total: all.length })
                    : pluralize(all.length, 'set')
                }
              />
            </div>
          )}
          <div className="relative">
            <LoadingOverlay visible={list.isFetching && !list.isPending} />
            {body}
          </div>
        </Card>
        {inlineDetail && (
          <Card className="sticky top-[77px] max-h-[calc(100vh-93px)] overflow-y-auto px-5">
            {detail}
          </Card>
        )}
      </div>

      <Sheet open={selectedId !== null && !wide} onOpenChange={(o) => !o && select(null)}>
        <SheetContent aria-describedby={undefined} className="w-full gap-0 sm:max-w-[600px]">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>{t('Shared steps')}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{!wide && detail}</div>
        </SheetContent>
      </Sheet>

      <Sheet open={editor.opened} onOpenChange={(o) => !o && editor.close()}>
        <SheetContent
          aria-describedby={undefined}
          className="w-full gap-0 sm:max-w-[760px]"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>
              {editor.target?.sharedStep
                ? `Edit “${editor.target.sharedStep.name}”`
                : t('New shared steps')}
            </SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {editor.target && (
              <SharedStepForm
                key={editor.key}
                sharedStep={editor.target.sharedStep}
                onDone={(saved) => {
                  editor.close();
                  if (saved) select(saved.id);
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
