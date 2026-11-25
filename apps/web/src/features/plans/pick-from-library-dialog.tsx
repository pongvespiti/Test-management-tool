'use client';

import {
  combineRows,
  envKey,
  expandPick,
  mergeEntries,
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
}) {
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
  const typeOf = (typeId: string) => library.types.find((t) => t.id === typeId)?.label ?? '';
  const labOf = (itemId: string) => {
    const mine = devices.filter((d) => d.libraryItemId === itemId);
    if (mine.length === 0) return null;
    const free = mine.filter((d) => d.status === 'available').length;
    return `${mine.length} in lab · ${free} free`;
  };
  const valueOf = (id: string) => library.items.find((i) => i.id === id)?.value ?? '';
  const expanded = picked.map((id) => ({ id, ...expandPick(library, id) }));

  // Entries: each pick, then the values chosen for its open choices.
  let entries: EnvEntryDTO[] = [];
  let missing = false;
  for (const p of expanded) {
    entries = mergeEntries(entries, p.entries);
    for (const c of p.choices) {
      const option = c.options.find((o) => o.id === chosen[`${p.id}:${c.type.id}`]);
      if (!option) missing = true;
      else entries = mergeEntries(entries, expandPick(library, option.id).entries);
    }
  }

  // Each pick on its own, with its chosen values (for table rows).
  const perPick = expanded.map((p) => {
    let own = p.entries;
    for (const c of p.choices) {
      const option = c.options.find((o) => o.id === chosen[`${p.id}:${c.type.id}`]);
      if (option) own = mergeEntries(own, expandPick(library, option.id).entries);
    }
    return own;
  });

  // Two picks may not disagree on a type (two phones, or phones of two platforms).
  let clash: string | null = null;
  const pickTypes = picked.map((id) => typeOf(library.items.find((i) => i.id === id)!.typeId));
  clash =
    pickTypes.find((t, i) => pickTypes.findIndex((x) => envKey(x) === envKey(t)) !== i) ?? null;
  if (!clash) {
    const seen = new Map<string, string>();
    for (const p of expanded)
      for (const e of p.entries) {
        const before = seen.get(envKey(e.label));
        if (before !== undefined && envKey(before) !== envKey(e.value)) clash ??= e.label;
        seen.set(envKey(e.label), e.value);
      }
  }

  const rows = flattenLibrary(library).filter(
    ({ item }) => !search.trim() || envKey(item.value).includes(envKey(search)),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Pick from library</DialogTitle>
          <DialogDescription>
            Tick the unit, adapter and phone of this run. Their parents and single values are filled
            in; rows already in the environment get the new value.
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label="Search the library"
          placeholder="Search"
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
            <div key={`${p.id}:${c.type.id}`} className="grid gap-1">
              <p className="text-sm font-medium">
                {c.type.label} for {valueOf(p.id)}
              </p>
              <RadioGroup
                value={chosen[`${p.id}:${c.type.id}`] ?? ''}
                onValueChange={(v) =>
                  setChosen((prev) => ({ ...prev, [`${p.id}:${c.type.id}`]: v }))
                }
                className="flex flex-wrap gap-3"
              >
                {c.options.map((o) => (
                  <label key={o.id} className="flex items-center gap-1.5 text-sm">
                    <RadioGroupItem
                      value={o.id}
                      aria-label={`${c.type.label} ${o.value} for ${valueOf(p.id)}`}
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
            aria-label="Rows"
            value={mode}
            onValueChange={(v) => setMode(v as 'combine' | 'each')}
            className="flex flex-wrap gap-4"
          >
            <label className="flex items-center gap-1.5 text-sm">
              <RadioGroupItem value="combine" aria-label="Every combination" />
              Every combination (units × phones)
            </label>
            <label className="flex items-center gap-1.5 text-sm">
              <RadioGroupItem value="each" aria-label="One row per item" />
              One row per item
            </label>
          </RadioGroup>
        )}
        {clash && !onPickRows && (
          <p role="alert" className="text-sm text-destructive">
            Pick one {clash} per run
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={picked.length === 0 || missing || (clash !== null && !onPickRows)}
            onClick={() =>
              onPickRows
                ? onPickRows(mode === 'combine' ? combineRows(perPick) : perPick)
                : onPick(entries)
            }
          >
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
