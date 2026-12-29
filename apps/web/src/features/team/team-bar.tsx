'use client';

import { TEAM_VIEWS, type TeamLoadRowDTO, type TeamTopicsDTO, type TeamView } from '@tmt/shared';
import { useEffect, useState } from 'react';
import { DateInput } from '@/components/common/date-input';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { ValueMenu } from '@/components/common/value-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { TOPIC_STATE_LABELS } from '@/features/topics/topic-state';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import {
  isNarrowed,
  isPeopleTable,
  NO_FILTERS,
  PEOPLE_FILTERS,
  type PeopleFilter,
  type TeamChoices,
} from './team-url';
import { ViewSwitch } from './view-switch';

const VIEWS: Record<TeamView, { label: string }> = {
  all: { label: 'All' },
  noTester: { label: 'No tester|team' },
  overdue: { label: 'Overdue' },
  unfinished: { label: 'Not finished' },
};

/** Search box: what is typed shows at once, the address follows when typing pauses. */
function Search({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (q: string) => void;
}) {
  const [text, setText] = useState(value);
  const later = useDebouncedCallback(onChange, 250);
  // A change from outside (Clear all, Back) replaces what is in the box.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  // What was still waiting to be sent is from before that change.
  useEffect(() => later.cancel(), [value, later]);
  return (
    <SearchInput
      value={text}
      onValueChange={(next) => {
        setText(next);
        later.run(next);
      }}
      aria-label={label}
      placeholder={label}
      className="w-[260px] max-sm:w-full"
    />
  );
}

/** A single-value filter from a list. */
const pick = (
  id: string,
  label: string,
  options: { value: string; label: string }[],
  selected: string | undefined,
  set: (value: string | undefined) => void,
): FilterField => ({
  id,
  label,
  chip:
    selected === undefined ? null : (options.find((o) => o.value === selected)?.label ?? selected),
  onRemove: () => set(undefined),
  menu: (
    <ValueMenu
      name={label}
      single
      options={options}
      selected={selected === undefined ? [] : [selected]}
      onChange={([v]) => set(v)}
    />
  ),
});

const WHO: Record<PeopleFilter | 'all', { label: string }> = {
  all: { label: 'Everybody' },
  overdue: { label: 'Has overdue work' },
  free: { label: 'Nothing left' },
};

export function TeamBar({
  choices,
  base,
  people,
  viewCounts,
  whoCounts,
  onChange,
  onSwitch,
}: {
  choices: TeamChoices;
  /** The answer without filters: what the menus offer. */
  base: TeamTopicsDTO | undefined;
  people: readonly TeamLoadRowDTO[];
  viewCounts: Record<TeamView, number> | undefined;
  /** How many people each view of the table of By person has. */
  whoCounts: Record<PeopleFilter | 'all', number> | undefined;
  onChange: (change: Partial<TeamChoices>) => void;
  onSwitch: (byPeople: boolean) => void;
}) {
  const t = useT();
  const users = people.flatMap((r) => (r.user ? [r.user] : []));
  const topics = base?.topics ?? [];
  const suites = topics
    .filter((g) => !choices.topic || g.topic === choices.topic)
    .flatMap((g) => g.suites.map((s) => s.suite));

  const filters: FilterField[] = [
    pick(
      'person',
      'Person',
      users.map((u) => ({ value: String(u.id), label: u.displayName })),
      choices.person?.toString(),
      (v) => onChange({ person: v ? Number(v) : undefined }),
    ),
    pick(
      'topic',
      'Topic',
      topics.map((g) => ({ value: g.topic, label: g.topic })),
      choices.topic,
      (v) => onChange({ topic: v, suiteId: undefined }),
    ),
    pick(
      'suite',
      'Sub topic',
      suites.map((s) => ({ value: String(s.id), label: s.name })),
      choices.suiteId?.toString(),
      (v) => onChange({ suiteId: v ? Number(v) : undefined }),
    ),
    pick(
      'state',
      'State',
      Object.entries(TOPIC_STATE_LABELS).map(([value, label]) => ({ value, label: t(label) })),
      choices.state,
      (v) => onChange({ state: v as TeamChoices['state'] }),
    ),
    pick(
      'build',
      'Build',
      (base?.builds ?? []).map((b) => ({ value: String(b.id), label: b.name })),
      choices.buildId?.toString(),
      (v) => onChange({ buildId: v ? Number(v) : undefined }),
    ),
    {
      id: 'due',
      label: 'Due date',
      chip: choices.noDue
        ? t('No due date')
        : choices.dueBefore
          ? t('up to {date}', { date: formatShortDate(choices.dueBefore) })
          : null,
      onRemove: () => onChange({ dueBefore: undefined, noDue: undefined }),
      menu: (
        <div className="flex flex-col gap-3 p-3 text-[13px]">
          <label htmlFor="team-due" className="font-medium">
            {t('Due on or before')}
          </label>
          <DateInput
            id="team-due"
            value={choices.dueBefore ?? ''}
            onChange={(v) => onChange({ dueBefore: v ?? undefined, noDue: undefined })}
          />
          <label className="flex items-center gap-2">
            <Checkbox
              checked={choices.noDue ?? false}
              onCheckedChange={(on) =>
                onChange({ noDue: on === true || undefined, dueBefore: undefined })
              }
            />
            {t('No due date')}
          </label>
        </div>
      ),
    },
  ];

  const table = isPeopleTable(choices);
  const person = choices.by === 'people' && !table;
  const views = TEAM_VIEWS.filter((id) => !person || id !== 'noTester');

  return (
    <FilterBar
      search={
        <>
          <ViewSwitch byPeople={choices.by === 'people'} onChange={onSwitch} />
          <Search
            value={choices.q}
            label={table ? t('Find person') : t('Search run, topic or person')}
            onChange={(q) => onChange({ q })}
          />
        </>
      }
      quick={
        table ? (
          <QuickViews
            label="Quick views"
            views={(['all', ...PEOPLE_FILTERS] as const).map((id) => ({
              id,
              ...WHO[id],
              count: whoCounts?.[id],
            }))}
            active={choices.who ?? 'all'}
            onSelect={(id) => onChange({ who: id === 'all' ? undefined : (id as PeopleFilter) })}
          />
        ) : (
          <QuickViews
            label="Quick views"
            views={views.map((id) => ({ id, ...VIEWS[id], count: viewCounts?.[id] }))}
            active={choices.view}
            onSelect={(id) => onChange({ view: id as TeamView })}
          />
        )
      }
      // The opened person and the table have their own narrowing: the filters are of By topic.
      filters={choices.by === 'people' ? [] : filters}
      addable={choices.by !== 'people'}
      onClearAll={() =>
        onChange(person ? { view: 'all', q: '' } : table ? { q: '', who: undefined } : NO_FILTERS)
      }
      clearable={
        person
          ? choices.view !== 'all' || choices.q !== ''
          : table
            ? choices.q !== '' || choices.who !== undefined
            : isNarrowed(choices)
      }
    />
  );
}
