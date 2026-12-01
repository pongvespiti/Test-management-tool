'use client';

import {
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  OPEN_DEFECT_STATUSES,
  type DefectSeverity,
  type DefectStatus,
} from '@tmt/shared';
import { DEFECT_SEVERITY_LABELS, DEFECT_STATUS_LABELS } from '@/lib/labels';
import { Bug, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useId, useMemo, useState } from 'react';
import { DefectStatusBadge, PriorityLabel, SeverityLabel } from '@/components/common/badges';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { BuildSelect } from '@/components/common/build-select';
import { ReleaseSelect } from '@/components/common/release-select';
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
import { FilterBar, type FilterDef } from '@/components/common/filter-bar';
import { ViewOptionsMenu, type ViewColumn } from '@/components/common/view-options-menu';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { useBuilds } from '@/services/builds';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { useDefects } from '@/services/defects';
import { useIntegrationsStatus } from '@/services/integrations';
import { useMembers, useReleases } from '@/services/projects';
import { formatDateTime, formatNumber, formatRelative, pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { LoadingOverlay, PagePagination, SearchInput } from '@/components/common/list-controls';
import { MultiSelect } from '@/components/common/multi-select';
import { WIDE_DIALOG } from '../runs/run-case-defects';
import { DefectForm } from './defect-form';
import { jiraIssueUrl } from './defect-model';
import { JiraKey } from './jira';
import { useDefectsUrlState } from './use-defects-url-state';

const STATUS_OPTIONS = DEFECT_STATUSES.map((s) => ({ value: s, label: DEFECT_STATUS_LABELS[s] }));
const SEVERITY_OPTIONS = DEFECT_SEVERITIES.map((s) => ({
  value: s,
  label: DEFECT_SEVERITY_LABELS[s],
}));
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
  const id = useId();
  const url = useDefectsUrlState();
  const integrations = useIntegrationsStatus(projectId);
  const jira = integrations.data?.jira?.enabled ? integrations.data.jira : null;
  const members = useMembers(projectId);
  const releases = useReleases(projectId);
  const builds = useBuilds(projectId, null);
  const columns = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const show = (columnId: string) => !columns.hidden.has(columnId);
  const creator = useModalTarget<'new'>();

  const assigneeId = url.assignee === 'me' ? user?.id : (url.assignee ?? undefined);
  const defects = useDefects(projectId, {
    q: url.q || undefined,
    status: url.status.length ? url.status : undefined,
    severity: url.severity.length ? url.severity : undefined,
    releaseId: url.releaseId ?? undefined,
    buildId: url.buildId ?? undefined,
    assigneeId,
    page: url.page,
  });
  const openCount = useDefects(projectId, { status: OPEN_SET, pageSize: 1 });

  const [text, setText] = useState(url.q);
  const [syncedQ, setSyncedQ] = useState(url.q);
  const commitSearch = useDebouncedCallback((value: string) => url.update({ q: value }), 300);
  // Follow external changes (clear filters, back button) without eating a trailing space.
  if (syncedQ !== url.q) {
    setSyncedQ(url.q);
    if (text.trim() !== url.q) setText(url.q);
  }

  const assigneeOptions = useMemo(
    () => [
      { value: 'me', label: 'Assigned to me' },
      ...(members.data ?? [])
        .map((m) => ({ value: String(m.user.id), label: m.user.displayName }))
        .toSorted((a, b) => a.label.localeCompare(b.label)),
    ],
    [members.data],
  );

  const page = defects.data;
  const items = page?.items ?? [];
  const total = page?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (page?.pageSize ?? 1)));
  const filtered = Boolean(
    url.q ||
    url.status.length ||
    url.severity.length ||
    url.releaseId ||
    url.buildId ||
    url.assignee,
  );
  const openOnly = sameSet(url.status, OPEN_SET);

  const releaseName = releases.data?.find((r) => r.id === url.releaseId)?.name;
  const buildName = builds.data?.find((b) => b.id === url.buildId)?.name;
  const assigneeName =
    url.assignee === null
      ? null
      : assigneeOptions.find((o) => o.value === String(url.assignee))?.label;

  const filters: FilterDef[] = [
    {
      id: 'status',
      label: 'Status',
      chip: url.status.length
        ? openOnly
          ? t('Open defects only')
          : url.status.map((v) => t(DEFECT_STATUS_LABELS[v])).join(', ')
        : null,
      onRemove: () => url.update({ status: [] }),
      control: (
        <MultiSelect
          aria-label={t('Filter by status')}
          placeholder={t('All statuses')}
          searchable={false}
          options={STATUS_OPTIONS}
          value={url.status}
          onChange={(v) => url.update({ status: v as DefectStatus[] })}
          className="w-full"
        />
      ),
    },
    {
      id: 'severity',
      label: 'Severity',
      chip: url.severity.length
        ? url.severity.map((v) => t(DEFECT_SEVERITY_LABELS[v])).join(', ')
        : null,
      onRemove: () => url.update({ severity: [] }),
      control: (
        <MultiSelect
          aria-label={t('Filter by severity')}
          placeholder={t('All severities')}
          searchable={false}
          options={SEVERITY_OPTIONS}
          value={url.severity}
          onChange={(v) => url.update({ severity: v as DefectSeverity[] })}
          className="w-full"
        />
      ),
    },
    {
      id: 'release',
      label: 'Release',
      chip: url.releaseId === null ? null : (releaseName ?? String(url.releaseId)),
      onRemove: () => url.update({ releaseId: null, buildId: null }),
      control: (
        <>
          <label htmlFor={`${id}-release`} className="sr-only">
            {t('Filter by release')}
          </label>
          <ReleaseSelect
            id={`${id}-release`}
            projectId={projectId}
            placeholder={t('All releases')}
            value={url.releaseId}
            onChange={(releaseId) => url.update({ releaseId })}
          />
        </>
      ),
    },
    {
      id: 'build',
      label: 'Build',
      chip: url.buildId === null ? null : (buildName ?? String(url.buildId)),
      onRemove: () => url.update({ buildId: null }),
      control: (
        <>
          <label htmlFor={`${id}-build`} className="sr-only">
            {t('Filter by build')}
          </label>
          <BuildSelect
            id={`${id}-build`}
            projectId={projectId}
            releaseId={url.releaseId}
            placeholder={t('All builds')}
            value={url.buildId}
            onChange={(buildId) => url.update({ buildId })}
          />
        </>
      ),
    },
    {
      id: 'assignee',
      label: 'Assignee',
      chip: assigneeName === null ? null : (assigneeName ?? String(url.assignee)),
      onRemove: () => url.update({ assignee: null }),
      control: (
        <ComboboxSelect
          aria-label={t('Filter by assignee')}
          placeholder={t('Anyone')}
          clearLabel={t('Anyone')}
          options={assigneeOptions}
          value={url.assignee === null ? null : String(url.assignee)}
          onChange={(v) => url.update({ assignee: v === 'me' ? 'me' : v ? Number(v) : null })}
          className="w-full"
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
              className="max-w-[360px] flex-[1_1_240px]"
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
          onClear={url.clear}
          count={page ? pluralize(total, 'defect') : ''}
          actions={
            <Toggle
              size="sm"
              variant="outline"
              pressed={openOnly}
              onPressedChange={() => url.update({ status: openOnly ? [] : OPEN_SET })}
              className="h-7 rounded-full px-3 text-xs"
            >
              {t('Open defects only')}
            </Toggle>
          }
          viewOptions={
            <ViewOptionsMenu
              columns={COLUMNS}
              hidden={columns.hidden}
              onToggle={columns.toggle}
              onReset={columns.showAll}
            />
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
        {pages > 1 && (
          <div className="border-t p-4">
            <PagePagination
              page={Math.min(url.page, pages)}
              pages={pages}
              onChange={(p) => url.update({ page: p })}
            />
          </div>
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
