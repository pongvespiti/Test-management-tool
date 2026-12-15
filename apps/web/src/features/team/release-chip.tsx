'use client';

import type { NamedRef } from '@tmt/shared';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ValueMenu } from '@/components/common/value-menu';
import { useT } from '@/lib/i18n';

/**
 * "Release is v1.0" chip (Team board): the release always has a value, so there is no ×; the chip
 * opens the list of releases and picking one replaces it.
 */
export function ReleaseChip({
  releases,
  current,
  onPick,
}: {
  releases: readonly NamedRef[];
  current: NamedRef | null;
  onPick: (id: number) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('Change release')}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('Release')} <span className="text-muted-foreground">{t('is')}</span>{' '}
          <b className="font-semibold">{current?.name ?? '—'}</b>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-0">
        <ValueMenu
          name="Release"
          single
          options={releases.map((r) => ({ value: String(r.id), label: r.name }))}
          selected={current ? [String(current.id)] : []}
          onChange={([v]) => {
            if (v) {
              onPick(Number(v));
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
