'use client';

import {
  deviceTableFromText,
  isEmptyTable,
  suggestValues,
  typeOfLabel,
  type DeviceLibrary,
  type DeviceTable,
  type EnvEntryDTO,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { ArrowLeft, ArrowRight, ListTree, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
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
import { Input } from '@/components/ui/input';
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
  removeColumn,
  removeRow,
  renameColumn,
  setCell,
} from './device-table-model';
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
}: {
  row: TestPlanItemDTO;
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
  const id = useId();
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
          <DialogTitle>
            Device under test · {row.no} {row.subTopic}
          </DialogTitle>
          <DialogDescription>
            {fromText
              ? 'Started from the typed text, one row per line. Saving turns it into a table.'
              : 'Cells with the same value merge down in the document, like in Excel.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canAddRow}
            onClick={() => setDraft(addRow)}
          >
            <Plus />
            Add row
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canAddColumn}
            onClick={() => setDraft((t) => addColumn(t, ''))}
          >
            <Plus />
            Add column
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isEmptyTable(row.generatedDeviceTable)}
            onClick={() => setDraft(row.generatedDeviceTable)}
          >
            <RotateCcw />
            Fill from test runs
          </Button>
          {library.items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!limits || draft.rows.length >= limits.maxDeviceTableRows}
              onClick={() => setPicking(true)}
            >
              <ListTree />
              Pick from library
            </Button>
          )}
        </div>

        {library.types.length > 0 && (
          <datalist id={`${id}-types`}>
            {library.types.map((t) => (
              <option key={t.id} value={t.label} />
            ))}
          </datalist>
        )}
        <div className="max-h-[55vh] overflow-auto rounded-md border">
          {draft.columns.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              No columns yet. Add a column, fill from the test runs or pick from the library.
            </p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted">
                  {draft.columns.map((c, ci) => (
                    <th key={ci} scope="col" className="min-w-36 border-b p-1 text-left align-top">
                      <Input
                        aria-label={`Column ${ci + 1} header`}
                        list={`${id}-types`}
                        className="h-8 font-semibold"
                        maxLength={100}
                        value={c.label}
                        onChange={(e) => {
                          const label = e.currentTarget.value;
                          setDraft((t) => renameColumn(t, ci, label, typeIdOf(label)));
                        }}
                      />
                      <div className="mt-0.5 flex gap-0.5">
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
                      </div>
                    </th>
                  ))}
                  <th className="w-10 border-b" aria-hidden />
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((r, ri) => (
                  <tr key={ri} className="border-b last:border-0">
                    {r.map((value, ci) => {
                      const header = draft.columns[ci]!.label;
                      const listId = `${id}-r${ri}c${ci}`;
                      const suggestions = suggestValues(library, header, entriesLeftOf(r, ci));
                      return (
                        <td key={ci} className="p-1">
                          {suggestions.length > 0 && (
                            <datalist id={listId}>
                              {suggestions.map((v) => (
                                <option key={v} value={v} />
                              ))}
                            </datalist>
                          )}
                          <Input
                            aria-label={`Row ${ri + 1} ${header || `column ${ci + 1}`}`}
                            list={suggestions.length > 0 ? listId : undefined}
                            className="h-8"
                            maxLength={200}
                            value={value}
                            onChange={(e) => {
                              const v = e.currentTarget.value;
                              setDraft((t) => setCell(t, ri, ci, v));
                            }}
                          />
                        </td>
                      );
                    })}
                    <td className="p-1">
                      <IconButton
                        label={`Delete row ${ri + 1}`}
                        onClick={() => setDraft((t) => removeRow(t, ri))}
                      >
                        <Trash2 />
                      </IconButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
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
        />
      </DialogContent>
    </Dialog>
  );
}
