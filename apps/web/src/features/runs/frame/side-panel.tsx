'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/components/common/icon-button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type SideTab = 'cases' | 'unit' | 'time' | 'defects';

const TRIGGER =
  '-mb-px h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2 text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-none';

/**
 * The left side of the run page: the case list, with the unit, time and defects tabs in its
 * place. The list stays mounted underneath, so its scroll position, filter and ticks are kept.
 * Result keys are off while the focus is in the tab bar or in another tab than the list
 * (`data-run-side`).
 */
export function SidePanel({
  tab,
  onTab,
  caseCount,
  defectCount,
  cases,
  unit,
  time,
  defects,
  className,
  hidden = false,
  onClose,
  onShowCases,
}: {
  tab: SideTab;
  onTab: (tab: SideTab) => void;
  caseCount: number;
  defectCount: number | undefined;
  cases: ReactNode;
  unit: ReactNode;
  time: ReactNode;
  defects: ReactNode;
  className?: string;
  /** Folded away (focus view, phone): stays mounted, takes no key and no pointer. */
  hidden?: boolean;
  /** Set when the panel lies over the case (phone). */
  onClose?: () => void;
  /** The person chose the Cases tab: a folded list is shown again. */
  onShowCases?: () => void;
}) {
  const t = useT();
  const panels = { unit, time, defects };
  const otherRef = useRef<HTMLDivElement>(null);
  // Opened from the strip: the focus follows, so the next key does not act on the case.
  useEffect(() => {
    const el = otherRef.current;
    const focused = document.activeElement;
    // Arrow keys along the tabs keep the focus on the tabs.
    if (tab === 'cases' || !el || el.contains(focused) || focused?.closest('[role="tablist"]'))
      return;
    el.focus();
  }, [tab]);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        if (v === 'cases') onShowCases?.();
        onTab(v as SideTab);
      }}
      inert={hidden}
      className={cn(
        'min-h-0 min-w-0 gap-0 overflow-clip rounded-xl border bg-card',
        hidden && 'invisible',
        className,
      )}
    >
      <TabsList
        data-run-side={tab !== 'cases' || undefined}
        aria-label={t('Run panel')}
        className="h-auto w-full flex-wrap justify-start gap-x-1 rounded-none border-b bg-transparent p-0"
      >
        <TabsTrigger value="cases" className={TRIGGER}>
          {t('Cases')} {caseCount}
        </TabsTrigger>
        <TabsTrigger value="unit" className={TRIGGER}>
          {t('Unit|run')}
        </TabsTrigger>
        <TabsTrigger value="time" className={TRIGGER}>
          {t('Time')}
        </TabsTrigger>
        <TabsTrigger value="defects" className={TRIGGER}>
          {t('Defects')} {defectCount ?? ''}
        </TabsTrigger>
        {onClose && (
          <IconButton label={t('Close panel')} className="ml-auto" onClick={onClose}>
            <X />
          </IconButton>
        )}
      </TabsList>
      <div className="relative min-h-0 flex-1">
        <TabsContent
          value="cases"
          forceMount
          inert={tab !== 'cases'}
          className={cn('absolute inset-0 flex flex-col', tab !== 'cases' && 'invisible')}
        >
          {cases}
        </TabsContent>
        {tab !== 'cases' && (
          <TabsContent
            ref={otherRef}
            value={tab}
            data-run-side
            tabIndex={-1}
            className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain p-3 outline-none"
          >
            {panels[tab]}
          </TabsContent>
        )}
      </div>
    </Tabs>
  );
}
