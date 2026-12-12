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
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { useDefects } from '@/services/defects';
import { useIntegrationsStatus } from '@/services/integrations';
import { useMembers } from '@/services/projects';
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
        <div className="flex flex-col gap-3 p-4 pb-3">
          <div className="flex flex-wrap items-end gap-3">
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
            <MultiSelect
              aria-label={t('Filter by status')}
              placeholder={t('All statuses')}
              searchable={false}
              options={STATUS_OPTIONS}
              value={url.status}
              onChange={(v) => url.update({ status: v as DefectStatus[] })}
              className="w-[230px]"
            />
            <MultiSelect
              aria-label={t('Filter by severity')}
              placeholder={t('All severities')}
              searchable={false}
              options={SEVERITY_OPTIONS}
              value={url.severity}
              onChange={(v) => url.update({ severity: v as DefectSeverity[] })}
              className="w-[200px]"
            />
            <div className="w-[190px]">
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
            </div>
            <div className="w-[190px]">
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
            </div>
            <ComboboxSelect
              aria-label={t('Filter by assignee')}
              placeholder={t('Anyone')}
              clearLabel={t('Anyone')}
              options={assigneeOptions}
              value={url.assignee === null ? null : String(url.assignee)}
              onChange={(v) => url.update({ assignee: v === 'me' ? 'me' : v ? Number(v) : null })}
              className="w-[190px]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Toggle
                size="sm"
                variant="outline"
                pressed={openOnly}
                onPressedChange={() => url.update({ status: openOnly ? [] : OPEN_SET })}
                className="h-7 rounded-full px-3 text-xs"
              >
                {t('Open defects only')}
              </Toggle>
              {filtered && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={url.clear}>
                  {t('Clear filters')}
                </Button>
              )}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {page ? pluralize(total, 'defect') : ''}
            </p>
          </div>
        </div>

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
                  <TableHead>{t('Title')}</TableHead>
                  <TableHead className="w-[100px]">{t('Severity')}</TableHead>
                  <TableHead className="w-[80px]">{t('Priority')}</TableHead>
                  <TableHead className="w-[112px]">{t('Status')}</TableHead>
                  <TableHead className="w-[136px]">{t('Assignee')}</TableHead>
                  <TableHead className="w-[116px]">{t('Release')}</TableHead>
                  <TableHead className="w-[128px]">{t('Jira')}</TableHead>
                  <TableHead className="w-[104px]">{t('Updated')}</TableHead>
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
                      <TableCell>
                        <SeverityLabel severity={d.severity} />
                      </TableCell>
                      <TableCell>
                        <PriorityLabel priority={d.priority} />
                      </TableCell>
                      <TableCell>
                        <DefectStatusBadge status={d.status} />
                      </TableCell>
                      <TableCell className="max-w-0">
                        <span
                          className={`block truncate ${d.assignee ? '' : 'text-muted-foreground'}`}
                        >
                          {d.assignee?.displayName ?? t('Unassigned')}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-0">
                        <span
                          className={`block truncate ${d.release ? '' : 'text-muted-foreground'}`}
                        >
                          {d.release?.name ?? '—'}
                        </span>
                      </TableCell>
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
                      <TableCell className="whitespace-nowrap">
                        <span
                          className="text-sm text-muted-foreground"
                          title={formatDateTime(d.updatedAt)}
                        >
                          {formatRelative(d.updatedAt)}
                        </span>
                      </TableCell>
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
