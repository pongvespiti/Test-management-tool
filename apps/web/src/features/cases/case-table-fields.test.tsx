import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { CaseTable } from './case-table';
import { makeCase } from './test-utils';

const fields = [{ key: 'mode', label: 'Operating mode', type: 'text' as const, showInTable: true }];
const shown = ['id', 'title', 'field:mode'];

/** Gives the table and its box a width, which jsdom has not. */
function mockWidths(table: number, box: number) {
  jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.tagName === 'TABLE') return table;
    return this.dataset.slot === 'table-container' ? box : 0;
  });
}

const desktop = (matches: boolean) =>
  jest.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );

const renderTable = (columns: readonly string[] = shown) =>
  renderWithProviders(
    <CaseTable
      cases={[makeCase({ custom: { mode: 'Cooling with a long value' } })]}
      fields={fields}
      shown={columns}
      pinned={['id']}
      showSection={false}
      activeId={null}
      onOpen={() => undefined}
    />,
  );

describe('Custom fields of the case list', () => {
  beforeEach(() => {
    desktop(true);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('are columns while the table fits its box', () => {
    mockWidths(600, 600);
    renderTable();
    expect(screen.getByRole('columnheader', { name: 'Operating mode' })).toBeInTheDocument();
  });

  it('get a line of their own across the row when columns would make the list scroll sideways', () => {
    mockWidths(800, 600);
    renderTable();
    expect(screen.queryByRole('columnheader', { name: 'Operating mode' })).not.toBeInTheDocument();
    const [, line] = within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row');
    expect(line).toHaveTextContent('Operating mode:Cooling with a long value');
    // Beside the ID, which spans both rows, over every other column.
    expect(within(line!).getByRole('cell')).toHaveAttribute('colspan', '1');
    expect(screen.getByRole('cell', { name: /UOT-001/ })).toHaveAttribute('rowspan', '2');
  });

  it('go back to columns only with room to spare, so that they cannot flip back and forth', () => {
    const resized: (() => void)[] = [];
    const real = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: ResizeObserverCallback) {
        resized.push(() => callback([], this as unknown as ResizeObserver));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    const resize = (box: number) => {
      jest.restoreAllMocks();
      desktop(true);
      mockWidths(800, box);
      act(() => resized.forEach((run) => run()));
    };
    mockWidths(800, 600);
    renderTable();
    const column = () => screen.queryByRole('columnheader', { name: 'Operating mode' });
    resize(810);
    expect(column()).not.toBeInTheDocument();
    resize(816);
    expect(column()).toBeInTheDocument();
    globalThis.ResizeObserver = real;
  });

  it('are left out of both places when the column is hidden', () => {
    mockWidths(800, 600);
    renderTable(['id', 'title']);
    expect(screen.queryByText('Cooling with a long value')).not.toBeInTheDocument();
  });

  it('stay columns on a narrow screen, which scrolls sideways', () => {
    jest.restoreAllMocks();
    desktop(false);
    mockWidths(800, 340);
    renderTable();
    expect(screen.getByRole('columnheader', { name: 'Operating mode' })).toBeInTheDocument();
  });
});
