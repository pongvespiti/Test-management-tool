'use client';

import { Columns3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';
import { storageGet, storageSet } from '@/lib/storage';

/** Columns of the test plan table the user may hide (the first four always stay). */
export const OPTIONAL_PLAN_COLUMNS = [
  'Purpose',
  'Test category',
  'Test environment',
  'PIC',
  'Result',
  'Doc No.',
  'Remark',
  'Report',
] as const;

const KEY = 'tmt:planHiddenColumns';

/** Hidden columns of the plan table, remembered per browser. */
export function useHiddenPlanColumns() {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(storageGet(KEY) ?? '[]');
      if (Array.isArray(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
        setHidden(new Set(saved.filter((v): v is string => typeof v === 'string')));
      }
    } catch {
      /* a broken value just means nothing is hidden */
    }
  }, []);

  const save = (next: ReadonlySet<string>) => {
    setHidden(next);
    storageSet(KEY, next.size ? JSON.stringify([...next]) : null);
  };
  return {
    hidden,
    toggle: (title: string) => {
      const next = new Set(hidden);
      if (!next.delete(title)) next.add(title);
      save(next);
    },
    showAll: () => save(new Set()),
  };
}

export function PlanColumnsMenu({
  hidden,
  onToggle,
  onShowAll,
}: {
  hidden: ReadonlySet<string>;
  onToggle: (title: string) => void;
  onShowAll: () => void;
}) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3 />
          {t('Columns')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {OPTIONAL_PLAN_COLUMNS.map((title) => (
          <DropdownMenuCheckboxItem
            key={title}
            checked={!hidden.has(title)}
            onCheckedChange={() => onToggle(title)}
            onSelect={(e) => e.preventDefault()}
          >
            {title}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={hidden.size === 0} onSelect={onShowAll}>
          {t('Show all columns')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
