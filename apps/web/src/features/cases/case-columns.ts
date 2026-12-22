import type { FieldDef } from '@tmt/shared';
import type { ViewColumn } from '@/components/common/view-options-menu';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { usePinnedColumns } from '@/hooks/use-pinned-columns';

/** Hidden and pinned columns of the case table (kept per browser, for every suite). */
const HIDDEN_COLUMNS_KEY = 'tmt:casesHiddenColumns';
const PINNED_COLUMNS_KEY = 'tmt:casesPinnedColumns';
/** The tick box column is pinned together with the ID it belongs to. */
const DEFAULT_PINS = ['id'] as const;

/** Column id of a custom field: its key may be the same word as one of ours ("owner"). */
export const fieldColumnId = (key: string) => `field:${key}`;

/** Every column of the case table in order: the custom fields stand before "Updated". */
export function caseColumns(fields: readonly FieldDef[]): ViewColumn[] {
  return [
    { id: 'id', label: 'ID', locked: true },
    { id: 'priority', label: 'Priority' },
    { id: 'title', label: 'Title', locked: true },
    { id: 'type', label: 'Type' },
    { id: 'owner', label: 'Owner' },
    { id: 'status', label: 'Status' },
    ...fields.map((f) => ({ id: fieldColumnId(f.key), label: f.label, literal: true })),
    { id: 'updated', label: 'Updated' },
  ];
}

/** What the View menu of the case list changes: the columns shown and the ones that stay in place. */
export function useCaseColumns(fields: readonly FieldDef[]) {
  const columns = caseColumns(fields);
  const { hidden, toggle, showAll } = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const pins = usePinnedColumns(PINNED_COLUMNS_KEY, DEFAULT_PINS);
  return {
    /** Ids of the shown columns, in order. */
    shown: columns.filter((c) => c.locked || !hidden.has(c.id)).map((c) => c.id),
    pinned: pins.pinned,
    /** Props of `ViewOptionsMenu`. */
    menu: {
      columns,
      hidden,
      onToggle: toggle,
      onReset: () => {
        showAll();
        pins.reset();
      },
      pins: { columns, pinned: pins.pinned, changed: pins.changed, onToggle: pins.toggle },
    },
  };
}
