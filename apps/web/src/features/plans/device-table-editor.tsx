'use client';

import {
  deviceTableFromText,
  isEmptyTable,
  suggestItems,
  typeOfLabel,
  type DeviceLibrary,
  type DeviceTable,
  type EnvEntryDTO,
  type TestPlanItemDTO,
} from '@tmt/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useDeviceLibrary } from '@/services/device-library';
import { useDevices } from '@/services/devices';
import { useOptions } from '@/services/options';
import { useProject } from '@/providers/project-provider';
import {
  addColumn,
  addEntriesRow,
  addRow,
  cleanTable,
  moveColumn,
  moveColumnTo,
  removeColumn,
  removeRow,
  renameColumn,
  setCell,
} from './device-table-model';
import { SuggestInput } from './device-suggest-input';
import { PickFromLibraryDialog } from './pick-from-library-dialog';

/** Where the editor starts: the stored table, else the typed text, else the runs. */
export function startingTable(row: TestPlanItemDTO): DeviceTable {
  if (row.deviceTable) return row.deviceTable;
  if (row.device.trim()) return deviceTableFromText(row.device);
  return row.generatedDeviceTable;
}

/**
 * Edits a row's Device under test table: cells, rows and columns, headers from the library's types,
 * values suggested from the library (filtered by the cells to the left), fill from the runs or from
 * the library. Save stores the table; Reset goes back to the values from the runs.
 */
export function DeviceTableEditor({
  row,
  open,
  saving,
  onClose,
  onSave,
  pictures,
}: {
  row: TestPlanItemDTO;
  /** The row's device pictures with Attach picture (shown in the toolbar). */
  pictures?: ReactNode;
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (table: DeviceTable | null) => void;
}) {
  const { projectId } = useProject();
  const library: DeviceLibrary = useDeviceLibrary(projectId).data ?? { types: [], items: [] };
  const limits = useOptions().data?.limits;
  const [picking, setPicking] = useState(false);
  const devices = useDevices(projectId, {}, picking).data ?? [];
  const [draft, setDraft] = useState<DeviceTable>(() => startingTable(row));
  const [shownFor, setShownFor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [overColumn, setOverColumn] = useState<number | null>(null);
  if (open !== shownFor) {
    setShownFor(open);
    if (open) {
      setDraft(startingTable(row));
      setError(null);
    }
  }
  const typeIdOf = (label: string) => typeOfLabel(library, label)?.id ?? null;
  const canAddColumn = !!limits && draft.columns.length < limits.maxDeviceTableColumns;
  const canAddRow =
    !!limits && draft.columns.length > 0 && draft.rows.length < limits.maxDeviceTableRows;
  const fromText = !row.deviceTable && !!row.device.trim();

  const save = () => {
    const table = cleanTable(draft);
    if (table.columns.some((c) => !c.label)) {
      setError('Every column needs a header.');
      return;
    }
    onSave(table);
  };
  const entriesLeftOf = (r: string[], col: number): EnvEntryDTO[] =>
    draft.columns.slice(0, col).map((c, i) => ({ label: c.label, value: r[i] ?? '' }));
  const addPicked = (rows: EnvEntryDTO[][]) => {
    setDraft((t) => rows.reduce((acc, entries) => addEntriesRow(acc, entries, typeIdOf), t));
    setPicking(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[min(960px,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>Device under test</DialogTitle>
          <DialogDescription>
            {row.no} {row.subTopic}
            {' · '}
            {fromText
              ? 'started from the typed text, one row per line; saving turns it into a table.'
              : 'cells with the same value merge down in the document, like in Excel.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-1.5">
          {library.items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
              disabled={!limits || draft.rows.length >= limits.maxDeviceTableRows}
              onClick={() => setPicking(true)}
            >
              <Plus />
              Pick from library
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isEmptyTable(row.generatedDeviceTable)}
            onClick={() => setDraft(row.generatedDeviceTable)}
          >
            <ArrowDown />
            Fill from test runs
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Add row"
            disabled={!canAddRow}
            onClick={() => setDraft(addRow)}
          >
            <Plus />
            Row
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Add column"
            disabled={!canAddColumn}
            onClick={() => setDraft((t) => addColumn(t, ''))}
          >
            <Plus />
            Column
          </Button>
          {pictures}
        </div>

        <div className="max-h-[55vh] overflow-auto rounded-lg border">
          {draft.columns.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              No columns yet. Add a column, fill from the test runs or pick from the library.
            </p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted/60">
                  {draft.columns.map((c, ci) => (
                    <th
                      key={ci}
                      scope="col"
                      className={cn(
                        'group min-w-36 p-0 text-left align-middle',
                        overColumn === ci && dragFrom !== null && 'bg-primary/10',
                      )}
                      onDragOver={(e) => {
                        if (dragFrom === null) return;
                        e.preventDefault();
                        setOverColumn(ci);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragFrom !== null) setDraft((t) => moveColumnTo(t, dragFrom, ci));
                        setDragFrom(null);
                        setOverColumn(null);
                      }}
                    >
                      <div className="flex items-center gap-1 pr-1 pl-2">
                        <span
                          draggable
                          aria-hidden
                          title="Drag to move the column"
                          className="cursor-grab text-muted-foreground/60"
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            setDragFrom(ci);
                          }}
                          onDragEnd={() => {
                            setDragFrom(null);
                            setOverColumn(null);
                          }}
                        >
                          <GripVertical className="size-3.5" />
                        </span>
                        <span
                          aria-hidden
                          title={c.typeId ? 'From the library' : 'Own column'}
                          className={cn(
                            'size-2 shrink-0 rounded-full',
                            c.typeId ? 'bg-indigo-500' : 'bg-slate-400',
                          )}
                        />
                        <SuggestInput
                          aria-label={`Column ${ci + 1} header`}
                          className="h-9 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase outline-none focus:outline-2 focus:-outline-offset-2 focus:outline-primary"
                          maxLength={100}
                          value={c.label}
                          suggestions={library.types.map((t) => ({
                            value: t.label,
                            parent: null,
                            detail: '',
                          }))}
                          onChange={(label) =>
                            setDraft((t) => renameColumn(t, ci, label, typeIdOf(label)))
                          }
                        />
                        <span className="flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                          <IconButton
                            label={`Move column ${c.label || ci + 1} left`}
                            disabled={ci === 0}
                            onClick={() => setDraft((t) => moveColumn(t, ci, -1))}
                          >
                            <ArrowLeft />
                          </IconButton>
                          <IconButton
                            label={`Move column ${c.label || ci + 1} right`}
                            disabled={ci === draft.columns.length - 1}
                            onClick={() => setDraft((t) => moveColumn(t, ci, 1))}
                          >
                            <ArrowRight />
                          </IconButton>
                          <IconButton
                            label={`Delete column ${c.label || ci + 1}`}
                            onClick={() => setDraft((t) => removeColumn(t, ci))}
                          >
                            <Trash2 />
                          </IconButton>
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="w-10" aria-hidden />
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((r, ri) => (
                  <tr key={ri} className="border-t">
                    {r.map((value, ci) => {
                      const header = draft.columns[ci]!.label;
                      return (
                        <td key={ci} className="p-0">
                          <SuggestInput
                            aria-label={`Row ${ri + 1} ${header || `column ${ci + 1}`}`}
                            className="h-10 w-full rounded-sm bg-transparent px-3 text-sm outline-none focus:outline-2 focus:-outline-offset-2 focus:outline-primary"
                            maxLength={200}
                            value={value}
                            suggestions={suggestItems(library, header, entriesLeftOf(r, ci))}
                            onChange={(v) => setDraft((t) => setCell(t, ri, ci, v))}
                          />
                        </td>
                      );
                    })}
                    <td className="p-0 text-center">
                      <IconButton
                        label={`Delete row ${ri + 1}`}
                        className="text-muted-foreground/60"
                        onClick={() => setDraft((t) => removeRow(t, ri))}
                      >
                        <X />
                      </IconButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden className="size-2 rounded-full bg-indigo-500" />
            from library
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden className="size-2 rounded-full bg-slate-400" />
            own column
          </span>
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <div>
            {row.deviceTable && (
              <Button type="button" variant="ghost" disabled={saving} onClick={() => onSave(null)}>
                <RotateCcw />
                Reset to values from runs
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={save}>
              Save table
            </Button>
          </div>
        </DialogFooter>
        <PickFromLibraryDialog
          library={library}
          devices={devices}
          open={picking}
          onClose={() => setPicking(false)}
          onPick={(entries) => addPicked([entries])}
          onPickRows={addPicked}
          room={limits ? limits.maxDeviceTableRows - draft.rows.length : undefined}
        />
      </DialogContent>
    </Dialog>
  );
}
