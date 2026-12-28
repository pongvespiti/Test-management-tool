'use client';

import { ChevronDown, ChevronRight, CircleDashed } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { testsOfUnit, type CompareTests } from './compare-tests-model';
import type { CompareUnit } from './compare-units-model';

/** The units that are in no group, in one line that opens to their codes. */
export function UnitsWithoutNumber({
  units,
  tests,
}: {
  units: readonly CompareUnit[];
  tests: CompareTests;
}) {
  const t = useT();
  const listId = useId();
  const [open, setOpen] = useState(false);
  if (units.length === 0) return null;
  const rows = units.map((unit) => ({ ...unit, waiting: testsOfUnit(unit, tests)?.waiting ?? [] }));
  const waits = rows.filter((row) => row.waiting.length > 0).length;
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
        <span>
          {t('{units} not in a group, no indoor SW number', {
            units: pluralize(units.length, 'unit'),
          })}
          {waits > 0 && (
            <>
              {' · '}
              {waits === 1
                ? t('1 waits for approval|unit')
                : t('{n} wait for approval|units', { n: waits })}
            </>
          )}
        </span>
        <Chevron aria-hidden />
      </Button>
      {open && (
        <ul
          id={listId}
          aria-label={t('Units without an indoor SW number')}
          className="flex max-h-28 w-full flex-wrap gap-x-4 gap-y-1 overflow-y-auto pl-5"
        >
          {rows.map(({ model, cls, waiting }) => (
            <li key={cls.id} className="flex flex-wrap items-center gap-x-1.5">
              <Link
                href={routes.catalogModel(model.id, 'classes')}
                className="inline-flex min-h-6 items-center text-primary hover:underline"
              >
                <MonoId>{cls.code}</MonoId>
              </Link>
              {waiting.length > 0 && (
                <span>
                  {t('(IDs from {runs} wait for approval)', {
                    runs: [...new Set(waiting.map((w) => w.runCode))].join(', '),
                  })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
