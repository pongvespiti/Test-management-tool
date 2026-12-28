'use client';

import { type MyWorkDTO, type MyWorkRange } from '@tmt/shared';
import { ChevronLeft, ChevronRight, ClipboardCopy, Clock, ListTodo, Search } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState, Spinner } from '@/components/common/error-alert';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import { ViewOptionsMenu } from '@/components/common/view-options-menu';
import { PageHeader } from '@/components/common/page-header';
import { UserSelect } from '@/components/common/user-select';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDuration } from '@/features/runs/time';
import { Refreshing, SectionCard } from '@/features/reports/report-ui';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useT } from '@/lib/i18n';
import { useMyWork } from '@/services/my-work';
import { copyText } from '@/lib/clipboard';
import { formatDate, pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { ActivityStats } from './activity-stats';
import { LogTimeDialog } from '@/features/time/log-time-dialog';
import { TimeTotals, totalSeconds } from '@/features/time/time-totals';
import { useProject } from '@/providers/project-provider';
import { useOptions } from '@/services/options';
import type { TopicSuiteValue } from '@/features/topics/topic-suite-filter';
import { MyTopics } from './my-topics';
import { periodTitle, shiftPeriod, summaryText } from './my-work-format';
import { groupWaiting } from './waiting-model';
import { WAITING_COLUMNS, WaitingTable } from './waiting-table';

/** Display text of the period lengths the backend offers (`OptionsDTO.myWorkRanges`). */
const RANGE_LABELS: Record<MyWorkRange, string> = { day: 'Day', week: 'Week', month: 'Month' };
const PREVIOUS_LABELS: Record<MyWorkRange, string> = {
  day: 'Previous day',
  week: 'Previous week',
  month: 'Previous month',
};
const NEXT_LABELS: Record<MyWorkRange, string> = {
  day: 'Next day',
  week: 'Next week',
  month: 'Next month',
};
const DEFAULT_RANGE: MyWorkRange = 'day';
const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;
const TH = 'h-9 bg-muted text-xs font-semibold text-muted-foreground';

/** Run cases waiting for me, and what I tested in a day or a week (copy-ready for reports). */
export function MyWorkPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <MyWork />
    </Suspense>
  );
}

function MyWork() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const ranges = useOptions().data?.myWorkRanges;
  const range: MyWorkRange = ranges?.find((r) => r === params.get('range')) ?? DEFAULT_RANGE;
  const dateParam = params.get('date');
  const date = dateParam && DATE_PARAM.test(dateParam) ? dateParam : null;
  const userParam = Number(params.get('user'));
  const userId = Number.isInteger(userParam) && userParam > 0 ? userParam : null;
  const releaseParam = Number(params.get('release'));
  const releaseId = Number.isInteger(releaseParam) && releaseParam > 0 ? releaseParam : null;
  const query = useMyWork(projectId, range, date, userId);
  const topic = params.get('topic')?.trim() || null;
  const suiteParam = Number(params.get('suite'));
  const suiteId = Number.isInteger(suiteParam) && suiteParam > 0 ? suiteParam : null;
  const pickTopicSuite = (next: TopicSuiteValue) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next.topic) out.set('topic', next.topic);
      else out.delete('topic');
      if (next.suiteId) out.set('suite', String(next.suiteId));
      else out.delete('suite');
      return out;
    });
  const pickRelease = (next: number | null) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next) out.set('release', String(next));
      else out.delete('release');
      return out;
    });
  const pickUser = (next: number | null) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next) out.set('user', String(next));
      else out.delete('user');
      return out;
    });

  const go = (next: { range?: MyWorkRange; date?: string | null }) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      const r = next.range ?? range;
      if (r === DEFAULT_RANGE) out.delete('range');
      else out.set('range', r);
      const d = next.date === undefined ? date : next.date;
      if (d) out.set('date', d);
      else out.delete('date');
      return out;
    });

  const data = query.data;
  const copy = async () => {
    if (!data) return;
    if (await copyText(summaryText(data, project.name))) {
      notifySuccess('Summary copied', 'Paste it into your report.');
    } else {
      notifyError(new Error('The browser blocked copying.'), 'Could not copy the summary');
    }
  };

  return (
    <>
      <PageHeader
        help="my-work"
        eyebrow={project.name}
        title="My work"
        subtitle={t(
          'The topics handed to you, the cases waiting for you, and what you tested in a day or a week.',
        )}
      />
      <div className="flex flex-col gap-6">
        {can('viewTeam') && (
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="my-work-person" className="text-sm font-medium">
              {t('Person')}
            </label>
            <div className="w-72">
              <UserSelect
                id="my-work-person"
                projectId={projectId}
                value={userId}
                onChange={pickUser}
                current={data?.user}
                placeholder={t('Me')}
              />
            </div>
            {userId !== null && (
              <p className="text-sm text-muted-foreground">
                {t('Showing the work of another member (read-only view).')}
              </p>
            )}
          </div>
        )}
        <QueryState query={query}>
          {data && (
            <>
              <MyTopics
                projectId={projectId}
                userId={data.user.id}
                releaseId={releaseId}
                onRelease={pickRelease}
                topic={topic}
                suiteId={suiteId}
                onTopicSuite={pickTopicSuite}
                own={userId === null}
              />
              <SectionCard
                title={t('Activity')}
                subtitle={periodTitle(data.range, data.from, data.to)}
                actions={
                  <>
                    {ranges && (
                      <SegmentedControl
                        aria-label={t('Period length')}
                        value={range}
                        options={ranges.map((r) => ({ value: r, label: t(RANGE_LABELS[r]) }))}
                        onChange={(next) => go({ range: next, date: data.from })}
                      />
                    )}
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t(PREVIOUS_LABELS[range])}
                        onClick={() => go({ date: shiftPeriod(range, data.from, -1) })}
                      >
                        <ChevronLeft />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t(NEXT_LABELS[range])}
                        onClick={() => go({ date: shiftPeriod(range, data.from, 1) })}
                      >
                        <ChevronRight />
                      </Button>
                      <Button variant="outline" onClick={() => go({ date: null })}>
                        {t('Today')}
                      </Button>
                    </div>
                    <Button variant="outline" onClick={() => void copy()}>
                      <ClipboardCopy /> {t('Copy summary')}
                    </Button>
                  </>
                }
              >
                <Refreshing active={query.isFetching}>
                  <Done data={data} other={userId !== null} />
                </Refreshing>
              </SectionCard>
              <Waiting data={data} projectId={projectId} other={userId !== null} />
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}

/** Cases waiting for the person: grouped by result, searchable, columns chosen in View options. */
function Waiting({
  data,
  projectId,
  other,
}: {
  data: MyWorkDTO;
  projectId: number;
  other: boolean;
}) {
  const t = useT();
  const { assigned } = data;
  const { can } = useProject();
  const name = data.user.displayName;
  const [text, setText] = useState('');
  const [logging, setLogging] = useState(false);
  const columns = useHiddenColumns('tmt:myWorkHiddenColumns');
  const groups = groupWaiting(assigned.items, text);
  const shown = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <SectionCard
      title={other ? t('Waiting for {name}', { name }) : t('Waiting for me')}
      subtitle={
        other
          ? t(
              'Cases assigned to {name}, or in their runs and not assigned to anyone, in plans that are not completed.',
              { name },
            )
          : t(
              'Cases assigned to you, or in your runs and not assigned to anyone, in plans that are not completed.',
            )
      }
      flush
      actions={
        <>
          {assigned.total > 0 && (
            <span className="text-sm text-muted-foreground">
              {assigned.ng} {t('NG ·')} {assigned.blocked} {t('blocked ·')} {assigned.untested}{' '}
              {t('untested')}
              {assigned.remainingEstimateMinutes > 0 &&
                ` · ${t('about {time} left', {
                  time: formatDuration(assigned.remainingEstimateMinutes * 60),
                })}`}
            </span>
          )}
          {!other && can('execute') && (
            <Button onClick={() => setLogging(true)}>
              <Clock /> {t('Log time')}
            </Button>
          )}
        </>
      }
    >
      <LogTimeDialog open={logging} onClose={() => setLogging(false)} />
      {assigned.total === 0 ? (
        <EmptyState
          compact
          icon={<ListTodo className="size-6" strokeWidth={1.6} />}
          title={
            other ? t('Nothing is waiting for {name}', { name }) : t('Nothing is waiting for you')
          }
          description={t('Cases show up here when a run is theirs or a case is assigned to them.')}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
            <SearchInput
              className="min-w-[260px] flex-1"
              aria-label={t('Filter cases')}
              placeholder={t('Filter cases…')}
              value={text}
              onValueChange={setText}
              onClear={() => setText('')}
            />
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              {t('{count} cases', { count: shown })}
            </span>
            <ViewOptionsMenu
              columns={WAITING_COLUMNS}
              hidden={columns.hidden}
              onToggle={columns.toggle}
              onReset={columns.showAll}
            />
          </div>
          {groups.length === 0 ? (
            <EmptyState
              compact
              icon={<Search className="size-6" strokeWidth={1.6} />}
              title={t('No case matches')}
              description={t('Change or clear the text to see the waiting cases again.')}
            />
          ) : (
            <WaitingTable
              groups={groups}
              projectId={projectId}
              show={(id) => !columns.hidden.has(id)}
            />
          )}
          {assigned.truncated && (
            <p className="px-5 py-3 text-sm text-muted-foreground">
              {t('Showing the first {count} of {total} cases (NG and blocked first).', {
                count: assigned.items.length,
                total: assigned.total,
              })}
            </p>
          )}
        </>
      )}
    </SectionCard>
  );
}

function Done({ data, other }: { data: MyWorkDTO; other: boolean }) {
  const t = useT();
  const { summary } = data;
  const { counts } = summary;
  return (
    <div className="flex flex-col gap-6">
      <ActivityStats
        stats={[
          { label: t('Cases tested'), value: summary.executed },
          {
            label: t('Time spent'),
            value: formatDuration(
              totalSeconds({
                elapsedSec: summary.elapsedSec,
                waitingSec: summary.waitingSec,
                loggedSec: summary.loggedSec,
              }),
            ),
            detail: (
              <TimeTotals
                time={{
                  elapsedSec: summary.elapsedSec,
                  waitingSec: summary.waitingSec,
                  loggedSec: summary.loggedSec,
                }}
              />
            ),
          },
          { label: t('NG found'), value: counts.ng },
        ]}
      />
      {summary.executed === 0 ? (
        <SectionCard title={t('Results by release and build')} flush>
          <EmptyState
            compact
            icon={<ListTodo className="size-6" strokeWidth={1.6} />}
            title={t('No results recorded in this period')}
            description={t('Results recorded on a run appear here.')}
          />
        </SectionCard>
      ) : (
        <SectionCard
          title={t('Results by release and build')}
          subtitle={t('Each case is counted once, by its latest result in the period.')}
          flush
        >
          <Table className="min-w-[560px]">
            <TableHeader>
              <TableRow>
                <TableHead className={TH}>{t('Release · build')}</TableHead>
                <TableHead className={`${TH} w-[90px]`}>{t('Cases')}</TableHead>
                <TableHead className={`${TH} min-w-[230px]`}>{t('Results')}</TableHead>
                <TableHead className={`${TH} w-[110px]`}>{t('Time')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.groups.map((g) => (
                <TableRow key={`${g.release?.id ?? 0}-${g.build?.id ?? 0}`}>
                  <TableCell>
                    {g.release?.name ?? (
                      <span className="text-muted-foreground">{t('No release')}</span>
                    )}
                    {g.build && <span className="block font-mono text-xs">{g.build.name}</span>}
                  </TableCell>
                  <TableCell>{g.executed}</TableCell>
                  <TableCell>
                    <StackedProgress counts={g.counts} showSummary />
                  </TableCell>
                  <TableCell>{formatDuration(g.elapsedSec)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}
      {data.range === 'week' && summary.executed > 0 && (
        <SectionCard title={t('By day')} flush>
          <Table className="min-w-[420px]">
            <TableHeader>
              <TableRow>
                <TableHead className={TH}>{t('Day')}</TableHead>
                <TableHead className={`${TH} w-[110px]`}>{t('Cases')}</TableHead>
                <TableHead className={`${TH} w-[130px]`}>{t('Time')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.days.map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{formatDate(d.date)}</TableCell>
                  <TableCell>
                    {d.executed || <span className="text-muted-foreground">0</span>}
                  </TableCell>
                  <TableCell>{formatDuration(d.elapsedSec)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}
      {summary.defects.length > 0 && (
        <SectionCard
          title={
            other
              ? t('Defects {name} reported', { name: data.user.displayName })
              : t('Defects I reported')
          }
          subtitle={pluralize(summary.defects.length, 'defect')}
          flush
        >
          <DefectRows data={data} />
        </SectionCard>
      )}
    </div>
  );
}

function DefectRows({ data }: { data: MyWorkDTO }) {
  const { projectId } = useProject();
  return (
    <ul className="divide-y">
      {data.summary.defects.map((d) => (
        <li key={d.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
          <MonoId>{d.key}</MonoId>
          <Link
            href={routes.defect(projectId, d.id)}
            className="font-medium text-primary hover:underline"
          >
            {d.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
