import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  DEFAULT_DEVICE_TABLE_SETTINGS,
  type DeviceLibrary,
  type DeviceTable,
} from '@tmt/shared';
import { makeProject, renderWithProviders } from '@/test/render';
import { dotColor } from './device-table-format';
import { DeviceTableView } from './device-table-view';
import { DeviceTableViews } from './device-table-views';

const library: DeviceLibrary = {
  types: [
    { id: 'u', label: 'Type RA', color: '#2457D6', group: 'UNIT', headerColor: '#CC0000' },
    { id: 'p', label: 'Phone', color: null },
  ],
  items: [
    { id: 'i1', typeId: 'u', value: 'ACU-01', parentId: null, note: '', color: '#00AA00' },
    { id: 'i2', typeId: 'u', value: 'ACU-02', parentId: null, note: '' },
    { id: 'i3', typeId: 'p', value: 'Phone A', parentId: 'i1', note: '' },
  ],
};
const table: DeviceTable = {
  columns: [
    { label: 'Type RA', typeId: 'u' },
    { label: 'Phone', typeId: 'p' },
  ],
  rows: [
    ['ACU-01', 'Phone A'],
    ['ACU-01', 'Phone B'],
    ['ACU-02', 'Phone C'],
  ],
};
const colors = {
  ...DEFAULT_DEVICE_TABLE_COLORS,
  headerBg: '#112233',
  headerText: '#FFFFFF',
  groupBg: '#334455',
  mergedFill: '#AABBCC',
  stripe: '#EEEEEE',
};
const project = makeProject({
  deviceTableSettings: { ...DEFAULT_DEVICE_TABLE_SETTINGS, colors },
});

describe('project colours in the Device under test views', () => {
  it("colours the header, merged cells and stripes of view A, and a type's own header", () => {
    renderWithProviders(<DeviceTableView table={table} library={library} label="Devices" />, {
      project,
    });
    // The type's own header colour wins over the project's; text turns readable.
    expect(screen.getByRole('columnheader', { name: 'Type RA' })).toHaveStyle({
      backgroundColor: '#CC0000',
      color: '#FFFFFF',
    });
    expect(screen.getByRole('columnheader', { name: 'Phone' })).toHaveStyle({
      backgroundColor: '#112233',
    });
    expect(screen.getByRole('cell', { name: 'ACU-01' })).toHaveStyle({
      backgroundColor: '#AABBCC',
    });
    expect(screen.getByRole('cell', { name: 'Phone B' })).toHaveStyle({
      backgroundColor: '#EEEEEE',
    });
    expect(screen.getByRole('cell', { name: 'Phone A' })).not.toHaveStyle({
      backgroundColor: '#EEEEEE',
    });
  });

  it('keeps the formal variant black and white', () => {
    renderWithProviders(
      <DeviceTableView table={table} library={library} variant="formal" label="Devices" />,
      { project },
    );
    expect(screen.getByRole('columnheader', { name: 'Phone' })).not.toHaveStyle({
      backgroundColor: '#112233',
    });
  });

  it('colours view C with the group row, the group name of the type and merged cells', () => {
    renderWithProviders(
      <DeviceTableViews
        table={table}
        view="C"
        settings={{ ...DEFAULT_DEVICE_TABLE_SETTINGS, colors }}
        library={library}
        runs={[]}
        axes={{ rows: '', cols: '' }}
        label="Devices"
        onShowAll={() => undefined}
      />,
      { project },
    );
    expect(screen.getByRole('columnheader', { name: 'UNIT' })).toHaveStyle({
      backgroundColor: '#334455',
    });
    expect(screen.getByRole('cell', { name: 'ACU-01' })).toHaveStyle({
      backgroundColor: '#AABBCC',
    });
  });

  it('uses the default colours outside a project', () => {
    renderWithProviders(<DeviceTableView table={table} label="Devices" />);
    expect(screen.getByRole('columnheader', { name: 'Phone' })).toHaveStyle({
      backgroundColor: DEFAULT_DEVICE_TABLE_COLORS.headerBg,
    });
  });
});

describe('dotColor', () => {
  it("prefers the value's colour, then the type's, then an automatic one", () => {
    expect(dotColor(table, library, 0, 'ACU-01')).toBe('#00AA00');
    expect(dotColor(table, library, 0, 'acu-02')).toBe('#2457D6');
    expect(dotColor(table, library, 1, 'Phone A')).toMatch(/^#[0-9A-F]{6}$/i);
    expect(dotColor(table, library, 1, 'Phone A')).toBe(dotColor(table, library, 1, 'Phone A'));
  });
});
