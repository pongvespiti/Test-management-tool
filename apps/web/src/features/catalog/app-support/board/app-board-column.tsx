'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RetiredPill } from '../../retired-pill';
import { AppBoardCard, type BoardActions } from './app-board-card';
import { columnSubtitle, columnTitle, type BoardColumn } from './app-board-texts';
import { VersionOutCard } from './version-out-card';

/** Width of a column; the scroll margin of the board (`app-board.tsx`) is made for it. */
const WIDTH = 'w-[216px]';

/** One column of the board: its head stays in view, its cards scroll with the board. */
export function AppBoardColumn({
  column,
  ticks,
  activeId,
  actions,
  showsAll,
  onShowAll,
}: {
  column: BoardColumn;
  ticks: ReadonlySet<number>;
  /** The model whose change panel is open. */
  activeId: number | null;
  actions: BoardActions | null;
  /** Supported only: every card is drawn; what turns it on and off, when there are more cards. */
  showsAll: boolean;
  onShowAll?: (all: boolean) => void;
}) {
  const t = useT();
  const titleId = useId();
  const { models, shown } = column;
  const title = columnTitle(column, t);
  const subtitle = columnSubtitle(column, t);
  const ticked = shown.filter((m) => ticks.has(m.id)).length;
  const out = column.kind === 'version' && column.version.releasedOn !== null;
  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex flex-none flex-col rounded-xl bg-background px-2 pb-2', WIDTH)}
    >
      <div className="sticky top-0 z-10 -mx-2 min-h-[62px] rounded-t-xl bg-background px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          {actions && shown.length > 0 && (
            <Checkbox
              aria-label={t('Select the models shown in {column}', { column: title })}
              checked={ticked === shown.length ? true : ticked > 0 ? 'indeterminate' : false}
              onCheckedChange={(on) =>
                actions.tick(
                  shown.map((m) => m.id),
                  on === true,
                )
              }
              className="relative after:absolute after:-inset-1"
            />
          )}
          <h2 id={titleId} className="text-[15px] leading-5 font-semibold">
            {title}
          </h2>
          <span className="rounded-full bg-card px-2 text-xs leading-5 font-semibold tabular-nums">
            {formatNumber(models.length)}
          </span>
          {column.kind === 'version' && column.version.retired && <RetiredPill />}
        </div>
        {subtitle && <p className="text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex flex-col gap-2">
        {column.kind === 'version' && column.confirmed && (
          <VersionOutCard
            version={column.version}
            shown={shown}
            confirmed={column.confirmed}
            onConfirm={actions?.confirm}
          />
        )}
        {shown.length > 0 && (
          <ul className="flex flex-col gap-2">
            {shown.map((model) => (
              <AppBoardCard
                key={model.id}
                model={model}
                out={out}
                ticked={ticks.has(model.id)}
                active={model.id === activeId}
                actions={actions}
              />
            ))}
          </ul>
        )}
        {onShowAll && (
          <Button
            size="sm"
            variant="ghost"
            className="text-primary hover:text-primary"
            onClick={() => onShowAll(!showsAll)}
          >
            {showsAll ? t('Show fewer|models') : t('Show all {n}', { n: models.length })}
          </Button>
        )}
      </div>
    </section>
  );
}
