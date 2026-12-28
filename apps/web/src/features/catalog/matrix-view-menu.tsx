'use client';

import type {
  CatalogFunctionGroup,
  CatalogFunctionRefDTO,
  CatalogServerFeatureRefDTO,
} from '@tmt/shared';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { MatrixColumnPicker } from './matrix-column-picker';
import { functionColumnId, serverColumnId, type MatrixLayout } from './matrix-columns';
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
  features,
  layout,
  showFound,
  group,
  onGroup,
  onGoToServer,
}: {
  view: MatrixView;
  /** All functions. */
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  features: readonly CatalogServerFeatureRefDTO[];
  layout: MatrixLayout;
  /** The column "Where it was found" is there. */
  showFound: boolean;
  /** The one group that is shown, or null. */
  group: string | null;
  onGroup: (name: string | null) => void;
  onGoToServer: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  /** The focus goes to the table and not back to the button. */
  const leaving = useRef(false);
  const heightId = useId();
  const titleId = useId();
  const all = groups.flatMap((g) => g.functions.map((f) => functionColumnId(f.id)));
  const count = (ids: readonly string[]) => ids.filter((id) => view.hidden.has(id)).length;
  const hiddenFunctions = count(all);
  const hidden = hiddenFunctions + count(features.map((f) => serverColumnId(f.id)));
  return (
    <Popover open={open} onOpenChange={setOpen}>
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
        onCloseAutoFocus={(event) => {
          if (!leaving.current) return;
          leaving.current = false;
          event.preventDefault();
          onGoToServer();
        }}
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
        {layout.columns.some((c) => c.kind === 'server') && (
          <div className="border-b px-2 py-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="px-1.5 text-primary"
              onClick={() => {
                leaving.current = true;
                setOpen(false);
              }}
            >
              <ArrowRight />
              {t('Go to server columns')}
            </Button>
          </div>
        )}
        <MatrixColumnPicker
          view={view}
          groups={groups}
          features={features}
          layout={layout}
          showFound={showFound}
          group={group}
          onGroup={onGroup}
          shown={all.length - hiddenFunctions}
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
