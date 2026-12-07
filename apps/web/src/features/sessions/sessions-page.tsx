'use client';

import type { SessionListItemDTO } from '@tmt/shared';
import { Compass, FunnelX, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { GroupByMenu } from '@/components/common/group-by-menu';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useOptions } from '@/services/options';
import { useReleases } from '@/services/projects';
import { useDeleteSession, useSessions } from '@/services/sessions';
import { nextSessionAction, SESSION_ACTION_TEXT, useSessionRunner } from './session-actions';
import { SessionForm } from './session-form';
import {
  groupSessions,
  searchSessions,
  SESSION_GROUPING_VALUES,
  SESSION_GROUPINGS,
  sortSessions,
  type SessionSort,
} from './session-list-model';
import { SessionListTable } from './session-list-table';
import { useNow } from './use-now';

const GROUP_BY_KEY = 'tmt:sessionsGroupBy';

/** The sort in the address (`sort=time&dir=desc`); `null` = newest first, as the server sends. */
function sortOf(sort: string | null, dir: string | null): SessionSort | null {
  return sort === 'time' ? { by: 'time', dir: dir === 'desc' ? 'desc' : 'asc' } : null;
}

/** Route `/projects/[projectId]/sessions`: exploratory sessions of the project (board 4D). */
export function SessionsPage() {
  const t = useT();
  const { project, projectId, can, role } = useProject();
  const { user } = useAuth();
  const router = useRouter();
  const [params, setParams] = useUrlSearchParams();
  const mine = params.get('mine') === '1';
  const sortParam = params.get('sort');
  const dirParam = params.get('dir');
  const sort = useMemo(() => sortOf(sortParam, dirParam), [sortParam, dirParam]);
  const [groupBy, setGroupBy] = useStoredChoice(GROUP_BY_KEY, SESSION_GROUPING_VALUES, 'status');
  const creator = useModalTarget<'new'>();
  const query = useSessions(projectId, { ownerId: mine && user ? user.id : undefined });
  const releases = useReleases(projectId);
  const statusOrder = useOptions().data?.values.sessionStatuses;
  const runner = useSessionRunner(projectId);
  const remove = useDeleteSession(projectId);
  const items = useMemo(() => query.data ?? [], [query.data]);
  const canExecute = can('execute');
  const now = useNow(
    30_000,
    items.some((s) => s.status === 'in_progress'),
  );

  const update = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  // Search filters instantly; the address follows after a short pause.
  const urlText = params.get('q') ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const commitText = useDebouncedCallback(
    (value: string) => update({ q: value.trim() || null }),
    300,
  );

  const visible = useMemo(() => searchSessions(items, text), [items, text]);
  const groups = useMemo(
    () =>
      groupSessions(
        sortSessions(visible, sort, now),
        groupBy,
        statusOrder ?? [],
        releases.data ?? [],
      ),
    [visible, sort, now, groupBy, statusOrder, releases.data],
  );
  const inProgress = items.filter((s) => s.status === 'in_progress').length;
  const filtering = text.trim() !== '' || mine;

  const clearFilters = () => {
    commitText.cancel();
    setText('');
    update({ q: null, mine: null });
  };

  const newButton = canExecute && (
    <Button onClick={() => creator.open('new')}>
      <Plus /> {t('New session')}
    </Button>
  );

  const deleteSession = (s: SessionListItemDTO) =>
    confirmDelete(
      `session ${s.key}`,
      async () => {
        try {
          await remove.mutateAsync(s.id);
          notifySuccess(translateNow('{key} deleted.', { key: s.key }));
        } catch (err) {
          notifyError(err, 'Could not delete the session');
        }
      },
      'Its notes and defect links are deleted with it; the defects stay.',
    );

  return (
    <>
      <PageHeader
        help="sessions"
        title="Exploratory sessions"
        subtitle={project.name}
        meta={inProgress > 0 ? t('{count} in progress', { count: inProgress }) : undefined}
        actions={newButton}
      />
      <Card className="gap-0 overflow-hidden py-0">
        <div
          role="group"
          aria-label={t('Session filters')}
          className="flex flex-wrap items-center gap-2 px-4 pt-3.5 pb-3"
        >
          <SearchInput
            aria-label={t('Search sessions')}
            placeholder={t('Search sessions…')}
            value={text}
            count={query.data ? pluralize(visible.length, 'session') : undefined}
            onValueChange={(v) => {
              setText(v);
              commitText.run(v);
            }}
            onClear={() => {
              commitText.cancel();
              setText('');
              update({ q: null });
            }}
            className="min-w-0 flex-[1_1_300px]"
          />
          <SegmentedControl
            aria-label={t('Owner')}
            value={mine ? 'mine' : 'everyone'}
            onChange={(v) => update({ mine: v === 'mine' ? '1' : null })}
            options={[
              { value: 'everyone', label: t('Everyone') },
              { value: 'mine', label: t('Mine') },
            ]}
          />
          <GroupByMenu choices={SESSION_GROUPINGS} value={groupBy} onChange={setGroupBy} />
        </div>
        <div className="border-t">
          <QueryState query={query}>
            {items.length === 0 && !mine ? (
              <EmptyState
                icon={<Compass className="size-6" strokeWidth={1.6} />}
                title={t('No exploratory sessions yet')}
                description={t(
                  'Start a session when you test without a script — for example after an unexpected result — and record what you find.',
                )}
                action={newButton || undefined}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                compact
                icon={<FunnelX className="size-6" strokeWidth={1.6} />}
                title={t('No sessions match')}
                action={
                  filtering ? (
                    <Button variant="outline" onClick={clearFilters}>
                      {t('Clear filters')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <SessionListTable
                groups={groups}
                grouping={groupBy}
                sort={sort}
                onSort={(next) =>
                  update({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null })
                }
                now={now}
                actions={{
                  canExecute,
                  stepLabel: (s) => SESSION_ACTION_TEXT[nextSessionAction(s.status)].label,
                  onStep: (s) => void runner.run(s, nextSessionAction(s.status)),
                  canDelete: (s) => canExecute && (role === 'lead' || user?.id === s.owner?.id),
                  onDelete: deleteSession,
                }}
              />
            )}
          </QueryState>
        </div>
      </Card>
      {creator.opened && (
        <SessionForm
          key={creator.key}
          session={null}
          onClose={creator.close}
          onSaved={(saved) => router.push(routes.session(projectId, saved.id))}
        />
      )}
    </>
  );
}
