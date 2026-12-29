'use client';

import type { UserRef } from '@tmt/shared';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { OUTCOMES } from './run-row';
import { succeeded } from './send';
import type { Handouts, Mark } from './use-handouts';

const DATE_ONLY = (m: Mark) => m.undo !== undefined && m.undo.testerId === m.testerId;

/** What the last press did, in words; empty when there is nothing to say. */
export function useNoticeText(handouts: Handouts, people: ReadonlyMap<number, UserRef>) {
  const t = useT();
  const { latest, undone, failed, progress, marks, batch } = handouts;
  const name = (id: number) => people.get(id)?.displayName ?? t('somebody else');
  const given = latest.filter((m) => succeeded({ ...m, runId: m.pick.id }));
  const refused = latest.filter((m) => !given.includes(m));
  // After an Undo, name what it left (what the hand-out refused was said before). A former tester
  // counts as done but still needs its reason said.
  const said = latest.filter((m) =>
    undone ? m.kept : !given.includes(m) || m.outcome === 'tester_gone',
  );
  const lines = said.map((m) => {
    const why = t(OUTCOMES[m.outcome].label);
    const now =
      m.outcome === 'changed_by_other' && m.testerId !== null
        ? ` (${t('now with {name}', { name: name(m.testerId) })})`
        : '';
    return `${m.pick.code} · ${m.pick.planDocNo}: ${why}${now}`;
  });

  const headline = () => {
    if (progress) {
      return t('Sending {sent} of {runs}', {
        sent: formatNumber(progress.sent),
        runs: pluralize(progress.total, 'run'),
      });
    }
    if (undone) {
      return t('Put back {count} of {runs}', {
        count: formatNumber(undone.count),
        runs: pluralize(undone.of, 'run'),
      });
    }
    if (latest.length === 0) return '';
    const runs =
      refused.length === 0
        ? pluralize(given.length, 'run')
        : t('{ok} of {runs}', {
            ok: formatNumber(given.length),
            runs: pluralize(latest.length, 'run'),
          });
    const topics = [...new Set(given.map((m) => m.pick.topic))];
    const about = topics.length === 1 ? ` (${topics[0]})` : '';
    const first = given[0] ?? latest[0]!;
    if (given.length > 0 && given.every(DATE_ONLY)) {
      return t('Changed the due date of {runs}', { runs }) + about;
    }
    if (given.length === 0) return t('No run was changed');
    return first.testerId === null
      ? t('Took back {runs}', { runs }) + about
      : t('Assigned {runs} to {name}', { runs, name: name(first.testerId) }) + about;
  };

  const problem = failed
    ? t('No answer for {runs}. Try again to send them.', {
        runs: pluralize(failed.items.length, 'run'),
      })
    : '';
  const visible = progress !== null || failed !== null || undone !== null || latest.length > 0;
  return {
    headline: headline(),
    lines,
    problem,
    visible: visible && (batch > 0 || marks.size > 0 || failed !== null || progress !== null),
  };
}

export type NoticeText = ReturnType<typeof useNoticeText>;
