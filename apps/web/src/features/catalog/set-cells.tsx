'use client';

import { CATALOG_ID_PLACES, type CatalogIdPlace, type CatalogPeriodDTO } from '@tmt/shared';
import { Keyboard, Replace } from 'lucide-react';
import type { ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { TableCell } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { SetLabelPill } from './set-label-pill';
import { periodText } from './set-text';

const CELL = 'py-3 align-top whitespace-normal';
const WRAP = 'whitespace-normal [overflow-wrap:anywhere]';

/** The six columns a set fills: four IDs, the period with its label, and who typed it. */
export function SetCells({
  period,
  changed = [],
}: {
  period: CatalogPeriodDTO;
  /** IDs that are different in the next set. */
  changed?: readonly CatalogIdPlace[];
}) {
  const t = useT();
  return (
    <>
      {CATALOG_ID_PLACES.map((place) => (
        <TableCell key={place} className={`${CELL} px-2`}>
          {changed.includes(place) ? (
            <ChangedMark>
              <IdText id={period.set[place]} />
              <span className="sr-only"> {t('changed in the next set')}</span>
            </ChangedMark>
          ) : (
            <IdText id={period.set[place]} />
          )}
        </TableCell>
      ))}
      <TableCell className={`${CELL} px-2 text-[13px]`}>
        <span className="mb-1 block">{periodText(period, t)}</span>
        <SetLabelPill label={period.set.label} />
      </TableCell>
      <TableCell className={`${CELL} px-2 text-[13px] text-muted-foreground`}>
        <span className="flex items-start gap-1.5">
          <Keyboard aria-hidden className="mt-0.5 size-4 flex-none" />
          {t('Typed by {name}', { name: period.recordedBy?.displayName ?? t('Unknown') })}
        </span>
      </TableCell>
    </>
  );
}

function IdText({ id }: { id: string }) {
  const t = useT();
  return id === '' ? (
    <span className="text-[13px] text-muted-foreground">{t('Not recorded|catalog')}</span>
  ) : (
    <MonoId className={`font-semibold ${WRAP}`}>{id}</MonoId>
  );
}

/** Frame and icon around an ID that is different in the next set; also used in the key. */
export function ChangedMark({ children }: { children: ReactNode }) {
  return (
    <span className="-ml-1.5 inline-flex min-h-6 items-center gap-1 rounded-md border border-primary bg-accent px-1.5 py-0.5">
      <Replace aria-hidden className="size-3 flex-none" />
      <span>{children}</span>
    </span>
  );
}
