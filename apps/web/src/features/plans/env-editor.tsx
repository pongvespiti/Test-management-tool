'use client';

import { mergeEntries, suggestValues } from '@tmt/shared';
import { ListTree, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { useDeviceLibrary } from '@/services/device-library';
import { useDevices } from '@/services/devices';
import { useOptions } from '@/services/options';
import { useOptionalProject } from '@/providers/project-provider';
import { emptyEnvRow, type EnvRow } from './env-rows';
import { PickFromLibraryDialog } from './pick-from-library-dialog';

interface EnvEditorProps {
  value: EnvRow[];
  onChange: (rows: EnvRow[]) => void;
  /** Error of a row's label / value input. */
  errorOf?: (index: number, part: 'label' | 'value') => string | undefined;
  /** Shown when there are no rows. */
  emptyText?: string;
}

const ROW = 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_32px] items-start gap-2';

/** Editable test environment (configuration): item name + value per line. */
export function EnvEditor({ value, onChange, errorOf, emptyText }: EnvEditorProps) {
  const t = useT();
  const update = (index: number, patch: Partial<EnvRow>) =>
    onChange(value.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  // The project's device library suggests labels and values (filtered by the other rows).
  const listId = useId();
  const project = useOptionalProject();
  const library = useDeviceLibrary(project?.projectId ?? null).data ?? { types: [], items: [] };
  const [picking, setPicking] = useState(false);
  const maxRows = useOptions().data?.limits.maxEnvRows;
  const devices = useDevices(project?.projectId ?? 0, {}, picking && !!project).data ?? [];
  const types = library.types;
  const suggestionsFor = (row: EnvRow): string[] => suggestValues(library, row.label, value);

  const addPicked = (entries: { label: string; value: string }[]) => {
    const merged = mergeEntries(value, entries);
    onChange(
      merged.map((e, i) => {
        const before = value[i];
        return before ? { ...before, label: e.label, value: e.value } : { ...emptyEnvRow(), ...e };
      }),
    );
    setPicking(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {types.length > 0 && (
        <datalist id={`${listId}-labels`}>
          {types.map((type) => (
            <option key={type.id} value={type.label} />
          ))}
        </datalist>
      )}
      {value.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {emptyText ??
            t(
              'No environment items. Add what you record for this configuration, e.g. unit model, adapter FW, phone and OS.',
            )}
        </p>
      ) : (
        <div aria-hidden className={ROW}>
          <span className="text-xs font-semibold text-muted-foreground">{t('Item')}</span>
          <span className="text-xs font-semibold text-muted-foreground">{t('Value')}</span>
        </div>
      )}
      {value.map((row, index) => {
        const name = row.label.trim() || `item ${index + 1}`;
        const labelError = errorOf?.(index, 'label');
        const valueError = errorOf?.(index, 'value');
        return (
          <div key={row.uid} className={ROW}>
            <div>
              <Input
                aria-label={t('Environment item {number}', { number: index + 1 })}
                placeholder={t('Item')}
                value={row.label}
                aria-invalid={labelError ? true : undefined}
                list={types.length > 0 ? `${listId}-labels` : undefined}
                onChange={(e) => update(index, { label: e.currentTarget.value })}
              />
              {labelError && <p className="mt-1 text-xs text-destructive">{labelError}</p>}
            </div>
            <div>
              <Input
                aria-label={t('Value of {name}', { name })}
                placeholder={t('Value')}
                value={row.value}
                aria-invalid={valueError ? true : undefined}
                list={suggestionsFor(row).length > 0 ? `${listId}-${row.uid}` : undefined}
                onChange={(e) => update(index, { value: e.currentTarget.value })}
              />
              {suggestionsFor(row).length > 0 && (
                <datalist id={`${listId}-${row.uid}`}>
                  {suggestionsFor(row).map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              )}
              {valueError && <p className="mt-1 text-xs text-destructive">{valueError}</p>}
            </div>
            <IconButton
              label={t('Remove {name}', { name })}
              tone="danger"
              className="mt-0.5"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
            >
              <Trash2 />
            </IconButton>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit text-primary"
          disabled={maxRows === undefined || value.length >= maxRows}
          onClick={() => onChange([...value, emptyEnvRow()])}
        >
          <Plus />

          {t('Add item')}
        </Button>
        {library.items.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-fit text-primary"
            onClick={() => setPicking(true)}
          >
            <ListTree />

            {t('Pick from library')}
          </Button>
        )}
      </div>
      <PickFromLibraryDialog
        library={library}
        devices={devices}
        open={picking}
        onClose={() => setPicking(false)}
        onPick={addPicked}
        room={maxRows === undefined ? undefined : maxRows - value.length}
        current={value}
      />
    </div>
  );
}
