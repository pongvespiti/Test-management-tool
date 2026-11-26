import { describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import { DEFAULT_DEVICE_TABLE_SETTINGS, EMPTY_LIBRARY, type DeviceTable } from '@tmt/shared';
import { renderWithProviders } from '@/test/render';
import { DeviceTableViews, summaryText } from './device-table-views';

function tree(table: DeviceTable) {
  return renderWithProviders(
    <DeviceTableViews
      table={table}
      view="D"
      settings={DEFAULT_DEVICE_TABLE_SETTINGS}
      library={EMPTY_LIBRARY}
      runs={[]}
      axes={{ rows: '', cols: '' }}
      label="Devices"
      onShowAll={() => undefined}
    />,
  );
}

const cols = (...labels: string[]) => labels.map((label) => ({ label, typeId: null }));

describe('tree view (D)', () => {
  it('names plain sibling leaves once with a small heading', () => {
    tree({
      columns: cols('Unit', 'Phone'),
      rows: [
        ['ACU-01', 'Phone A'],
        ['ACU-01', 'Phone B'],
      ],
    });
    const list = within(screen.getByRole('list', { name: 'Devices' }));
    expect(list.getAllByText('Phone')).toHaveLength(1);
    expect(list.getByText('Phone A')).toBeInTheDocument();
  });

  it('does not repeat a heading above siblings that name themselves', () => {
    tree({
      columns: cols('Unit', 'Phone', 'App'),
      rows: [
        ['ACU-01', 'Phone A', '1.0.0'],
        ['ACU-01', 'Phone A', '1.1.0'],
        ['ACU-01', 'Phone B', '1.0.0'],
        ['ACU-01', 'Phone B', '1.1.0'],
      ],
    });
    // Each phone has two apps under it and so carries its own "Phone" label: two, not three.
    expect(
      within(screen.getByRole('list', { name: 'Devices' })).getAllByText('Phone'),
    ).toHaveLength(2);
  });

  it('leaves out empty cells instead of showing blank lines', () => {
    tree({
      columns: cols('Unit', 'Platform', 'Phone'),
      rows: [
        ['ACU-01', '', ''],
        ['ACU-01', 'Android', 'Phone A'],
      ],
    });
    const list = within(screen.getByRole('list', { name: 'Devices' }));
    expect(list.getAllByText('Platform')).toHaveLength(1);
    expect(list.queryByText('—')).not.toBeInTheDocument();
  });
});

describe('summaryText', () => {
  it('counts units, groups and combinations with plurals', () => {
    const table: DeviceTable = {
      columns: cols('Unit', 'Phone'),
      rows: [
        ['ACU-01', 'Phone A'],
        ['ACU-02', 'Phone A'],
      ],
    };
    expect(summaryText(table, EMPTY_LIBRARY)).toBe('2 combinations');
    expect(summaryText({ columns: table.columns, rows: [table.rows[0]!] }, EMPTY_LIBRARY)).toBe(
      '1 combination',
    );
  });
});
