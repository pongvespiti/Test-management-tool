'use client';

import { Layers } from 'lucide-react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { Refreshing, SectionCard } from '@/features/reports/report-ui';
import { isReleaseGone, ReleaseGone } from '@/features/topics/release-gone';
import { TopicTree } from '@/features/topics/topic-tree';
import { TopicSuiteFilter, type TopicSuiteValue } from '@/features/topics/topic-suite-filter';
import { useT } from '@/lib/i18n';
import { useTopics } from '@/services/topics';

/** Topics of one person in a release: topic → suite → run → section → case, with progress. */
export function MyTopics({
  projectId,
  userId,
  releaseId,
  onRelease,
  topic,
  suiteId,
  onTopicSuite,
  own,
}: {
  projectId: number;
  userId: number;
  releaseId: number | null;
  onRelease: (id: number | null) => void;
  /** Show one topic and / or one sub-topic (suite) only. */
  topic: string | null;
  suiteId: number | null;
  onTopicSuite: (next: TopicSuiteValue) => void;
  /** The list of the signed-in user (wording only). */
  own: boolean;
}) {
  const t = useT();
  const query = useTopics(projectId, releaseId, userId, { topic, suiteId });
  const filtered = topic !== null || suiteId !== null;
  const data = query.data;
  const person = data?.user?.displayName ?? '';
  return (
    <SectionCard
      title={own ? t('My topics') : t('Topics of {name}', { name: person })}
      subtitle={t(
        'Everything handed out in the release, finished topics included. Open a run to see its sections and cases.',
      )}
      actions={
        data && (data.releases.length > 0 || data.filterOptions.length > 0) ? (
          <div className="flex flex-wrap items-center gap-2">
            <TopicSuiteFilter
              choices={data.filterOptions}
              value={{ topic, suiteId }}
              onChange={onTopicSuite}
              className="w-[230px]"
            />
            {data.releases.length > 0 && (
              <>
                <label
                  htmlFor="my-topics-release"
                  className="text-sm font-medium text-muted-foreground"
                >
                  {t('Release')}
                </label>
                <ComboboxSelect
                  id="my-topics-release"
                  className="w-[220px]"
                  options={data.releases.map((r) => ({
                    value: String(r.id),
                    label: r.name,
                  }))}
                  value={data.release ? String(data.release.id) : null}
                  onChange={(v) => onRelease(v ? Number(v) : null)}
                  searchable={data.releases.length > 8}
                  emptyText={t('No releases')}
                />
              </>
            )}
          </div>
        ) : undefined
      }
      flush
    >
      {isReleaseGone(query.error) ? (
        <ReleaseGone onShowCurrent={() => onRelease(null)} />
      ) : (
        <QueryState query={query}>
          {data && (
            <Refreshing active={query.isFetching}>
              {data.topics.length === 0 && filtered ? (
                <EmptyState
                  compact
                  icon={<Layers className="size-6" strokeWidth={1.6} />}
                  title={t('No topic matches the filter')}
                  description={t('Choose another topic or sub-topic, or clear the filter.')}
                />
              ) : data.topics.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Layers className="size-6" strokeWidth={1.6} />}
                  title={
                    own ? t('No topic is handed to you in this release') : t('Nothing handed out')
                  }
                  description={t('A manager or a lead gives test runs to people on the Team page.')}
                />
              ) : (
                <TopicTree projectId={projectId} topics={data.topics} userId={userId} own={own} />
              )}
            </Refreshing>
          )}
        </QueryState>
      )}
    </SectionCard>
  );
}
