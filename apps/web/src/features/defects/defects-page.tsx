'use client';

import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  OPEN_DEFECT_STATUSES,
  type DefectPriority,
  type DefectSeverity,
  type DefectStatus,
} from '@tmt/shared';
import { DEFECT_PRIORITY_LABELS, DEFECT_SEVERITY_LABELS, DEFECT_STATUS_LABELS } from '@/lib/labels';
import { Bug, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { DefectStatusBadge, PriorityLabel, SeverityLabel } from '@/components/common/badges';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Toggle } from '@/components/ui/toggle';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { PagingFooter, pageSizeOf } from '@/components/common/paging-footer';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { ViewOptionsMenu, type ViewColumn } from '@/components/common/view-options-menu';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { useBuilds } from '@/services/builds';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { useDefectFacets, useDefects } from '@/services/defects';
import { useOptions } from '@/services/options';
import { useIntegrationsStatus } from '@/services/integrations';
import { useMembers, useReleases } from '@/services/projects';
import { formatDateTime, formatNumber, formatRelative, pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { LoadingOverlay, SearchInput } from '@/components/common/list-controls';
import { WIDE_DIALOG } from '../runs/run-case-defects';
import { DefectForm } from './defect-form';
import { jiraIssueUrl } from './defect-model';
import { JiraKey } from './jira';
import { useDefectsUrlState } from './use-defects-url-state';

const OPEN_SET = [...OPEN_DEFECT_STATUSES] as DefectStatus[];

/** Columns of the table; the key always stays. The hidden ones are kept per browser. */
const COLUMNS: readonly ViewColumn[] = [
  { id: 'key', label: 'Key', locked: true },
  { id: 'title', label: 'Title' },
  { id: 'severity', label: 'Severity' },
  { id: 'priority', label: 'Priority' },
  { id: 'status', label: 'Status' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'release', label: 'Release' },
  { id: 'jira', label: 'Jira' },
  { id: 'updated', label: 'Updated' },
];
const HIDDEN_COLUMNS_KEY = 'tmt:defectsHiddenColumns';

/** Same members, any order. */
export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/** Route `/projects/[projectId]/defects`. */
export function DefectsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <DefectsList />
    </Suspense>
  );
}

/** Defect list: URL-synced filters, paged table with Jira keys, "New defect". */
function DefectsList() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const { user } = useAuth();
  const router = useRouter();
  const url = useDefectsUrlState();
  const integrations = useIntegrationsStatus(projectId);
  const jira = integrations.data?.jira?.enabled ? integrations.data.jira : null;
  const members = useMembers(projectId);
  const releases = useReleases(projectId);
  const builds = useBuilds(projectId, null);
  const options = useOptions();
  const columns = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const show = (columnId: string) => !columns.hidden.has(columnId);
  const creator = useModalTarget<'new'>();

  const assigneeIds = url.assignees.flatMap((p) => (p === 'me' ? (user ? [user.id] : []) : [p]));
  const listFilters = {
    q: url.q || undefined,
    status: url.status.length ? url.status : undefined,
    severity: url.severity.length ? url.severity : undefined,
    priority: url.priority.length ? url.priority : undefined,
    releaseId: url.releaseIds.length ? url.releaseIds : undefined,
    buildId: url.buildIds.length ? url.buildIds : undefined,
    assigneeId: assigneeIds.length ? assigneeIds : undefined,
  };
  const sizes = options.data?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(url.size, sizes, options.data?.paging.listDefaultPageSize ?? 0);
  const defects = useDefects(
    projectId,
    { ...listFilters, page: url.page, pageSize },
    { enabled: pageSize > 0 },
  );
  const facets = useDefectFacets(projectId, listFilters);
  const counts = facets.data;
  const openCount = useDefects(projectId, { status: OPEN_SET, pageSize: 1 });

  const [text, setText] = useState(url.q);
  const [syncedQ, setSyncedQ] = useState(url.q);
  const commitSearch = useDebouncedCallback((value: string) => url.update({ q: value }), 300);
  // Follow external changes (clear filters, back button) without eating a trailing space.
  if (syncedQ !== url.q) {
    setSyncedQ(url.q);
    if (text.trim() !== url.q) setText(url.q);
  }

  const memberName = (userId: number) =>
    (members.data ?? []).find((m) => m.user.id === userId)?.user.displayName ?? String(userId);
  const assigneeOptions = [
    { value: 'me', label: t('Me'), count: user ? (counts?.assignee[user.id] ?? 0) : undefined },
    ...(members.data ?? [])
      .map((m) => ({
        value: String(m.user.id),
        label: m.user.displayName,
        count: counts?.assignee[m.user.id] ?? 0,
      }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
  ];
  const releaseOptions = (releases.data ?? []).map((r) => ({
    value: String(r.id),
    label: r.name,
    count: counts?.release[r.id] ?? 0,
  }));
  const buildOptions = (builds.data ?? [])
    .filter((b) => !url.releaseIds.length || url.releaseIds.includes(b.releaseId))
    .map((b) => ({ value: String(b.id), label: b.name, count: counts?.build[b.id] ?? 0 }));

  const page = defects.data;
  const items = page?.items ?? [];
  const total = page?.total ?? 0;
  const filtered = Boolean(
    url.q ||
    url.status.length ||
    url.severity.length ||
    url.priority.length ||
    url.releaseIds.length ||
    url.buildIds.length ||
    url.assignees.length,
  );
  const openOnly = sameSet(url.status, OPEN_SET);
  const nameOf = (opts: { value: string; label: string }[], v: number) =>
    opts.find((o) => o.value === String(v))?.label ?? String(v);

  const filters: FilterField[] = [
    {
      id: 'status',
      label: 'Status',
      chip: openOnly
        ? t('Open defects only')
        : chipText(url.status.map((v) => DEFECT_STATUS_LABELS[v])),
      onRemove: () => url.update({ status: [] }),
      menu: (
        <ValueMenu
          name="Status"
          options={DEFECT_STATUSES.map((v) => ({
            value: v,
            label: DEFECT_STATUS_LABELS[v],
            count: counts?.status[v] ?? 0,
          }))}
          selected={url.status}
          onChange={(v) => url.update({ status: v as DefectStatus[] })}
        />
      ),
    },
    {
      id: 'severity',
      label: 'Severity',
      chip: chipText(url.severity.map((v) => DEFECT_SEVERITY_LABELS[v])),
      onRemove: () => url.update({ severity: [] }),
      menu: (
        <ValueMenu
          name="Severity"
          options={DEFECT_SEVERITIES.map((v) => ({
            value: v,
            label: DEFECT_SEVERITY_LABELS[v],
            count: counts?.severity[v] ?? 0,
          }))}
          selected={url.severity}
          onChange={(v) => url.update({ severity: v as DefectSeverity[] })}
        />
      ),
    },
    {
      id: 'priority',
      label: 'Priority',
      chip: chipText(url.priority.map((v) => DEFECT_PRIORITY_LABELS[v])),
      onRemove: () => url.update({ priority: [] }),
      menu: (
        <ValueMenu
          name="Priority"
          options={DEFECT_PRIORITIES.map((v) => ({
            value: v,
            label: DEFECT_PRIORITY_LABELS[v],
            count: counts?.priority[v] ?? 0,
          }))}
          selected={url.priority}
          onChange={(v) => url.update({ priority: v as DefectPriority[] })}
        />
      ),
    },
    {
      id: 'release',
      label: 'Release',
      chip: chipText(url.releaseIds.map((v) => nameOf(releaseOptions, v))),
      onRemove: () => url.update({ releaseIds: [], buildIds: [] }),
      menu: (
        <ValueMenu
          name="Release"
          options={releaseOptions}
          selected={url.releaseIds.map(String)}
          onChange={(v) => url.update({ releaseIds: v.map(Number), buildIds: [] })}
        />
      ),
    },
    {
      id: 'build',
      label: 'Build',
      chip: chipText(url.buildIds.map((v) => nameOf(buildOptions, v))),
      onRemove: () => url.update({ buildIds: [] }),
      menu: (
        <ValueMenu
          name="Build"
          options={buildOptions}
          selected={url.buildIds.map(String)}
          onChange={(v) => url.update({ buildIds: v.map(Number) })}
        />
      ),
    },
    {
      id: 'assignee',
      label: 'Assignee',
      chip: chipText(url.assignees.map((p) => (p === 'me' ? t('Me') : memberName(p)))),
      onRemove: () => url.update({ assignees: [] }),
      menu: (
        <ValueMenu
          name="Assignee"
          options={assigneeOptions}
          selected={url.assignees.map(String)}
          onChange={(v) => url.update({ assignees: v.map((x) => (x === 'me' ? 'me' : Number(x))) })}
        />
      ),
    },
  ];

  const newButton = can('writeDefects') && (
    <Button onClick={() => creator.open('new')}>
      <Plus />

      {t('New defect')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="defects"
        title="Defects"
        subtitle={
          <>
            {project.name}
            {openCount.data && ` · ${formatNumber(openCount.data.total)} open`}
          </>
        }
        actions={newButton}
      />

      <Card className="gap-0 py-0">
        <FilterBar
          search={
            <SearchInput
              placeholder={t('Search key, title or Jira key')}
              aria-label={t('Search defects')}
              className="max-w-[280px] flex-[0_1_280px]"
              value={text}
              onValueChange={(value) => {
                setText(value);
                commitSearch.run(value);
              }}
              onClear={() => {
                commitSearch.cancel();
                setText('');
                url.update({ q: '' });
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                commitSearch.cancel();
                url.update({ q: text });
              }}
            />
          }
          filters={filters}
          onClearAll={url.clear}
          view={
            <ViewOptionsMenu
              columns={COLUMNS}
              hidden={columns.hidden}
              onToggle={columns.toggle}
              onReset={columns.showAll}
            />
          }
          below={
            <div className="flex min-h-7 flex-wrap items-center gap-2">
              <p className="text-[13px] font-medium text-muted-foreground" aria-live="polite">
                {page ? pluralize(total, 'defect') : ''}
              </p>
              <span className="flex-1" />
              <Toggle
                size="sm"
                variant="outline"
                pressed={openOnly}
                onPressedChange={() => url.update({ status: openOnly ? [] : OPEN_SET })}
                className="h-7 rounded-full px-3 text-xs"
              >
                {t('Open defects only')}
              </Toggle>
            </div>
          }
        />

        <div className="relative border-t">
          <LoadingOverlay visible={defects.isFetching && !defects.isPending} />
          {defects.isPending ? (
            <p className="p-4 text-sm text-muted-foreground">{t('Loading defects…')}</p>
          ) : defects.isError ? (
            <div className="p-4">
              <ErrorAlert error={defects.error} onRetry={() => void defects.refetch()} />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Bug className="size-6" strokeWidth={1.6} />}
              title={filtered ? t('No defects match') : t('No defects yet')}
              description={
                filtered
                  ? t('Change the search or the filters.')
                  : t(
                      'Defects are usually created from an NG result on the run page, or here with “New defect”.',
                    )
              }
              action={!filtered ? newButton : undefined}
            />
          ) : (
            <Table className="min-w-[1040px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[88px]">{t('Key')}</TableHead>
                  {show('title') && <TableHead>{t('Title')}</TableHead>}
                  {show('severity') && <TableHead className="w-[100px]">{t('Severity')}</TableHead>}
                  {show('priority') && <TableHead className="w-[80px]">{t('Priority')}</TableHead>}
                  {show('status') && <TableHead className="w-[112px]">{t('Status')}</TableHead>}
                  {show('assignee') && <TableHead className="w-[136px]">{t('Assignee')}</TableHead>}
                  {show('release') && <TableHead className="w-[116px]">{t('Release')}</TableHead>}
                  {show('jira') && <TableHead className="w-[128px]">{t('Jira')}</TableHead>}
                  {show('updated') && <TableHead className="w-[104px]">{t('Updated')}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((d) => {
                  const to = routes.defect(projectId, d.id);
                  return (
                    <TableRow key={d.id} className="cursor-pointer" onClick={() => router.push(to)}>
                      <TableCell>
                        <Link
                          href={to}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-sm font-semibold whitespace-nowrap text-primary hover:underline"
                        >
                          {d.key}
                        </Link>
                      </TableCell>
                      {show('title') && (
                        <TableCell className="max-w-0 whitespace-normal">
                          <p className="line-clamp-2 text-sm font-medium">{d.title}</p>
                          {d.linkSummary && (
                            <p
                              className="truncate text-xs text-muted-foreground"
                              title={d.linkSummary}
                            >
                              {d.linkSummary}
                            </p>
                          )}
                        </TableCell>
                      )}
                      {show('severity') && (
                        <TableCell>
                          <SeverityLabel severity={d.severity} />
                        </TableCell>
                      )}
                      {show('priority') && (
                        <TableCell>
                          <PriorityLabel priority={d.priority} />
                        </TableCell>
                      )}
                      {show('status') && (
                        <TableCell>
                          <DefectStatusBadge status={d.status} />
                        </TableCell>
                      )}
                      {show('assignee') && (
                        <TableCell className="max-w-0">
                          <span
                            className={`block truncate ${d.assignee ? '' : 'text-muted-foreground'}`}
                          >
                            {d.assignee?.displayName ?? t('Unassigned')}
                          </span>
                        </TableCell>
                      )}
                      {show('release') && (
                        <TableCell className="max-w-0">
                          <span
                            className={`block truncate ${d.release ? '' : 'text-muted-foreground'}`}
                          >
                            {d.release?.name ?? '—'}
                          </span>
                        </TableCell>
                      )}
                      {show('jira') && (
                        <TableCell>
                          {d.externalKey ? (
                            <JiraKey
                              issueKey={d.externalKey}
                              url={jiraIssueUrl(jira?.baseUrl, d.externalKey)}
                              status={d.externalStatus}
                              stacked
                            />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                      {show('updated') && (
                        <TableCell className="whitespace-nowrap">
                          <span
                            className="text-sm text-muted-foreground"
                            title={formatDateTime(d.updatedAt)}
                          >
                            {formatRelative(d.updatedAt)}
                          </span>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
        {page && total > 0 && (
          <PagingFooter
            page={url.page}
            pageSize={page.pageSize}
            total={total}
            noun="defect"
            sizes={sizes}
            onPage={(p) => url.update({ page: p })}
            onPageSize={(size) => url.update({ size })}
          />
        )}
      </Card>

      <Dialog open={creator.opened} onOpenChange={(o) => !o && creator.close()}>
        <DialogContent className={WIDE_DIALOG} onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{t('New defect')}</DialogTitle>
          </DialogHeader>
          {creator.target && (
            <DefectForm
              key={creator.key}
              projectId={projectId}
              defect={null}
              showExternalKey={!jira}
              onDone={(saved) => {
                creator.close();
                if (saved) router.push(routes.defect(projectId, saved.id));
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
