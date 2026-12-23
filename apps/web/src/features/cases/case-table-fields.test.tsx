import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { TestCaseDTO } from '@tmt/shared';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ViewOptionsMenu } from '@/components/common/view-options-menu';
import { renderWithProviders } from '@/test/render';
import { useCaseColumns } from './case-columns';
import { CaseTable } from './case-table';
import { makeCase } from './test-utils';

const fields = [{ key: 'mode', label: 'Operating mode', type: 'text' as const, showInTable: true }];
const WIDTHS_KEY = 'tmt:casesColumnWidths';
/** ID with a code 92, priority 36, title 180, type 76, owner 120, status 76, field 88, updated 90. */
const NEEDS = 758;

/** The width of the table's box, which jsdom has not. */
let box = NEEDS;
let statusBadge = 0;
let typeBadge = 0;
const resized = new Set<() => void>();
function resizeBox(width: number) {
  box = width;
  act(() => resized.forEach((run) => run()));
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

function List({ testCase, onSort }: { testCase: TestCaseDTO; onSort: () => void }) {
  const { layout, menu } = useCaseColumns(fields, { cases: [testCase], selectable: false });
  return (
    <>
      <ViewOptionsMenu {...menu} />
      <CaseTable
        cases={[testCase]}
        fields={fields}
        layout={layout}
        showSection={false}
        activeId={null}
        onOpen={() => undefined}
        onSort={onSort}
      />
    </>
  );
}

const onSort = jest.fn();
const renderList = (over: Partial<TestCaseDTO> = {}) =>
  renderWithProviders(
    <List
      testCase={makeCase({ custom: { mode: 'Cooling with a long value' }, ...over })}
      onSort={onSort}
    />,
  );

const fieldColumn = () => screen.queryByRole('columnheader', { name: 'Operating mode' });
const headings = () =>
  screen.getAllByRole('columnheader').map((th) => th.getAttribute('aria-label'));
const rows = () => within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row');
const handle = (name: string) => screen.getByRole('separator', { name: `Width of column ${name}` });
const col = (id: string) => document.querySelector<HTMLElement>(`col[data-column="${id}"]`)!;
const saved = () => JSON.parse(window.localStorage.getItem(WIDTHS_KEY) ?? 'null') as unknown;
const save = (widths: unknown) =>
  window.localStorage.setItem(
    WIDTHS_KEY,
    typeof widths === 'string' ? widths : JSON.stringify(widths),
  );

const realObserver = globalThis.ResizeObserver;

beforeEach(() => {
  window.localStorage.clear();
  onSort.mockClear();
  desktop(true);
  box = NEEDS;
  statusBadge = 0;
  typeBadge = 0;
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    if (this.getAttribute('data-slot') === 'table-container') return new DOMRect(0, 0, box, 0);
    const badges: Record<string, number> = { status: statusBadge, type: typeBadge };
    return new DOMRect(0, 0, badges[this.getAttribute('data-natural') ?? ''] ?? 0, 0);
  });
  Element.prototype.setPointerCapture = () => undefined;
  globalThis.ResizeObserver = class {
    run: () => void;
    constructor(callback: ResizeObserverCallback) {
      this.run = () => callback([], this as unknown as ResizeObserver);
      resized.add(this.run);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      resized.delete(this.run);
    }
  };
});
afterEach(() => {
  globalThis.ResizeObserver = realObserver;
  jest.restoreAllMocks();
});

describe('Custom fields of the case list', () => {
  it('are columns while their floors fit the box', () => {
    renderList();
    expect(fieldColumn()).toBeInTheDocument();
    expect(col('field:mode')).toHaveStyle({ width: '88px' });
  });

  it('go under the title when the columns do not fit, from the title to the end of the row', () => {
    box = NEEDS - 1;
    renderList();
    expect(headings()).toEqual(['ID', 'Priority', 'Title', 'Status', 'Owner', 'Updated']);
    const [first, line] = rows();
    expect(line).toHaveTextContent('Operating mode:Cooling with a long value');
    // Title, status, owner, updated and the filler; ID and priority reach over both rows.
    expect(within(line!).getByRole('cell')).toHaveAttribute('colspan', '5');
    expect(
      within(first!)
        .getAllByRole('cell')
        .map((c) => c.getAttribute('rowspan')),
    ).toEqual(['2', '2', null, null, null, null]);
    expect(first).toHaveAttribute('tabindex', '0');
    expect(line).not.toHaveAttribute('tabindex');
  });

  it('show the type beside the tags only when it is not Normal and not hidden', () => {
    box = NEEDS - 1;
    const { unmount } = renderList({ caseType: 'Normal' });
    expect(screen.queryByText('Normal')).not.toBeInTheDocument();
    unmount();
    const second = renderList({ caseType: 'Abnormal' });
    expect(screen.getByText('Abnormal')).toBeInTheDocument();
    second.unmount();
    window.localStorage.setItem('tmt:casesHiddenColumns', '["type"]');
    box -= 76; // the hidden column takes no room
    renderList({ caseType: 'Abnormal' });
    expect(fieldColumn()).not.toBeInTheDocument();
    expect(screen.queryByText('Abnormal')).not.toBeInTheDocument();
  });

  it('go back to columns only with room to spare, so that they cannot flip back and forth', () => {
    box = NEEDS - 1;
    renderList();
    resizeBox(NEEDS + 39);
    expect(fieldColumn()).not.toBeInTheDocument();
    resizeBox(NEEDS + 40);
    expect(fieldColumn()).toBeInTheDocument();
  });

  it('settle when only the columns make the page tall enough for a wide scrollbar', () => {
    box = NEEDS + 18;
    renderList();
    let turns = 0;
    // The browser: the scrollbar takes 20 px beside the columns and nothing beside the lines.
    for (; turns < 9; turns++) {
      const room = NEEDS + (fieldColumn() ? -2 : 18);
      if (room === box) break;
      resizeBox(room);
    }
    expect(turns).toBeLessThan(9);
    expect(fieldColumn()).not.toBeInTheDocument();
  });

  it('stay under the title when the type badge, gone from there, is what does not fit', () => {
    typeBadge = 64; // the column needs 80, 4 more than its floor
    box = NEEDS + 2;
    renderList({ caseType: 'Normal' });
    expect(fieldColumn()).not.toBeInTheDocument();
    resizeBox(NEEDS + 4 + 40);
    expect(fieldColumn()).toBeInTheDocument();
  });

  it('are left out of both places when the column is hidden', () => {
    box = 300;
    window.localStorage.setItem('tmt:casesHiddenColumns', '["field:mode"]');
    renderList();
    expect(screen.queryByText('Cooling with a long value')).not.toBeInTheDocument();
  });

  it('stay columns on a narrow screen, which has no handles and ignores saved widths', () => {
    desktop(false);
    box = 340;
    save({ title: 500 });
    renderList();
    expect(screen.getByRole('columnheader', { name: 'Operating mode' })).toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: /Width/ })).not.toBeInTheDocument();
    expect(document.querySelector('col')).toBeNull();
    expect(screen.getByText(makeCase().title)).toHaveClass('line-clamp-3');
  });

  it('cannot be pinned while they have no column of their own, nor can the type', async () => {
    box = NEEDS - 1;
    const { user } = renderList();
    await user.click(screen.getByRole('button', { name: 'View' }));
    const pins = within(screen.getByRole('group', { name: 'Pinned columns' }))
      .getAllByRole('menuitemcheckbox')
      .map((item) => item.textContent);
    expect(pins).toEqual(['ID', 'Priority', 'Title', 'Owner', 'Status', 'Updated']);
  });
});

/** jsdom has no `PointerEvent`: a mouse event of that name carries the position and the button. */
const pointer = (
  name: string,
  type: 'down' | 'move' | 'up' | 'cancel',
  init: MouseEventInit = {},
) => fireEvent(handle(name), new MouseEvent(`pointer${type}`, { bubbles: true, ...init }));
const drag = (name: string, dx: number) => {
  pointer(name, 'down', { button: 0, clientX: 100 });
  pointer(name, 'move', { clientX: 100 + dx });
};

describe('Column widths of the case list', () => {
  it('follow the pointer, move no other column and are kept at the end of the drag', () => {
    box = NEEDS + 60;
    renderList();
    const title = col('title').style.width;
    drag('Status', 40);
    expect(col('status')).toHaveStyle({ width: '116px' });
    expect(saved()).toBeNull();
    expect(fieldColumn()).toBeInTheDocument();
    pointer('Status', 'up');
    expect(saved()).toEqual({ status: 116 });
    expect(col('title').style.width).toBe(title);
    // The columns take more room than there is: decided when the drag ends.
    drag('Status', 40);
    expect(fieldColumn()).toBeInTheDocument();
    pointer('Status', 'up');
    expect(fieldColumn()).not.toBeInTheDocument();
    expect(onSort).not.toHaveBeenCalled();
  });

  it('keep the layout during a drag even when a scrollbar of the page takes room', () => {
    box = NEEDS + 10;
    renderList();
    const title = col('title').style.width;
    drag('Operating mode', -10);
    resizeBox(NEEDS - 5);
    expect(fieldColumn()).toBeInTheDocument();
    expect(col('title').style.width).toBe(title);
    pointer('Operating mode', 'cancel');
    expect(fieldColumn()).not.toBeInTheDocument();
  });

  it('do not change by a press, a right click or a drag that is broken off', () => {
    renderList();
    drag('Status', 0);
    pointer('Status', 'up');
    pointer('Status', 'down', { button: 2, clientX: 100 });
    pointer('Status', 'move', { clientX: 200 });
    drag('Status', 40);
    pointer('Status', 'cancel');
    expect(col('status')).toHaveStyle({ width: '76px' });
    expect(saved()).toBeNull();
  });

  it('change with the keyboard, and the fields wait until the focus leaves the handles', async () => {
    const { user } = renderList();
    act(() => handle('Operating mode').focus());
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');
    expect(saved()).toEqual({ 'field:mode': 104 });
    await user.keyboard('{Home}');
    expect(saved()).toEqual({ 'field:mode': 72 });
    await user.keyboard('{End}');
    resizeBox(NEEDS - 15);
    expect(handle('Operating mode')).toHaveFocus();
    expect(handle('Operating mode')).toHaveAttribute('aria-valuenow', '600');
    await user.tab();
    await user.tab();
    expect(fieldColumn()).not.toBeInTheDocument();
  });

  it('keep the layout when a drag follows the keyboard, until that drag ends', async () => {
    const { user } = renderList();
    act(() => handle('Operating mode').focus());
    await user.keyboard('{End}');
    resizeBox(NEEDS - 15);
    const title = col('title').style.width;
    drag('Status', 40);
    expect(col('title').style.width).toBe(title);
    expect(fieldColumn()).toBeInTheDocument();
    pointer('Status', 'up');
    expect(fieldColumn()).not.toBeInTheDocument();
  });

  it('go back to automatic with a double click, and all of them with Reset to default', async () => {
    save({ status: 120, 'field:other': 200 });
    const { user } = renderList();
    fireEvent.doubleClick(handle('Status'));
    expect(col('status')).toHaveStyle({ width: '76px' });
    expect(saved()).toEqual({ 'field:other': 200 });
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Reset to default' }));
    expect(saved()).toBeNull();
  });

  it('show the whole title once it has a width of its own', () => {
    renderList();
    const title = screen.getByText(makeCase().title);
    expect(title).toHaveClass('line-clamp-3');
    drag('Title', 20);
    expect(title).not.toHaveClass('line-clamp-3');
    pointer('Title', 'up');
    expect(screen.getByText(makeCase().title)).not.toHaveClass('line-clamp-2', 'line-clamp-3');
  });

  it('measure a column that is shown again, so that its longest badge is not cut', async () => {
    statusBadge = 85;
    window.localStorage.setItem('tmt:casesHiddenColumns', '["status"]');
    const { user } = renderList();
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getAllByRole('menuitemcheckbox', { name: 'Status' })[0]!);
    expect(col('status')).toHaveStyle({ width: '101px' });
  });

  it('ignore a broken saved value and clamp one that is out of range', () => {
    save('{broken');
    const { unmount } = renderList();
    expect(col('id')).toHaveStyle({ width: '92px' });
    unmount();
    save({ id: 5, status: 'wide' });
    renderList();
    expect(col('id')).toHaveStyle({ width: '64px' });
    expect(col('status')).toHaveStyle({ width: '76px' });
  });
});
