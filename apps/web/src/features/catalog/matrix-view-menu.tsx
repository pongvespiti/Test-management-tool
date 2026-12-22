'use client';

import type { CatalogFunctionGroup, CatalogFunctionRefDTO } from '@tmt/shared';
import { SlidersHorizontal } from 'lucide-react';
import { useId } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { MatrixColumnPicker } from './matrix-column-picker';
import { functionColumnId, type MatrixLayout } from './matrix-columns';
import type { MatrixView } from './use-matrix-view';

const DENSITY_OPTIONS = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
] as const;

/**
 * "View" of Function support: row height, and which columns are shown and pinned. Not the common
 * `ViewOptionsMenu`: that is one flat list, too long for the functions of an AC.
 */
export function MatrixViewMenu({
  view,
  groups,
  layout,
  showFound,
  group,
  onGroup,
}: {
  view: MatrixView;
  /** All functions. */
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  layout: MatrixLayout;
  /** The column "Where it was found" is there. */
  showFound: boolean;
  /** The one group that is shown, or null. */
  group: string | null;
  onGroup: (name: string | null) => void;
}) {
  const t = useT();
  const heightId = useId();
  const titleId = useId();
  const all = groups.flatMap((g) => g.functions.map((f) => functionColumnId(f.id)));
  const hidden = all.filter((id) => view.hidden.has(id)).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal />
          {t('View')}
          {hidden > 0 && (
            <span className="text-xs font-normal text-muted-foreground">
              {t('{n} hidden', { n: hidden })}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        className="flex max-h-(--radix-popover-content-available-height) w-[340px] flex-col p-0 text-[13px]"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="sr-only">
          {t('View')}
        </h2>
        <div className="flex items-center justify-between gap-3 border-b px-3.5 py-2.5">
          <span id={heightId} className="font-semibold">
            {t('Row height')}
          </span>
          <SegmentedControl
            aria-labelledby={heightId}
            value={view.density}
            onChange={view.setDensity}
            options={DENSITY_OPTIONS}
          />
        </div>
        <MatrixColumnPicker
          view={view}
          groups={groups}
          layout={layout}
          showFound={showFound}
          group={group}
          onGroup={onGroup}
          shown={all.length - hidden}
          total={all.length}
        />
        <div className="flex items-center gap-3 border-t px-3.5 py-2.5">
          <p className="flex-1 text-xs text-muted-foreground">
            {t('Kept in this browser. Printed and exported reports are not affected.')}
          </p>
          <Button size="sm" variant="outline" disabled={!view.changed} onClick={view.reset}>
            {t('Reset to default')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
