'use client';

import { useRef, type CSSProperties, type ReactNode } from 'react';
import { PaneResizer } from '@/components/common/pane-resizer';
import { Card } from '@/components/ui/card';
import { useElementWidth } from '@/hooks/use-element-width';
import { clampPane, usePaneWidth, type PaneLimits } from '@/hooks/use-pane-width';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Width of the suite and section box (px): drag the handle to change; kept per browser. */
const PANEL_KEY = 'tmt:casesSectionsWidth';
const PANEL_LIMITS: PaneLimits = { min: 220, max: 480, initial: 280, step: 16 };
/** What the box leaves to the case list, so that the list stays usable. */
const LIST_MIN_PX = 560;
/** Widest inline detail panel; the same number as in the grid columns below. */
const DETAIL_MAX_PX = 460;
/** `gap-4` between the columns. */
const GAP_PX = 16;

/**
 * The limits of the box in a page area `areaPx` wide (0 = not measured yet). The default width is
 * always allowed: a narrow window shows the box as it does for someone who never moved the handle.
 */
export function panelLimits(areaPx: number, withDetail: boolean): PaneLimits {
  if (areaPx <= 0) return PANEL_LIMITS;
  const detail = withDetail ? DETAIL_MAX_PX + GAP_PX : 0;
  const room = areaPx - detail - GAP_PX - LIST_MIN_PX;
  const max = Math.min(PANEL_LIMITS.max, Math.max(PANEL_LIMITS.initial, room));
  return { ...PANEL_LIMITS, max };
}

/**
 * The columns of the case library: the suite and section box (absent while folded) with the handle
 * that resizes it, the case list, and the inline detail panel on a wide screen. Below 62em the box
 * stands above the list and has no handle.
 */
export function CaseLibraryLayout({
  panel,
  detail,
  children,
}: {
  /** The suite and section box; falsy while it is folded. */
  panel: ReactNode;
  /** The open case; falsy when it is not shown inline. */
  detail: ReactNode;
  /** The case list. */
  children: ReactNode;
}) {
  const t = useT();
  const area = useRef<HTMLDivElement>(null);
  const areaPx = useElementWidth(area);
  const [chosen, setChosen] = usePaneWidth(PANEL_KEY, PANEL_LIMITS);
  const limits = panelLimits(areaPx, Boolean(detail));
  // A lack of room only narrows the box for now: the chosen width comes back with the room.
  const width = clampPane(chosen, limits);
  const resize = (next: number) => {
    const value = clampPane(next, limits);
    if (value !== width) setChosen(value);
  };

  return (
    <div
      ref={area}
      style={{ '--sections-width': `${width}px` } as CSSProperties}
      className={cn(
        'grid items-start gap-4',
        panel
          ? detail
            ? 'min-[62em]:grid-cols-[var(--sections-width)_minmax(0,1fr)_minmax(380px,460px)]'
            : 'min-[62em]:grid-cols-[var(--sections-width)_minmax(0,1fr)]'
          : detail && 'grid-cols-[minmax(0,1fr)_minmax(380px,460px)]',
      )}
    >
      {panel && (
        <div className="relative min-w-0 self-stretch">
          {panel}
          {/* In the gap, as tall as the list; the grip stays in the middle of the window. */}
          <PaneResizer
            side="left"
            className="absolute inset-y-0 left-full hidden items-start select-none min-[62em]:flex"
            gripClassName="sticky top-1/2"
            label={t('Resize the suite and section box')}
            title={t('Drag to resize, double-click for the default width')}
            width={width}
            limits={limits}
            onChange={resize}
            onReset={() => setChosen(PANEL_LIMITS.initial)}
          />
        </div>
      )}
      {children}
      {detail && (
        <Card className="sticky top-[77px] max-h-[calc(100vh-93px)] overflow-y-auto px-5">
          {detail}
        </Card>
      )}
    </div>
  );
}
