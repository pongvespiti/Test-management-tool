'use client';

import { ChevronDown, ChevronRight, CircleDashed } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import type { CompareUnit } from './compare-units-model';

/** The units that are in no group, in one line that opens to their codes. */
export function UnitsWithoutNumber({ units }: { units: readonly CompareUnit[] }) {
  const t = useT();
  const listId = useId();
  const [open, setOpen] = useState(false);
  if (units.length === 0) return null;
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-1.5 h-7 gap-1.5 px-1.5 text-[13px] font-normal text-muted-foreground"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <CircleDashed aria-hidden />
        {t('{units} not in a group, no indoor SW number', {
          units: pluralize(units.length, 'unit'),
        })}
        <Chevron aria-hidden />
      </Button>
      {open && (
        <ul
          id={listId}
          aria-label={t('Units without an indoor SW number')}
          className="flex max-h-28 w-full flex-wrap gap-x-4 gap-y-1 overflow-y-auto pl-5"
        >
          {units.map(({ model, cls }) => (
            <li key={cls.id}>
              <Link
                href={routes.catalogModel(model.id, 'classes')}
                className="inline-flex min-h-6 items-center text-primary hover:underline"
              >
                <MonoId>{cls.code}</MonoId>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
