import type { SuiteDTO } from '@tmt/shared';
import type { TopicChoice } from './topic-suite-filter';

/**
 * Topics with their sub-topics from the suites of a project, in library order. A suite without a
 * topic stands for itself (as the heading in the test plan). Topics match without regard to case.
 */
export function topicChoicesOf(
  suites: ReadonlyArray<Pick<SuiteDTO, 'id' | 'name' | 'topic'>>,
): TopicChoice[] {
  const byTopic = new Map<string, { topic: string; suites: Array<{ id: number; name: string }> }>();
  for (const suite of suites) {
    const topic = suite.topic?.trim() || suite.name;
    const key = topic.toLowerCase();
    const group = byTopic.get(key) ?? { topic, suites: [] };
    group.suites.push({ id: suite.id, name: suite.name });
    byTopic.set(key, group);
  }
  return [...byTopic.values()];
}
