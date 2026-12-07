'use client';

import type { BuildDTO, ReleaseDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight, Flag, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SearchInput } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { RowMenu } from '@/components/common/row-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useModalTarget } from '@/hooks/use-modal-target';
import { RELEASE_STATUS_LABELS } from '@/lib/labels';
import { usePlans } from '@/services/plans';
import { translateNow, useT } from '@/lib/i18n';
import { useBuilds, useDeleteBuild } from '@/services/builds';
import { ApiError } from '@/services/client';
import { useDeleteRelease, useReleases } from '@/services/projects';
import { formatDateSpan, pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { BuildFormDialog } from './build-form-dialog';
import { ReleaseBuilds } from './release-builds';
import { ReleaseFormDialog } from './release-form-dialog';
import { buildsOpen, groupReleasesByStatus, releaseMatches } from './release-list-model';

/** Releases of the project (board 4G, owner's choice 1A): grouped by status, a row folds its builds. */
export function ReleasesPage() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const releases = useReleases(projectId);
  const remove = useDeleteRelease(projectId);
  const builds = useBuilds(projectId, null);
  const removeBuild = useDeleteBuild(projectId);
  const editor = useModalTarget<ReleaseDTO | 'new'>();
  const buildEditor = useModalTarget<{ release: ReleaseDTO; build: BuildDTO | null }>();
  const canManage = can('manageReleases');
  const canManageBuilds = can('manageBuilds');
  const plans = usePlans(projectId);
  const list = useMemo(() => releases.data ?? [], [releases.data]);
  const [text, setText] = useState('');
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(new Set());
  const needle = text.trim().toLowerCase();
  const found = useMemo(() => list.filter((r) => releaseMatches(r, needle)), [list, needle]);
  const groups = groupReleasesByStatus(found).filter((g) => !needle || g.releases.length > 0);
  const buildsOf = (releaseId: number) =>
    (builds.data ?? []).filter((b) => b.releaseId === releaseId);
  const planCount = (releaseId: number) =>
    (plans.data ?? []).filter((p) => p.release?.id === releaseId).length;
  const toggle = (id: number) =>
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onDeleteBuild = (b: BuildDTO) =>
    confirmDelete(`build “${b.name}”`, async () => {
      try {
        await removeBuild.mutateAsync(b.id);
        notifySuccess(translateNow('Build {name} deleted.', { name: b.name }));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'BUILD_IN_USE') {
          notifyError(
            new Error('Test runs or defects use this build, so it cannot be deleted.'),
            'Build is in use',
          );
        } else {
          notifyError(err, 'Could not delete the build');
        }
      }
    });

  const onDelete = (r: ReleaseDTO) =>
    confirmDelete(`release “${r.name}”`, async () => {
      try {
        await remove.mutateAsync(r.id);
        notifySuccess(translateNow('Release {name} deleted.', { name: r.name }));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'RELEASE_IN_USE') {
          notifyError(
            new Error(
              'Test plans or defects use this release. Set its status to Completed instead.',
            ),
            'Release is in use',
          );
        } else {
          notifyError(err, 'Could not delete the release');
        }
      }
    });

  const newButton = canManage && (
    <Button onClick={() => editor.open('new')}>
      <Plus />
      {t('New release')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="releases"
        title="Releases"
        subtitle={`${project.name} · ${t('a release is a step of the product; list the application builds you test under it.')}`}
        actions={newButton}
      />
      <Card className="gap-0 overflow-hidden py-0">
        <QueryState query={releases}>
          {list.length === 0 ? (
            <EmptyState
              icon={<Flag className="size-6" strokeWidth={1.6} />}
              title={t('No releases yet')}
              description={t(
                'Releases are optional. Create one to filter the dashboard and plans by release.',
              )}
              action={newButton}
            />
          ) : (
            <>
              <div className="p-4">
                <SearchInput
                  aria-label={t('Search releases')}
                  placeholder={t('Search releases')}
                  value={text}
                  onValueChange={setText}
                  count={t('{count} found', { count: found.length })}
                />
              </div>
              {found.length === 0 ? (
                <p className="border-t px-5 py-6 text-sm text-muted-foreground">
                  {t('No releases match the search.')}
                </p>
              ) : (
                groups.map((g) => (
                  <section key={g.status} aria-label={RELEASE_STATUS_LABELS[g.status]}>
                    <h2 className="flex items-center gap-2 border-t bg-muted/60 px-5 py-2 text-[13px] font-semibold">
                      {RELEASE_STATUS_LABELS[g.status]}
                      <Badge variant="outline" className="rounded-full bg-background px-2">
                        {g.releases.length}
                      </Badge>
                    </h2>
                    {g.releases.map((r) => {
                      const open = buildsOpen(r, flipped);
                      const releaseBuilds = buildsOf(r.id);
                      return (
                        <div key={r.id} className="border-t">
                          <div
                            className={
                              open
                                ? 'flex items-center gap-3 bg-primary/[0.03] pr-4'
                                : 'flex items-center gap-3 pr-4'
                            }
                          >
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', {
                                name: r.name,
                              })}
                              onClick={() => toggle(r.id)}
                              className="flex min-w-0 flex-1 items-start gap-2 py-3 pl-4 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {open ? (
                                <ChevronDown aria-hidden className="mt-0.5 size-4 shrink-0" />
                              ) : (
                                <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0" />
                              )}
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold">{r.name}</span>
                                <span className="block text-xs text-muted-foreground">
                                  {formatDateSpan(r.startDate, r.endDate) ?? t('No dates yet')}
                                  {r.description ? ` · ${r.description}` : ''}
                                </span>
                              </span>
                            </button>
                            <span className="text-xs whitespace-nowrap text-muted-foreground">
                              {pluralize(planCount(r.id), 'plan')} ·{' '}
                              {pluralize(releaseBuilds.length, 'build')}
                            </span>
                            <span className="w-8">
                              <RowMenu
                                name={r.name}
                                items={[
                                  {
                                    label: 'Edit',
                                    onSelect: () => editor.open(r),
                                    visible: canManage,
                                  },
                                  {
                                    label: 'Delete',
                                    onSelect: () => onDelete(r),
                                    destructive: true,
                                    visible: canManage,
                                  },
                                ]}
                              />
                            </span>
                          </div>
                          {open && (
                            <div className="border-t bg-muted/20 py-2 pr-4 pl-10">
                              <ReleaseBuilds
                                releaseName={r.name}
                                builds={releaseBuilds}
                                canManage={canManageBuilds}
                                onAdd={() => buildEditor.open({ release: r, build: null })}
                                onEdit={(build) => buildEditor.open({ release: r, build })}
                                onDelete={onDeleteBuild}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </section>
                ))
              )}
            </>
          )}
        </QueryState>
      </Card>
      {buildEditor.target && (
        <BuildFormDialog
          open={buildEditor.opened}
          projectId={projectId}
          releaseId={buildEditor.target.release.id}
          build={buildEditor.target.build}
          formKey={buildEditor.key}
          onClose={buildEditor.close}
        />
      )}
      {editor.target && (
        <ReleaseFormDialog
          open={editor.opened}
          projectId={projectId}
          release={editor.target === 'new' ? null : editor.target}
          formKey={editor.key}
          onClose={editor.close}
        />
      )}
    </>
  );
}
