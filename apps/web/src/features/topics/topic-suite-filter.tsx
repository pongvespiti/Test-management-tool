'use client';

import { ComboboxSelect } from '@/components/common/combobox-select';
import { useT } from '@/lib/i18n';

/** A topic with its sub-topics (suites). A suite without a topic is its own topic. */
export interface TopicChoice {
  topic: string;
  suites: ReadonlyArray<{ id: number; name: string }>;
}

export interface TopicSuiteValue {
  topic: string | null;
  suiteId: number | null;
}

/** The value after one of the two pickers changed; a sub-topic of another topic is dropped. */
export function nextTopicSuite(
  choices: readonly TopicChoice[],
  current: TopicSuiteValue,
  patch: Partial<TopicSuiteValue>,
): TopicSuiteValue {
  const next = { ...current, ...patch };
  if ('topic' in patch && next.topic !== null && next.suiteId !== null) {
    const group = choices.find((c) => c.topic.toLowerCase() === next.topic!.toLowerCase());
    if (!group?.suites.some((s) => s.id === next.suiteId)) next.suiteId = null;
  }
  return next;
}

/**
 * Two pickers for lists of runs: the big topic (e.g. System test) and one sub-topic under it
 * (e.g. Unit operation test). With a topic chosen, only its sub-topics are offered. The choices
 * come from the server, so a filtered list still shows the other choices.
 */
export function TopicSuiteFilter({
  choices,
  value,
  onChange,
  className,
}: {
  choices: readonly TopicChoice[];
  value: TopicSuiteValue;
  onChange: (next: TopicSuiteValue) => void;
  className?: string;
}) {
  const t = useT();
  const topicValue =
    value.topic === null
      ? null
      : (choices.find((c) => c.topic.toLowerCase() === value.topic!.toLowerCase())?.topic ??
        value.topic);
  const topicOptions = choices.map((c) => ({ value: c.topic, label: c.topic }));
  const suites = (
    value.topic === null
      ? choices.flatMap((c) => c.suites)
      : (choices.find((c) => c.topic.toLowerCase() === value.topic!.toLowerCase())?.suites ?? [])
  ).map((s) => ({ value: String(s.id), label: s.name }));
  return (
    <>
      <ComboboxSelect
        aria-label={t('Filter by topic')}
        placeholder={t('All topics')}
        clearLabel={t('All topics')}
        options={topicOptions}
        value={topicValue}
        onChange={(v) => onChange(nextTopicSuite(choices, value, { topic: v || null }))}
        className={className}
      />
      <ComboboxSelect
        aria-label={t('Filter by sub-topic')}
        placeholder={t('All sub-topics')}
        clearLabel={t('All sub-topics')}
        options={suites}
        value={value.suiteId === null ? null : String(value.suiteId)}
        onChange={(v) =>
          onChange(nextTopicSuite(choices, value, { suiteId: v ? Number(v) : null }))
        }
        className={className}
      />
    </>
  );
}
