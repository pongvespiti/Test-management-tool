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
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <span className="text-[13px] font-medium">
              {`${pluralize(runs, 'run')} · ${pluralize(cases, 'case')}`}
            </span>
            <Button className={TOUCH} onClick={() => onOpenChange(true)}>
              {t('Choose person')}
            </Button>
          </div>
        )}
      </div>
      <Sheet open={open && pending} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-2xl pt-10"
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
