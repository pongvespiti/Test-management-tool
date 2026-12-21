'use client';

import {
  combineRows,
  envKey,
  mergeEntries,
  isInactive,
  resolvePick,
  type DeviceDTO,
  type DeviceLibrary,
  type EnvEntryDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { flattenLibrary } from '@/features/settings/device-library-model';
import { useT } from '@/lib/i18n';

/**
 * Tick items of the device library to fill a run environment: each brings its parents and the
 * children that have one value; where a type has several values under it, the user picks one.
 */
export function PickFromLibraryDialog({
  library,
  devices = [],
  open,
  onClose,
  onPick,
  onPickRows,
  room,
  current = [],
}: {
  library: DeviceLibrary;
  /** Lab devices, to show how many of a model the lab has. */
  devices?: DeviceDTO[];
  open: boolean;
  onClose: () => void;
  onPick: (entries: EnvEntryDTO[]) => void;
  /**
   * For a table: several units / phones may be ticked; gives the rows, either every combination
   * of different groups or one row per ticked item.
   */
  onPickRows?: (rows: EnvEntryDTO[][]) => void;
  /** How many rows may still be added (the limit of the environment / table); undefined = unknown. */
  room?: number;
  /** The entries already in the environment (a label already there is changed, not added). */
  current?: readonly EnvEntryDTO[];
}) {
  const t = useT();
  const [mode, setMode] = useState<'combine' | 'each'>('combine');
  const [picked, setPicked] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(false);
  if (open !== shown) {
    setShown(open);
    setPicked([]);
    setChosen({});
    setSearch('');
  }
  const typeOf = (typeId: string) => library.types.find((type) => type.id === typeId)?.label ?? '';
  const labOf = (itemId: string) => {
    const mine = devices.filter((d) => d.libraryItemId === itemId);
    if (mine.length === 0) return null;
    const free = mine.filter((d) => d.status === 'available').length;
    return `${mine.length} in lab · ${free} free`;
  };
  const valueOf = (id: string) => library.items.find((i) => i.id === id)?.value ?? '';
  const chosenFor = (pickId: string): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(chosen)) {
      const [id, ...key] = k.split('|');
      if (id === pickId) out[key.join('|')] = v;
    }
    return out;
  };
  const expanded = picked.map((id) => ({ id, ...resolvePick(library, id, chosenFor(id)) }));

  // Entries of every pick with the values chosen for it; a pick with a choice still open is not done.
  const missing = expanded.some((p) => p.choices.some((c) => !c.picked));
  const perPick = expanded.map((p) => p.entries);
  const entries = perPick.reduce<EnvEntryDTO[]>((all, own) => mergeEntries(all, own), []);

  // Two picks may not disagree on a type (two phones, or phones of two platforms).
  let clash: string | null = null;
  const pickTypes = picked.map((id) => typeOf(library.items.find((i) => i.id === id)!.typeId));
  clash =
    pickTypes.find(
      (candidate, i) => pickTypes.findIndex((x) => envKey(x) === envKey(candidate)) !== i,
    ) ?? null;
  if (!clash) {
    const seen = new Map<string, string>();
    for (const p of expanded)
      for (const e of p.entries) {
        const before = seen.get(envKey(e.label));
        if (before !== undefined && envKey(before) !== envKey(e.value)) clash ??= e.label;
        seen.set(envKey(e.label), e.value);
      }
  }

  const pickRows = onPickRows ? (mode === 'combine' ? combineRows(perPick) : perPick) : null;
  const adding = pickRows
    ? pickRows.length
    : mergeEntries(current, entries).length - current.length;
  const tooMany = !missing && room !== undefined && adding > room;

  const rows = flattenLibrary(library).filter(
    ({ item }) =>
      !isInactive(library, item.id) &&
      (!search.trim() || envKey(item.value).includes(envKey(search))),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{t('Pick from library')}</DialogTitle>
          <DialogDescription>
            {t(
              'Tick the unit, adapter and phone of this run. Their parents and single values are filled in; rows already in the environment get the new value.',
            )}
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label={t('Search the library')}
          placeholder={t('Search')}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <ul className="max-h-[40vh] overflow-auto rounded-md border p-1">
          {rows.map(({ item, depth }) => {
            const name = `${typeOf(item.typeId)} ${item.value}`;
            return (
              <li
                key={item.id}
                className="flex items-center gap-2 py-0.5 text-sm"
                style={{ paddingLeft: 4 + (search.trim() ? 0 : (depth - 1) * 18) }}
              >
                <Checkbox
                  aria-label={name}
                  checked={picked.includes(item.id)}
                  onCheckedChange={(c) =>
                    setPicked((prev) =>
                      c ? [...prev, item.id] : prev.filter((id) => id !== item.id),
                    )
                  }
                />
                <span className="text-xs text-muted-foreground">{typeOf(item.typeId)}</span>
                {item.value}
                {labOf(item.id) && (
                  <span className="ml-auto rounded-full bg-muted px-2 text-[11px] text-muted-foreground">
                    {labOf(item.id)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {expanded.flatMap((p) =>
          p.choices.map((c) => (
            <div key={`${p.id}|${c.key}`} className="grid gap-1">
              <p className="text-sm font-medium">
                {c.type.label} {t('for')} {valueOf(c.ownerId)}
              </p>
              <RadioGroup
                value={chosen[`${p.id}|${c.key}`] ?? ''}
                onValueChange={(v) => setChosen((prev) => ({ ...prev, [`${p.id}|${c.key}`]: v }))}
                className="flex flex-wrap gap-3"
              >
                {c.options.map((o) => (
                  <label key={o.id} className="flex items-center gap-1.5 text-sm">
                    <RadioGroupItem
                      value={o.id}
                      aria-label={t('{type} {value} for {owner}', {
                        type: c.type.label,
                        value: o.value,
                        owner: valueOf(c.ownerId),
                      })}
                    />
                    {o.value}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )),
        )}

        {onPickRows && picked.length > 1 && (
          <RadioGroup
            aria-label={t('Rows')}
            value={mode}
            onValueChange={(v) => setMode(v as 'combine' | 'each')}
            className="flex flex-wrap gap-4"
          >
            <label className="flex items-center gap-1.5 text-sm">
              <RadioGroupItem value="combine" aria-label={t('Every combination')} />

              {t('Every combination (units × phones)')}
            </label>
            <label className="flex items-center gap-1.5 text-sm">
              <RadioGroupItem value="each" aria-label={t('One row per item')} />

              {t('One row per item')}
            </label>
          </RadioGroup>
        )}
        {tooMany && (
          <p role="alert" className="text-sm text-destructive">
            {t('This adds')} {adding} {t('rows but only')} {Math.max(room!, 0)}{' '}
            {t('more fit. Tick fewer items.')}
          </p>
        )}
        {clash && !onPickRows && (
          <p role="alert" className="text-sm text-destructive">
            {t('Pick one {clash} per run', { clash })}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={picked.length === 0 || missing || tooMany || (clash !== null && !onPickRows)}
            onClick={() => (pickRows && onPickRows ? onPickRows(pickRows) : onPick(entries))}
          >
            {t('Add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
