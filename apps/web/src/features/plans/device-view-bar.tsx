'use client';

import {
  DEVICE_TABLE_VIEWS,
  EMPTY_LIBRARY,
  envKey,
  type DeviceLibrary,
  type DeviceTable,
  type DeviceTableSettings,
  type DeviceTableView,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import { storageGet, storageSet } from '@/lib/storage';
import { notifyError } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useSavePreferences } from '@/services/auth';
import { useDeviceLibrary } from '@/services/device-library';
import { VIEW_LABELS, type MatrixAxes } from './device-table-views';

const COLLAPSED_KEY = 'tmt:dutCollapsed';
const DEFAULT_AXIS = '__default__';

export interface DeviceViewState {
  view: DeviceTableView;
  settings: DeviceTableSettings;
  library: DeviceLibrary;
  axes: MatrixAxes;
  collapsed: boolean;
  showAll: (row: TestPlanItemDTO, table: DeviceTable) => void;
}

export const DeviceViewContext = createContext<DeviceViewState | null>(null);

/** View state of the test plan's Device under test cells (null outside the test plan table). */
export const useDeviceView = () => useContext(DeviceViewContext);

/**
 * The user's view (saved on the server, else the project default), the matrix axes and the
 * collapse switch (per browser).
 */
export function useDeviceViewState(showAll: DeviceViewState['showAll']) {
  const { project, projectId } = useProject();
  const { me } = useAuth();
  const save = useSavePreferences();
  const library = useDeviceLibrary(projectId).data ?? EMPTY_LIBRARY;
  const settings = project.deviceTableSettings;
  const [chosen, setChosen] = useState<DeviceTableView | null>(null);
  const view = chosen ?? me?.preferences.deviceTableView ?? settings.defaultView;
  const [axes, setAxes] = useState<MatrixAxes>({ rows: '', cols: '' });
  const [collapsed, setCollapsedState] = useState(() => storageGet(COLLAPSED_KEY) === '1');
  const setView = (next: DeviceTableView) => {
    setChosen(next);
    save.mutate(
      { deviceTableView: next },
      { onError: (err) => notifyError(err, 'Could not save your view') },
    );
  };
  const setCollapsed = (next: boolean) => {
    setCollapsedState(next);
    storageSet(COLLAPSED_KEY, next ? '1' : null);
  };
  const state: DeviceViewState = { view, settings, library, axes, collapsed, showAll };
  return { state, setView, setAxes, setCollapsed };
}

/** Column headers used by the rows' tables (for the matrix axes). */
function headersOf(tables: DeviceTable[]): string[] {
  const seen = new Map<string, string>();
  for (const t of tables)
    for (const c of t.columns) if (!seen.has(envKey(c.label))) seen.set(envKey(c.label), c.label);
  return [...seen.values()];
}

/** View switch above the test plan table: A B C D F, matrix axes, collapse all. */
export function DeviceViewBar({
  state,
  tables,
  onView,
  onAxes,
  onCollapsed,
}: {
  state: DeviceViewState;
  tables: DeviceTable[];
  onView: (v: DeviceTableView) => void;
  onAxes: (a: MatrixAxes) => void;
  onCollapsed: (c: boolean) => void;
}) {
  const t = useT();
  const headers = headersOf(tables);
  const axisSelect = (label: string, value: string, onChange: (v: string) => void) => (
    <Select
      value={value || DEFAULT_AXIS}
      onValueChange={(v) => onChange(v === DEFAULT_AXIS ? '' : v)}
    >
      <SelectTrigger aria-label={label} size="sm" className="w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={DEFAULT_AXIS}>{t('{label}: automatic', { label })}</SelectItem>
        {headers.map((h) => (
          <SelectItem key={h} value={h}>
            {label}: {h}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-5 py-2">
      <span className="text-xs font-medium text-muted-foreground">{t('Device under test')}</span>
      <SegmentedControl
        aria-label={t('Device under test view')}
        value={state.view}
        onChange={onView}
        options={DEVICE_TABLE_VIEWS.map((v) => ({
          value: v,
          label: `${v} · ${t(VIEW_LABELS[v])}`,
        }))}
      />
      {state.view === 'F' && (
        <>
          {axisSelect('Rows', state.axes.rows, (rows) => onAxes({ ...state.axes, rows }))}
          {axisSelect('Columns', state.axes.cols, (cols) => onAxes({ ...state.axes, cols }))}
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={state.collapsed}
        onClick={() => onCollapsed(!state.collapsed)}
      >
        {state.collapsed ? <ChevronsUpDown /> : <ChevronsDownUp />}
        {state.collapsed ? t('Expand all') : t('Collapse all')}
      </Button>
    </div>
  );
}
