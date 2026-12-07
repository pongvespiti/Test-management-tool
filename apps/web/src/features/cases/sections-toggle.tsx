'use client';

import type { SuiteDTO } from '@tmt/shared';
import { PanelLeft } from 'lucide-react';
import { ClearButton } from '@/components/common/clear-button';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { SuitePicker } from './suite-panel';

/**
 * Front of the case filter bar (owner's choice 3B): the "Sections" button folds the suite and
 * section panel away; while it is folded the suite picker and the chosen section move here.
 */
export function SectionsToggle({
  open,
  onToggle,
  suites,
  suite,
  onSuiteChange,
  sectionName,
  onClearSection,
}: {
  open: boolean;
  onToggle: () => void;
  suites: SuiteDTO[];
  suite: SuiteDTO;
  onSuiteChange: (suiteId: number) => void;
  /** Name of the section the list is limited to (null = whole suite). */
  sectionName: string | null;
  onClearSection: () => void;
}) {
  const t = useT();
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={cn('h-8 text-[13px]', open && 'bg-muted')}
        aria-pressed={open}
        onClick={onToggle}
      >
        <PanelLeft />
        {t('Sections')}
      </Button>
      {!open && (
        <>
          <SuitePicker
            aria-label={t('Suite')}
            className="h-8 w-[240px] max-w-full"
            suites={suites}
            suite={suite}
            onChange={onSuiteChange}
          />
          {sectionName && (
            <span className="inline-flex h-8 items-center rounded-full bg-accent pr-1 pl-2.5 text-[13px] text-accent-foreground">
              {t('Section')}: <b className="ml-1 font-semibold">{sectionName}</b>
              <ClearButton
                label={t('Show the whole suite')}
                className="size-[22px] text-accent-foreground"
                onClick={onClearSection}
              />
            </span>
          )}
        </>
      )}
    </>
  );
}
