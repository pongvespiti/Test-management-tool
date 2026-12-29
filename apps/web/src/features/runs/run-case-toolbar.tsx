'use client';

import {
  CASE_PRIORITIES,
  RESULT_STATUSES,
  type CasePriority,
  type ResultStatus,
  type StatusCounts,
} from '@tmt/shared';
import { CASE_PRIORITY_LABELS, RESULT_LABELS } from '@/lib/labels';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Plus } from 'lucide-react';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { CASE_PRIORITY_DOTS, RESULT_TONES } from '@/lib/status';
import { ComboboxSelect, type ComboOption } from '@/components/common/combobox-select';
import { SearchInput } from '@/components/common/list-controls';
import { CheckMenu, Dot } from './check-menu';
import {
  hasFilters,
  NO_FILTERS,
  statusLabelOf,
  type RunFilters,
  type SectionOption,
} from './run-cases';

interface Props {
  filters: RunFilters;
  onChange: (patch: Partial<RunFilters>) => void;
  counts: StatusCounts;
  assigneeOptions: { value: string; label: string }[];
  tags: string[];
  sections: SectionOption[];
  shown: number;
  total: number;
  keepTextOnEscape?: boolean;
}

const PRIORITY_OPTIONS = CASE_PRIORITIES.map((p) => ({
  value: p,
  label: CASE_PRIORITY_LABELS[p],
  icon: <Dot color={CASE_PRIORITY_DOTS[p]} />,
}));

/** Search and filters of the run's case list (result, assignee, priority, tag, section). */
export function RunCaseToolbar({
  filters,
  onChange,
  counts,
  assigneeOptions,
  tags,
  sections,
  shown,
  total,
  keepTextOnEscape = false,
}: Props) {
  const t = useT();
  const [text, setText] = useState(filters.q);
  const [syncedQ, setSyncedQ] = useState(filters.q);
  const commit = useDebouncedCallback((value: string) => onChange({ q: value.trim() }), 250);

  // Follow external changes (clear filters, back button) without eating a trailing space.
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    if (text.trim() !== filters.q) setText(filters.q);
  }

  const statusOptions = useMemo(
    () =>
      RESULT_STATUSES.map((s: ResultStatus) => ({
        value: s,
        label: statusLabelOf(s, RESULT_LABELS),
        count: counts[s],
        icon: <Dot color={RESULT_TONES[s].bar} outline={s === 'untested'} />,
      })),
    [counts],
  );
  const tagData = useMemo<ComboOption[]>(
    () => tags.map((tag) => ({ value: tag, label: tag })),
    [tags],
  );
  const sectionData = useMemo<ComboOption[]>(
    () =>
      sections.map((s) => ({
        value: s.value,
        label: `${'   '.repeat(s.depth)}${s.label}`,
        hint: s.count,
      })),
    [sections],
  );
  const active = hasFilters(filters);

  const only = (status: ResultStatus | null) =>
    status === null
      ? filters.status.length === 0
      : filters.status.length === 1 && filters.status[0] === status;
  const quick: { status: ResultStatus | null; label: string; count: number }[] = [
    { status: null, label: t('All'), count: total },
    { status: 'untested', label: t('Untested'), count: counts.untested },
    { status: 'ng', label: statusLabelOf('ng', RESULT_LABELS), count: counts.ng },
    { status: 'blocked', label: statusLabelOf('blocked', RESULT_LABELS), count: counts.blocked },
  ];
  const chosen = [
    filters.status.length > 0,
    filters.assignee !== null,
    filters.priority.length > 0,
    filters.tag !== null,
    filters.section !== null,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <SearchInput
          placeholder={t('Filter by id, code or title')}
          aria-label={t('Filter cases by id, code or title')}
          className="min-w-0 flex-1"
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
            if (e.key === 'Enter') {
              commit.cancel();
              onChange({ q: text.trim() });
            }
            // In the focus view Esc only leaves the field: the text stays.
            if (e.key === 'Escape' && text && !keepTextOnEscape) {
              e.stopPropagation();
              commit.cancel();
              setText('');
              onChange({ q: '' });
            }
          }}
        />
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline">
              <Plus />
              {t('Filter')}
              {chosen > 0 && <Badge variant="secondary">{chosen}</Badge>}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(280px,90vw)]">
            <div className="flex flex-col items-stretch gap-2">
              <CheckMenu<ResultStatus>
                label={t('Result')}
                options={statusOptions}
                value={filters.status}
                onChange={(status) => onChange({ status })}
              />
              <ComboboxSelect
                aria-label={t('Filter by assignee')}
                placeholder={t('Anyone')}
                clearLabel={t('Anyone')}
                options={assigneeOptions}
                value={filters.assignee === null ? null : String(filters.assignee)}
                onChange={(v) =>
                  onChange({
                    assignee: v === null ? null : v === 'me' || v === 'none' ? v : Number(v),
                  })
                }
                className="w-full"
              />
              <CheckMenu<CasePriority>
                label={t('Priority')}
                options={PRIORITY_OPTIONS}
                value={filters.priority}
                onChange={(priority) => onChange({ priority })}
                className="w-[230px]"
              />
              {tags.length > 0 && (
                <ComboboxSelect
                  aria-label={t('Filter by tag')}
                  placeholder={t('Any tag')}
                  clearLabel={t('Any tag')}
                  options={tagData}
                  value={filters.tag}
                  onChange={(tag) => onChange({ tag })}
                  className="w-full"
                />
              )}
              {sections.length > 0 && (
                <ComboboxSelect
                  aria-label={t('Filter by section')}
                  placeholder={t('All sections')}
                  clearLabel={t('All sections')}
                  options={sectionData}
                  value={filters.section}
                  onChange={(section) => onChange({ section })}
                  className="w-full"
                />
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div
        role="group"
        aria-label={t('Quick filters')}
        className="flex flex-wrap items-center gap-1"
      >
        {quick.map((q) => (
          <Button
            key={q.status ?? 'all'}
            type="button"
            size="sm"
            variant={only(q.status) ? 'secondary' : 'ghost'}
            aria-pressed={only(q.status)}
            className="h-7 rounded-full px-2.5 text-xs"
            onClick={() => onChange({ status: q.status === null ? [] : [q.status] })}
          >
            {q.label} <span className="text-muted-foreground">{q.count}</span>
          </Button>
        ))}
        {active && (
          <div className="ml-auto flex items-center gap-1">
            <span aria-live="polite" className="text-xs whitespace-nowrap text-muted-foreground">
              {formatNumber(shown)} {t('of')} {formatNumber(total)}
            </span>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => {
                commit.cancel();
                setText('');
                onChange(NO_FILTERS);
              }}
            >
              {t('Clear')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
