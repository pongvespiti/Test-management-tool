'use client';

import { typeOfLabel, type DeviceLibrary, type UnlistedValueDTO } from '@tmt/shared';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useMapUnlisted, useSaveDeviceLibrary, useUnlistedValues } from '@/services/device-library';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { addItem, flattenLibrary } from './device-library-model';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';

const keyOf = (v: UnlistedValueDTO) => `${v.label}\u0000${v.value}`;

/** Pick where a value goes: the top level or under any item. */
function AddToLibraryDialog({
  library,
  value,
  onClose,
  onAdd,
}: {
  library: DeviceLibrary;
  value: UnlistedValueDTO | null;
  onClose: () => void;
  onAdd: (parentId: string | null) => void;
}) {
  const [picked, setPicked] = useState('@top');
  const typeOf = (typeId: string) => library.types.find((t) => t.id === typeId)?.label ?? '';
  return (
    <Dialog open={value !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add “{value?.value}” to the library</DialogTitle>
          <DialogDescription>
            As a {value?.label} item. Choose what it belongs under.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={picked}
          onValueChange={setPicked}
          className="max-h-[50vh] gap-1 overflow-auto"
        >
          <label className="flex items-center gap-2 text-sm">
            <RadioGroupItem value="@top" aria-label="Top level" />
            Top level
          </label>
          {flattenLibrary(library).map(({ item, depth }) => (
            <label
              key={item.id}
              className="flex items-center gap-2 text-sm"
              style={{ paddingLeft: depth * 14 }}
            >
              <RadioGroupItem value={item.id} aria-label={`${typeOf(item.typeId)} ${item.value}`} />
              <span className="text-xs text-muted-foreground">{typeOf(item.typeId)}</span>
              {item.value}
            </label>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onAdd(picked === '@top' ? null : picked)}>Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Choose the listed value runs should use instead of a typed one. */
function MapDialog({
  library,
  value,
  onClose,
  onMap,
}: {
  library: DeviceLibrary;
  value: UnlistedValueDTO | null;
  onClose: () => void;
  onMap: (to: string) => void;
}) {
  const [picked, setPicked] = useState('');
  const type = value ? typeOfLabel(library, value.label) : undefined;
  const options = [
    ...new Set(library.items.filter((i) => i.typeId === type?.id).map((i) => i.value)),
  ];
  return (
    <Dialog open={value !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Change “{value?.value}” in runs to…</DialogTitle>
          <DialogDescription>
            For runs typed with a different spelling. The runs keep everything else.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={picked}
          onValueChange={setPicked}
          className="max-h-[50vh] gap-1 overflow-auto"
        >
          {options.map((o) => (
            <label key={o} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={o} aria-label={o} />
              {o}
            </label>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!picked} onClick={() => onMap(picked)}>
            Change in {pluralize(value?.runs ?? 0, 'run')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Values typed in runs that are not in the library. They stay in the runs as typed; a lead adds
 * them (choosing where they go) or changes them into a listed value.
 */
export function UnlistedValues({
  library,
  editable,
}: {
  library: DeviceLibrary;
  editable: boolean;
}) {
  const { projectId } = useProject();
  const query = useUnlistedValues(projectId);
  const save = useSaveDeviceLibrary(projectId);
  const map = useMapUnlisted(projectId);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<UnlistedValueDTO | null>(null);
  const [mapping, setMapping] = useState<UnlistedValueDTO | null>(null);
  const values = query.data?.values ?? [];
  if (values.length === 0) return null;

  const saveWith = async (next: DeviceLibrary, message: string) => {
    try {
      await save.mutateAsync(next);
      setSelected(new Set());
      notifySuccess(message);
    } catch (error) {
      notifyError(error, 'Could not save the library');
    }
  };

  const addSelected = () => {
    let next = library;
    for (const v of values)
      if (selected.has(keyOf(v)))
        next = addItem(next, { parentId: null, typeLabel: v.label, value: v.value });
    void saveWith(next, `${pluralize(selected.size, 'value')} added to the library`);
  };

  const heading = `Values not in the library (${values.length})`;
  return (
    <section aria-label={heading} className="mt-6 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{heading}</h2>
          <p className="text-xs text-muted-foreground">
            Typed in runs but not listed above. Runs keep them as typed.
          </p>
        </div>
        {editable && selected.size > 0 && (
          <Button size="sm" variant="outline" onClick={addSelected}>
            Add {selected.size} at the top level
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableBody>
            {values.map((v) => {
              const name = `${v.label} ${v.value}`;
              const listedType = typeOfLabel(library, v.label);
              return (
                <TableRow key={keyOf(v)} className="hover:bg-transparent">
                  {editable && (
                    <TableCell className="w-8 py-1.5 pr-0 pl-3">
                      <Checkbox
                        aria-label={`Select ${name}`}
                        checked={selected.has(keyOf(v))}
                        onCheckedChange={(c) =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (c) next.add(keyOf(v));
                            else next.delete(keyOf(v));
                            return next;
                          })
                        }
                      />
                    </TableCell>
                  )}
                  <TableCell className="py-1.5 pl-3 text-xs text-muted-foreground">
                    {v.label}
                  </TableCell>
                  <TableCell className="px-0 py-1.5 font-medium">{v.value}</TableCell>
                  <TableCell className="py-1.5 text-xs text-muted-foreground">
                    {pluralize(v.runs, 'run')}
                  </TableCell>
                  {editable && (
                    <TableCell className="py-1 pr-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Add ${name} to the library`}
                        onClick={() => setAdding(v)}
                      >
                        Add…
                      </Button>
                      {listedType && library.items.some((i) => i.typeId === listedType.id) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Same as… ${name}`}
                          onClick={() => setMapping(v)}
                        >
                          Same as…
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <AddToLibraryDialog
        library={library}
        value={adding}
        onClose={() => setAdding(null)}
        onAdd={(parentId) => {
          if (adding)
            void saveWith(
              addItem(library, { parentId, typeLabel: adding.label, value: adding.value }),
              `“${adding.value}” added to the library`,
            );
          setAdding(null);
        }}
      />
      <MapDialog
        library={library}
        value={mapping}
        onClose={() => setMapping(null)}
        onMap={async (to) => {
          if (!mapping) return;
          try {
            const r = await map.mutateAsync({ label: mapping.label, from: mapping.value, to });
            notifySuccess('Runs changed', `${pluralize(r.updatedRuns, 'run')} now use “${to}”.`);
          } catch (error) {
            notifyError(error, 'Could not change the runs');
          }
          setMapping(null);
        }}
      />
    </section>
  );
}
