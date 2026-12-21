'use client';

import type { SessionDTO, SessionNoteKind } from '@tmt/shared';
import { SESSION_NOTE_KINDS } from '@tmt/shared';
import { SESSION_NOTE_KIND_LABELS } from '@/lib/labels';
import { Pencil, Pause, Play, RotateCcw, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { DefectStatusBadge, SeverityLabel } from '@/components/common/badges';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { confirmDelete } from '@/components/common/confirm-host';
import { EnvGrid } from '@/components/common/env-grid';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import { MultilineText } from '@/components/common/multiline-text';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useDefects } from '@/services/defects';
import {
  useAddSessionNote,
  useDeleteSession,
  useLinkSessionDefect,
  useRemoveSessionNote,
  useSession,
  useUnlinkSessionDefect,
  useUpdateSession,
  type SessionAction,
} from '@/services/sessions';
import { formatDateTime, formatRelative } from '@/lib/format';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { UserAvatar } from '../collab/user-avatar';
import { FieldLabel } from '../runs/run-ui';
import { SectionCard } from '../reports/report-ui';
import { NoteKindBadge, SessionStatusBadge } from './session-badges';
import { formatMinutes, timeBox } from './session-format';
import { SessionForm } from './session-form';
import { countNotesByKind, filterNotes, type NoteKindFilter } from './session-note-filter';
import { nextSessionAction, SESSION_ACTION_TEXT, useSessionRunner } from './session-actions';
import { useNow } from '@/hooks/use-now';

/** Route `/projects/[projectId]/sessions/[sessionId]`. */
export function SessionDetailPage() {
  const t = useT();
  const { projectId } = useProject();
  const params = useParams<{ sessionId?: string | string[] }>();
  const raw = params?.sessionId;
  const sessionId = toId(Array.isArray(raw) ? raw[0] : raw);
  const session = useSession(projectId, sessionId);
  const crumbs = [{ label: 'Exploratory', href: routes.sessions(projectId) }];

  if (sessionId === null)
    return (
      <>
        <PageHeader help="session" title="Session" breadcrumbs={crumbs} />
        <ErrorAlert
          error={new Error('This session address is not valid.')}
          title={t('Not found')}
        />
      </>
    );
  if (session.isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  if (session.isError || !session.data)
    return (
      <>
        <PageHeader
          help="session"
          title="Session"
          breadcrumbs={[...crumbs, { label: `#${sessionId}` }]}
        />
        <div className="flex max-w-[560px] flex-col gap-4">
          <ErrorAlert error={session.error} onRetry={() => void session.refetch()} />
          <Button asChild variant="outline" className="w-fit">
            <Link href={routes.sessions(projectId)}>{t('Back to sessions')}</Link>
          </Button>
        </div>
      </>
    );
  return <SessionDetail session={session.data} />;
}

const ACTION_ICONS: Record<SessionAction, ReactNode> = {
  start: <Play />,
  complete: <Pause />,
  resume: <RotateCcw />,
};

function SessionDetail({ session }: { session: SessionDTO }) {
  const t = useT();
  const { projectId, can, role } = useProject();
  const { user } = useAuth();
  const router = useRouter();
  const editor = useModalTarget<'edit'>();
  const runner = useSessionRunner(projectId);
  const remove = useDeleteSession(projectId);
  const running = session.status === 'in_progress';
  const now = useNow(15_000, running);
  const box = timeBox(session, now);
  const canExecute = can('execute');
  const canDelete =
    canExecute &&
    (role === 'lead' || user?.id === session.owner?.id || user?.id === session.createdBy?.id);

  const next = nextSessionAction(session.status);

  const del = () =>
    confirmDelete(
      `session ${session.key}`,
      async () => {
        try {
          await remove.mutateAsync(session.id);
          notifySuccess(translateNow('{key} deleted.', { key: session.key }));
          router.push(routes.sessions(projectId));
        } catch (err) {
          notifyError(err, 'Could not delete the session');
        }
      },
      'Its notes and defect links are deleted with it; the defects stay.',
    );

  return (
    <>
      <PageHeader
        help="session"
        breadcrumbs={[
          { label: 'Exploratory', href: routes.sessions(projectId) },
          { label: session.key },
        ]}
        eyebrow={<MonoId>{session.key}</MonoId>}
        badges={<SessionStatusBadge status={session.status} />}
        title={session.title}
        actions={
          canExecute && (
            <>
              <Button variant="outline" onClick={() => editor.open('edit')}>
                <Pencil /> {t('Edit')}
              </Button>
              {canDelete && (
                <Button variant="outline" onClick={del} aria-label={t('Delete session')}>
                  <Trash2 /> {t('Delete')}
                </Button>
              )}
              <Button onClick={() => void runner.run(session, next)} loading={runner.pending}>
                {ACTION_ICONS[next]}
                {t(SESSION_ACTION_TEXT[next].label)}
              </Button>
            </>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <SectionCard title={t('Charter')}>
            <div className="flex flex-col gap-4">
              <MultilineText value={session.charter} empty={t('No charter written.')} />
              {session.references && (
                <div className="flex flex-col gap-1">
                  <FieldLabel>{t('References')}</FieldLabel>
                  <p className="text-sm">{session.references}</p>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <FieldLabel>{t('Test environment')}</FieldLabel>
                <EnvGrid entries={session.environment} />
              </div>
            </div>
          </SectionCard>
          <NotesSection session={session} canWrite={canExecute} />
          <DebriefSection session={session} canWrite={canExecute} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <SectionCard title={t('Session')}>
            <div className="flex flex-col gap-4">
              <TimerBlock session={session} used={box.used} state={box.state} ratio={box.ratio} />
              <dl className="m-0 grid grid-cols-[100px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">{t('Tester')}</dt>
                <dd className="m-0 flex items-center gap-2">
                  {session.owner ? (
                    <>
                      <UserAvatar user={session.owner} size={22} />
                      {session.owner.displayName}
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
                <dt className="text-muted-foreground">{t('Release')}</dt>
                <dd className="m-0">{session.release?.name ?? '—'}</dd>
                <dt className="text-muted-foreground">{t('Build')}</dt>
                <dd className="m-0">{session.build?.name ?? '—'}</dd>
                <dt className="text-muted-foreground">{t('Started')}</dt>
                <dd className="m-0">
                  {session.startedAt ? formatDateTime(session.startedAt) : '—'}
                </dd>
                <dt className="text-muted-foreground">{t('Ended')}</dt>
                <dd className="m-0">{session.endedAt ? formatDateTime(session.endedAt) : '—'}</dd>
              </dl>
            </div>
          </SectionCard>
          <DefectsSection session={session} canWrite={canExecute} />
        </div>
      </div>
      {editor.opened && <SessionForm key={editor.key} session={session} onClose={editor.close} />}
    </>
  );
}

function TimerBlock({
  session,
  used,
  state,
  ratio,
}: {
  session: SessionDTO;
  used: number;
  state: 'none' | 'within' | 'near' | 'over';
  ratio: number;
}) {
  const t = useT();
  if (!session.startedAt)
    return (
      <p className="text-sm text-muted-foreground">
        {t('Not started.')}
        {session.timeBoxMinutes
          ? ` ${t('Time box {time}.', { time: formatMinutes(session.timeBoxMinutes) })}`
          : ''}
      </p>
    );
  const color =
    state === 'over' ? 'bg-destructive' : state === 'near' ? 'bg-[#E8590C]' : 'bg-primary';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tabular-nums" data-testid="session-elapsed">
          {formatMinutes(used)}
        </span>
        {session.timeBoxMinutes ? (
          <span className="text-sm text-muted-foreground">
            {t('of')} {formatMinutes(session.timeBoxMinutes)}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">{t('no time box')}</span>
        )}
      </div>
      {session.timeBoxMinutes ? (
        <>
          <div
            role="progressbar"
            aria-label={t('Time box used')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(ratio * 100))}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn('h-full', color)}
              style={{ width: `${Math.min(100, ratio * 100)}%` }}
            />
          </div>
          {state === 'over' && session.status === 'in_progress' && (
            <p className="text-sm font-medium text-destructive">
              {t('Time box passed — wrap up or complete the session.')}
            </p>
          )}
        </>
      ) : null}
    </div>
  );
}

function NotesSection({ session, canWrite }: { session: SessionDTO; canWrite: boolean }) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const add = useAddSessionNote(projectId);
  const remove = useRemoveSessionNote(projectId);
  const [kind, setKind] = useState<SessionNoteKind>('note');
  const [body, setBody] = useState('');
  const [filterKind, setFilterKind] = useState<NoteKindFilter>('all');
  const [search, setSearch] = useState('');
  const counts = useMemo(() => countNotesByKind(session.notes), [session.notes]);
  const shown = useMemo(
    () => filterNotes(session.notes, filterKind, search),
    [session.notes, filterKind, search],
  );
  const completed = session.status === 'completed';

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    try {
      await add.mutateAsync({ sessionId: session.id, kind, body: text });
      setBody('');
      setKind('note');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SESSION_COMPLETED')
        notifyError(err, 'The session is completed — resume it to add notes');
      else notifyError(err, 'Could not add the note');
    }
  };

  return (
    <SectionCard
      title={t('Notes')}
      subtitle={t('{count} in order of time', { count: session.notes.length })}
    >
      <div className="flex flex-col gap-4">
        {canWrite && (
          <div className="flex flex-col gap-2">
            <FieldLabel>{t('Type of new note')}</FieldLabel>
            <SegmentedControl
              aria-label={t('Note kind')}
              value={kind}
              onChange={setKind}
              options={SESSION_NOTE_KINDS.map((k) => ({
                value: k,
                label: SESSION_NOTE_KIND_LABELS[k],
              }))}
            />
            <Textarea
              aria-label={t('New note')}
              rows={2}
              value={body}
              disabled={completed}
              placeholder={
                completed
                  ? t('The session is completed — resume it to add notes')
                  : t('What did you try, see or wonder? Ctrl+Enter to add')
              }
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
            <div className="flex justify-end">
              <Button
                onClick={() => void submit()}
                loading={add.isPending}
                disabled={completed || body.trim() === ''}
              >
                {t('Add note')}
              </Button>
            </div>
          </div>
        )}
        {session.notes.length > 0 && (
          <div className="flex flex-col gap-2 border-t pt-4">
            <div className="max-w-full overflow-x-auto">
              <SegmentedControl
                aria-label={t('Filter notes by kind')}
                value={filterKind}
                onChange={setFilterKind}
                options={[
                  { value: 'all' as NoteKindFilter, label: `${t('All')} ${counts.all}` },
                  ...SESSION_NOTE_KINDS.map((k) => ({
                    value: k as NoteKindFilter,
                    label: `${SESSION_NOTE_KIND_LABELS[k]} ${counts[k]}`,
                  })),
                ]}
              />
            </div>
            <SearchInput
              aria-label={t('Search notes')}
              placeholder={t('Search notes')}
              value={search}
              onValueChange={setSearch}
            />
          </div>
        )}
        {session.notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('No notes yet.')}</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('No notes match.')}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {shown.map((n) => {
              const mayDelete = canWrite && (role === 'lead' || n.author?.id === user?.id);
              return (
                <li key={n.id} className="flex gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <NoteKindBadge kind={n.kind} />
                      <span>{n.author?.displayName ?? t('Unknown')}</span>
                      <span title={formatDateTime(n.createdAt)}>{formatRelative(n.createdAt)}</span>
                    </div>
                    <MultilineText value={n.body} />
                  </div>
                  {mayDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('Delete note')}
                      loading={remove.isPending && remove.variables?.noteId === n.id}
                      onClick={() =>
                        remove
                          .mutateAsync({ sessionId: session.id, noteId: n.id })
                          .catch((err) => notifyError(err, 'Could not delete the note'))
                      }
                    >
                      <X />
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </SectionCard>
  );
}

function DebriefSection({ session, canWrite }: { session: SessionDTO; canWrite: boolean }) {
  const t = useT();
  const { projectId } = useProject();
  const update = useUpdateSession(projectId);
  const [text, setText] = useState(session.summary ?? '');
  const dirty = text.trim() !== (session.summary ?? '').trim();

  const save = async () => {
    try {
      await update.mutateAsync({ sessionId: session.id, summary: text.trim() });
      notifySuccess('Debrief saved.');
    } catch (err) {
      notifyError(err, 'Could not save the debrief');
    }
  };

  return (
    <SectionCard title={t('Debrief')} subtitle={t('What was found, what is left, what to do next')}>
      <div className="flex flex-col gap-3">
        {canWrite ? (
          <>
            <Textarea
              aria-label={t('Debrief')}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Summary for the team')}
            />
            <div className="flex justify-end">
              <Button onClick={() => void save()} loading={update.isPending} disabled={!dirty}>
                {t('Save debrief')}
              </Button>
            </div>
          </>
        ) : (
          <MultilineText value={session.summary} empty={t('No debrief written.')} />
        )}
      </div>
    </SectionCard>
  );
}

function DefectsSection({ session, canWrite }: { session: SessionDTO; canWrite: boolean }) {
  const t = useT();
  const { projectId } = useProject();
  const unlink = useUnlinkSessionDefect(projectId);

  return (
    <SectionCard
      title={t('Defects found')}
      subtitle={t('{count} linked', { count: session.defects.length })}
    >
      <div className="flex flex-col gap-3">
        {session.defects.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('No defects linked.')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {session.defects.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-sm">
                <Link
                  href={routes.defect(projectId, d.id)}
                  className="flex min-w-0 flex-1 flex-col gap-0.5 hover:underline"
                >
                  <span className="flex items-center gap-2">
                    <MonoId>{d.key}</MonoId>
                    <DefectStatusBadge status={d.status} />
                    <SeverityLabel severity={d.severity} />
                  </span>
                  <span className="truncate">{d.title}</span>
                </Link>
                {canWrite && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Unlink {key}', { key: d.key })}
                    onClick={() =>
                      unlink
                        .mutateAsync({ sessionId: session.id, defectId: d.id })
                        .catch((err) => notifyError(err, 'Could not unlink the defect'))
                    }
                  >
                    <X />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && <DefectPicker session={session} />}
      </div>
    </SectionCard>
  );
}

/** Links a defect of the project (the 100 newest not yet linked) to the session. */
function DefectPicker({ session }: { session: SessionDTO }) {
  const t = useT();
  const { projectId } = useProject();
  const link = useLinkSessionDefect(projectId);
  const defects = useDefects(projectId, { pageSize: 100 });
  const linked = useMemo(() => new Set(session.defects.map((d) => d.id)), [session.defects]);
  const options = (defects.data?.items ?? [])
    .filter((d) => !linked.has(d.id))
    .map((d) => ({ value: String(d.id), label: `${d.key} · ${d.title}` }));

  return (
    <>
      <ComboboxSelect
        aria-label={t('Link a defect')}
        options={options}
        value={null}
        onChange={(v) => {
          const defectId = toId(v);
          if (defectId === null) return;
          link
            .mutateAsync({ sessionId: session.id, defectId })
            .catch((err) => notifyError(err, 'Could not link the defect'));
        }}
        placeholder={t('Link an existing defect…')}
        searchPlaceholder={t('Search defects')}
        emptyText={t('No other defects')}
      />
      <p className="text-xs text-muted-foreground">
        {t('Report a new defect on the')}{' '}
        <Link className="underline" href={routes.defects(projectId)}>
          {t('Defects page')}
        </Link>
        {t(', then link it here.')}
      </p>
    </>
  );
}
