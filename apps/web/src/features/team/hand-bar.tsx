'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { TeamPick } from './picks';
import { summarize } from './preview';
import { TOUCH } from './team-grid';

/**
 * Below the width of the side panel: a bar at the bottom with what is ticked and what was done, and
 * the panel as a sheet.
 */
export function HandBar({
  picks,
  pending,
  offered,
  onInclude,
  counting,
  failed,
  onCountAgain,
  notice,
  open,
  onOpenChange,
  findRef,
  onClosed,
  children,
}: {
  picks: readonly TeamPick[];
  /** There is something to choose or to say, also before a run is ticked. */
  pending: boolean;
  /** Runs somebody has, of the groups ticked. */
  offered: number;
  onInclude: () => void;
  counting: boolean;
  failed: boolean;
  onCountAgain: () => void;
  notice: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  findRef: { current: HTMLInputElement | null };
  /** The sheet is gone: the focus goes where the page says. */
  onClosed: () => void;
  /** The assign panel. */
  children: ReactNode;
}) {
  const t = useT();
  const { runs, cases } = summarize(picks);
  return (
    <>
      <div className="sticky bottom-0 z-10 rounded-b-xl border-t bg-card shadow-card empty:hidden">
        {notice}
        {pending && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            {runs > 0 && (
              <span className="text-[13px] font-medium">
                {`${pluralize(runs, 'run')} · ${pluralize(cases, 'case')}`}
              </span>
            )}
            {counting && (
              <span className="animate-pulse text-[13px] text-muted-foreground">
                {t('Counting')}
              </span>
            )}
            {failed && (
              <span className="flex flex-wrap items-center gap-2 text-[13px] text-destructive">
                {t('Could not count the runs')}
                <Button variant="outline" size="sm" className={TOUCH} onClick={onCountAgain}>
                  {t('Try again')}
                </Button>
              </span>
            )}
            {runs > 0 ? (
              <Button className={TOUCH} onClick={() => onOpenChange(true)}>
                {t('Choose person')}
              </Button>
            ) : (
              offered > 0 && (
                <Button variant="outline" className={TOUCH} onClick={onInclude}>
                  {t('Include {runs} somebody has', { runs: pluralize(offered, 'run') })}
                </Button>
              )
            )}
          </div>
        )}
      </div>
      <Sheet open={open && runs > 0} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-2xl pt-1 **:data-sheet-head:pr-10"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            findRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            onClosed();
          }}
        >
          <SheetTitle className="sr-only">{t('Assign runs')}</SheetTitle>
          {children}
        </SheetContent>
      </Sheet>
    </>
  );
}
