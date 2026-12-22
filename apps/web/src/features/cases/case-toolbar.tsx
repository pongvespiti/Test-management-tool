'use client';

import type { CasePriority, CaseStatus, CaseType } from '@tmt/shared';
import { useState } from 'react';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useT } from '@/lib/i18n';
import { CASE_PRIORITY_LABELS, CASE_STATUS_LABELS } from '@/lib/labels';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useOptions } from '@/services/options';
import { useMembers } from '@/services/projects';
import { useTags } from '@/services/shared-steps';
import type { CaseFacetsDTO } from '@tmt/shared';
import type { CasesUrlPatch, CasesUrlState } from './use-cases-url-state';

interface CaseToolbarProps {
  url: Pick<CasesUrlState, 'q' | 'types' | 'statuses' | 'priority' | 'owners' | 'tag'>;
  /** Value counts of each menu; the menus show no numbers while they load. */
  counts: CaseFacetsDTO | undefined;
  onChange: (patch: CasesUrlPatch) => void;
  onClearAll: () => void;
  /** The line under the bar (case count). */
  below: React.ReactNode;
  /** Controls in front of the search box (Sections button, suite picker). */
  leading?: React.ReactNode;
  /** The View menu at the right end of the bar. */
  view?: React.ReactNode;
}

/**
 * Filter bar of the case list (design board 1A): search, "Mine", chips for Status, Priority, Owner,
 * Type and Tag, each menu with the number of cases a value matches.
 */
export function CaseToolbar({
  url,
  counts,
  onChange,
  onClearAll,
  below,
  leading,
  view,
}: CaseToolbarProps) {
  const t = useT();
  const { user } = useAuth();
  const { projectId } = useProject();
  const values = useOptions().data?.values;
  const members = useMembers(projectId);
  const tags = useTags(projectId);
  const [text, setText] = useState(url.q);
  const [syncedQ, setSyncedQ] = useState(url.q);
  const commit = useDebouncedCallback((value: string) => onChange({ q: value.trim() }), 300);

  // Follow external changes (global search, back button) without eating a trailing space while typing.
  if (syncedQ !== url.q) {
    setSyncedQ(url.q);
    if (text.trim() !== url.q) setText(url.q);
  }

  const memberName = (id: number) =>
    (members.data ?? []).find((m) => m.user.id === id)?.user.displayName ?? String(id);
  const ownerOptions = [
    { value: 'me', label: t('Me'), count: user ? (counts?.owner[user.id] ?? 0) : undefined },
    ...(members.data ?? [])
      .filter((m) => m.role === 'tester' || m.role === 'lead')
      .map((m) => ({
        value: String(m.user.id),
        label: m.user.displayName,
        count: counts?.owner[m.user.id] ?? 0,
      }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
  ];
  const tagOptions = (tags.data ?? []).map((entry) => ({
    value: entry.tag,
    label: entry.tag,
    count: counts?.tag[entry.tag.toLowerCase()] ?? 0,
  }));
  // A tag from a link may not be in the list (or the list failed to load): keep it selectable.
  if (url.tag && !tagOptions.some((o) => o.value.toLowerCase() === url.tag.toLowerCase())) {
    tagOptions.unshift({ value: url.tag, label: url.tag, count: 0 });
  }
  const tagValue = tagOptions.find((o) => o.value.toLowerCase() === url.tag.toLowerCase())?.value;

  // "Mine" is the pressed pill while the owner filter is exactly "me".
  const mine = url.owners.length === 1 && url.owners[0] === 'me';

  const filters: FilterField[] = [
    {
      id: 'status',
      label: 'Status',
      chip: chipText(url.statuses.map((v) => CASE_STATUS_LABELS[v])),
      onRemove: () => onChange({ statuses: [] }),
      menu: (
        <ValueMenu
          name="Status"
          options={(values?.caseStatuses ?? []).map((v) => ({
            value: v,
            label: CASE_STATUS_LABELS[v],
            count: counts?.status[v] ?? 0,
          }))}
          selected={url.statuses}
          onChange={(v) => onChange({ statuses: v as CaseStatus[] })}
        />
      ),
    },
    {
      id: 'priority',
      label: 'Priority',
      chip: chipText(url.priority.map((v) => CASE_PRIORITY_LABELS[v])),
      onRemove: () => onChange({ priority: [] }),
      menu: (
        <ValueMenu
          name="Priority"
          options={(values?.casePriorities ?? []).map((v) => ({
            value: v,
            label: CASE_PRIORITY_LABELS[v],
            count: counts?.priority[v] ?? 0,
          }))}
          selected={url.priority}
          onChange={(v) => onChange({ priority: v as CasePriority[] })}
        />
      ),
    },
    {
      id: 'owner',
      label: 'Owner',
      chip: mine ? null : chipText(url.owners.map((p) => (p === 'me' ? t('Me') : memberName(p)))),
      onRemove: () => onChange({ owners: [] }),
      menu: (
        <ValueMenu
          name="Owner"
          options={ownerOptions}
          selected={url.owners.map(String)}
          onChange={(v) => onChange({ owners: v.map((x) => (x === 'me' ? 'me' : Number(x))) })}
        />
      ),
    },
    {
      id: 'type',
      label: 'Type',
      chip: chipText(url.types),
      onRemove: () => onChange({ types: [] }),
      menu: (
        <ValueMenu
          name="Type"
          options={(values?.caseTypes ?? []).map((v) => ({
            value: v,
            label: v,
            count: counts?.type[v] ?? 0,
          }))}
          selected={url.types}
          onChange={(v) => onChange({ types: v as CaseType[] })}
        />
      ),
    },
    {
      id: 'tag',
      label: 'Tag',
      chip: tagValue ?? null,
      onRemove: () => onChange({ tag: '' }),
      menu: (
        <ValueMenu
          name="Tag"
          single
          options={tagOptions}
          selected={tagValue ? [tagValue] : []}
          onChange={(v) => onChange({ tag: v[0] ?? '' })}
        />
      ),
    },
  ];

  return (
    <FilterBar
      search={
        <>
          {leading}
          <SearchInput
            placeholder={t('Search this suite: id, code, title, steps…')}
            aria-label={t('Search cases in this suite')}
            className="max-w-[460px] min-w-[200px] flex-[4_1_240px]"
            value={text}
            onValueChange={(value) => {
              setText(value);
              commit.run(value);
            }}
            onClear={() => {
              commit.cancel();
              setText('');
              onChange({ q: '' });
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              commit.cancel();
              onChange({ q: text.trim() });
            }}
          />
        </>
      }
      quick={
        user && (
          <QuickViews
            label="Quick views"
            views={[{ id: 'mine', label: 'Mine', count: counts?.owner[user.id] }]}
            active={mine ? 'mine' : null}
            onSelect={() => onChange({ owners: mine ? [] : ['me'] })}
          />
        )
      }
      filters={filters}
      onClearAll={() => {
        commit.cancel();
        setText('');
        onClearAll();
      }}
      view={view}
      below={below}
    />
  );
}
