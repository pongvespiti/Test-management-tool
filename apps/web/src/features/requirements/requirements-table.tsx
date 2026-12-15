'use client';

import type { RequirementListItemDTO } from '@tmt/shared';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { MonoId } from '@/components/common/mono-id';
import { RowMenu } from '@/components/common/row-menu';
import { SortableHead } from '@/components/common/sortable-head';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useFoldedGroups } from '@/hooks/use-folded-groups';
import { formatShortDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RequirementSourceBadge } from './requirement-badges';
import type { RequirementGroup, RequirementSort } from './requirements-model';

const COLUMNS = 7;

export interface RequirementRowActions {
  canWrite: boolean;
  onOpen: (r: RequirementListItemDTO) => void;
  onLink: (r: RequirementListItemDTO) => void;
}

/**
 * Requirements list (board 4B): one table, a folding header row per group, a tick box per row for
 * the bulk bar, sortable Requirement / Cases / Updated, and a "⋯" menu on every row.
 */
export function RequirementsTable({
  groups,
  grouped,
  sort,
  onSort,
  selected,
  onSelect,
  onSelectAll,
  allIds,
  actions,
}: {
  groups: RequirementGroup[];
  grouped: boolean;
  sort: RequirementSort | null;
  onSort: (next: RequirementSort) => void;
  selected: ReadonlySet<number>;
  onSelect: (id: number, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  /** Every requirement shown (the header tick box selects them). */
  allIds: readonly number[];
  actions: RequirementRowActions;
}) {
  const t = useT();
  const folding = useFoldedGroups();
  const ticked = allIds.filter((id) => selected.has(id)).length;
  const all = allIds.length > 0 && ticked === allIds.length;

  return (
    <Table className="min-w-[880px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'w-10 pl-4')}>
            <Checkbox
              aria-label={t('Select all')}
              checked={all ? true : ticked > 0 ? 'indeterminate' : false}
              onCheckedChange={(v) => onSelectAll(v === true)}
            />
          </TableHead>
          <SortableHead
            id="title"
            sort={sort}
            onSort={onSort}
            name="Requirement"
            className={cn(TH, 'min-w-[300px]')}
          >
            {t('Requirement')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[100px]')}>{t('Source')}</TableHead>
          <TableHead className={cn(TH, 'w-[120px]')}>{t('Jira status')}</TableHead>
          <SortableHead
            id="cases"
            sort={sort}
            onSort={onSort}
            name="Cases"
            className={cn(TH, 'w-[110px]')}
          >
            {t('Cases')}
          </SortableHead>
          <SortableHead
            id="updated"
            sort={sort}
            onSort={onSort}
            name="Updated"
            className={cn(TH, 'w-[110px]')}
          >
            {t('Updated')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-12 pr-3')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => {
          const open = !grouped || folding.isOpen(g.key);
          return [
            grouped && (
              <GroupHeaderRow
                key={g.key}
                name={g.name}
                count={g.items.length}
                open={open}
                onToggle={() => folding.toggle(g.key)}
                columns={COLUMNS}
              />
            ),
            ...(open
              ? g.items.map((r) => (
                  <RequirementRow
                    key={r.id}
                    requirement={r}
                    checked={selected.has(r.id)}
                    onCheck={(on) => onSelect(r.id, on)}
                    actions={actions}
                  />
                ))
              : []),
          ];
        })}
      </TableBody>
    </Table>
  );
}

function RequirementRow({
  requirement: r,
  checked,
  onCheck,
  actions,
}: {
  requirement: RequirementListItemDTO;
  checked: boolean;
  onCheck: (on: boolean) => void;
  actions: RequirementRowActions;
}) {
  const t = useT();
  return (
    <TableRow
      className="cursor-pointer"
      data-state={checked ? 'selected' : undefined}
      onClick={(e) => {
        if (
          (e.target as HTMLElement).closest(
            'a, button, input, [role="checkbox"], [role="menuitem"]',
          )
        )
          return;
        actions.onOpen(r);
      }}
    >
      <TableCell className="py-2.5 pl-4 align-top">
        <Checkbox
          aria-label={t('Select {key}', { key: r.key })}
          checked={checked}
          onCheckedChange={(v) => onCheck(v === true)}
        />
      </TableCell>
      <TableCell className="py-2.5 align-top whitespace-normal">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="text-left text-sm font-medium text-foreground [overflow-wrap:anywhere] hover:underline"
            onClick={() => actions.onOpen(r)}
          >
            {r.title}
          </button>
          {r.needsReview && (
            <span
              className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900"
              title={t('The text changed — check the cases')}
            >
              {t('Text changed')}
            </span>
          )}
        </div>
        <MonoId>{r.key}</MonoId>
      </TableCell>
      <TableCell className="py-2.5 align-top">
        <RequirementSourceBadge source={r.source} />
      </TableCell>
      <TableCell className="py-2.5 align-top text-sm">
        {r.externalStatus ?? <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="py-2.5 align-top text-sm font-semibold whitespace-nowrap">
        {r.caseCount === 0 ? (
          <span className="text-destructive" title={t('No case tests this requirement')}>
            {t('No case')}
          </span>
        ) : (
          pluralize(r.caseCount, 'case')
        )}
      </TableCell>
      <TableCell className="py-2.5 align-top text-sm whitespace-nowrap text-muted-foreground">
        {formatShortDate(r.updatedAt)}
      </TableCell>
      <TableCell className="py-1.5 pr-3 align-top">
        <RowMenu
          name={r.key}
          items={[
            { label: 'Open|menu', onSelect: () => actions.onOpen(r) },
            { label: 'Link cases', onSelect: () => actions.onLink(r), visible: actions.canWrite },
            {
              label: 'Open in Jira',
              onSelect: () => window.open(r.externalUrl ?? '', '_blank', 'noopener,noreferrer'),
              visible: r.externalUrl !== null,
            },
          ]}
        />
      </TableCell>
    </TableRow>
  );
}
