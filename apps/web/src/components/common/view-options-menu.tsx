'use client';

import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';

export interface ViewColumn {
  id: string;
  /** Shown in the menu (English; translated here). */
  label: string;
  /** A column that always stays (it cannot be unticked). */
  locked?: boolean;
  /** The label was typed by a person (a custom field): shown as it is, not translated. */
  literal?: boolean;
}

/** A "Group by" choice shown above the columns. */
export interface ViewGrouping {
  value: string;
  /** Labels are English; translated here. */
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

/** A "Row height" choice (Comfortable / Compact) shown above the columns. */
export interface ViewDensity {
  compact: boolean;
  onChange: (compact: boolean) => void;
}

/** "Pinned columns": which columns stay in place while the table scrolls sideways. */
export interface ViewPins {
  columns: readonly ViewColumn[];
  pinned: readonly string[];
  /** The choice differs from the default (`usePinnedColumns().changed`). */
  changed: boolean;
  onToggle: (id: string) => void;
}

/**
 * "View options" of a list: tick the columns to show. Screen only; printed and exported reports
 * are not affected. The caller keeps the hidden set (`useHiddenColumns`) and the pins
 * (`usePinnedColumns`); `onReset` puts both back, and what else `changed` stands for (widths).
 */
export function ViewOptionsMenu({
  columns,
  hidden,
  onToggle,
  onReset,
  grouping,
  density,
  pins,
  changed = false,
}: {
  columns: readonly ViewColumn[];
  hidden: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onReset: () => void;
  grouping?: ViewGrouping;
  density?: ViewDensity;
  pins?: ViewPins;
  /** Something else that `onReset` puts back differs from the default (column widths). */
  changed?: boolean;
}) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal />
          {t('View')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {grouping && (
          <>
            <DropdownMenuLabel>{t('Group by')}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={grouping.value} onValueChange={grouping.onChange}>
              {grouping.options.map((o) => (
                <DropdownMenuRadioItem
                  key={o.value}
                  value={o.value}
                  onSelect={(e) => e.preventDefault()}
                >
                  {t(o.label)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </>
        )}
        {density && (
          <>
            <DropdownMenuLabel>{t('Row height')}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={density.compact ? 'compact' : 'comfortable'}
              onValueChange={(v) => density.onChange(v === 'compact')}
            >
              <DropdownMenuRadioItem value="comfortable" onSelect={(e) => e.preventDefault()}>
                {t('Comfortable')}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="compact" onSelect={(e) => e.preventDefault()}>
                {t('Compact')}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel>{t('Columns')}</DropdownMenuLabel>
        {columns.map((c) => (
          <DropdownMenuCheckboxItem
            key={c.id}
            checked={c.locked ? true : !hidden.has(c.id)}
            disabled={c.locked}
            onCheckedChange={() => onToggle(c.id)}
            onSelect={(e) => e.preventDefault()}
          >
            {c.literal ? c.label : t(c.label)}
            {c.locked && (
              <span className="ml-auto pl-2 text-xs text-muted-foreground">
                {t('Always shown')}
              </span>
            )}
          </DropdownMenuCheckboxItem>
        ))}
        {pins && (
          <DropdownMenuGroup aria-label={t('Pinned columns')}>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('Pinned columns')}</DropdownMenuLabel>
            {pins.columns
              .filter((c) => c.locked || !hidden.has(c.id))
              .map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={pins.pinned.includes(c.id)}
                  onCheckedChange={() => pins.onToggle(c.id)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {c.literal ? c.label : t(c.label)}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuGroup>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={hidden.size === 0 && !pins?.changed && !changed}
          onSelect={onReset}
        >
          {t('Reset to default')}
        </DropdownMenuItem>
        <p className="px-2 pt-1 pb-2 text-xs text-muted-foreground">
          {t('Kept in this browser. Printed and exported reports are not affected.')}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
