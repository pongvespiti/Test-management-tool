import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { groupBySection } from './run-cases';
import { RunCaseList, type ListSelection } from './run-case-list';
import { wideScreen } from './run-test-setup';
import { bob, makeRunCase } from './test-fixtures';

const cases = [
  makeRunCase({
    id: 101,
    displayId: 'UOT-001',
    code: '1-1',
    title: 'Power on the unit',
    priority: 'high',
    assignee: bob,
    status: 'ok',
    defectCount: 2,
  }),
  makeRunCase({
    id: 102,
    displayId: 'UOT-002',
    code: null,
    title: 'Fan speed',
    sectionPath: ['Power'],
    status: 'untested',
  }),
  makeRunCase({
    id: 103,
    displayId: 'UOT-003',
    code: '2-1',
    title: 'Wi-Fi pairing',
    sectionPath: ['Network', 'Wi-Fi'],
    status: 'ng',
  }),
];

function selection(overrides: Partial<ListSelection> = {}): ListSelection {
  return {
    ids: new Set<number>(),
    toggle: jest.fn(),
    setMany: jest.fn(),
    allIds: cases.map((c) => c.id),
    ...overrides,
  };
}

function renderList(selectionProp?: ListSelection, onOpen = jest.fn<(id: number) => void>()) {
  const view = renderWithProviders(
    <RunCaseList
      groups={groupBySection(cases)}
      collapsed={new Set()}
      onToggleGroup={() => undefined}
      onCollapseAll={() => undefined}
      activeId={null}
      onOpen={onOpen}
      selection={selectionProp}
      draftIds={new Set([103])}
      scrollRequest={{ id: null, mode: 'center' }}
    />,
  );
  return { ...view, onOpen };
}

/** Names of the column headers (the section headers are `colgroup` headers, not columns). */
const headerNames = () =>
  within(screen.getAllByRole('row')[0]!)
    .getAllByRole('columnheader')
    .map((th) => th.textContent?.trim() ?? '');

describe('RunCaseList', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows only the ID, title, defects and result columns', () => {
    renderList();
    const names = headerNames();
    expect(names).toEqual(['ID', 'Title', 'Defects', 'Result']);
    expect(screen.queryByRole('columnheader', { name: 'Priority' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Assignee' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('puts the ID alone in its cell: no code, priority or assignee in the row', () => {
    renderList();
    const row = screen.getByRole('row', { name: /UOT-001/ });
    const cells = within(row).getAllByRole('cell');
    expect(cells).toHaveLength(4);
    expect(cells[0]).toHaveTextContent(/^UOT-001$/);
    expect(cells[1]).toHaveTextContent('Power on the unit');
    expect(within(row).queryByText('1-1')).not.toBeInTheDocument();
    expect(within(row).queryByText('Bob Lead')).not.toBeInTheDocument();
    expect(within(row).queryByText('—')).not.toBeInTheDocument();
    expect(within(row).queryByText(/high/i)).not.toBeInTheDocument();
  });

  it('shows the defect count only for cases that have defects', () => {
    renderList();
    const withDefects = screen.getByRole('row', { name: /UOT-001/ });
    expect(within(withDefects).getByText('linked defects')).toBeInTheDocument();
    expect(within(withDefects).getByText('2')).toBeInTheDocument();
    const without = screen.getByRole('row', { name: /UOT-002/ });
    expect(within(without).queryByText('linked defects')).not.toBeInTheDocument();
  });

  it('shows the result of every case and a dot for unsaved changes', () => {
    renderList();
    const row = screen.getByRole('row', { name: /UOT-003/ });
    expect(within(row).getByText('Unsaved changes')).toBeInTheDocument();
    expect(
      within(screen.getByRole('row', { name: /UOT-001/ })).queryByText('Unsaved changes'),
    ).not.toBeInTheDocument();
  });

  it('adds a checkbox column when the list is selectable', () => {
    const sel = selection({ ids: new Set([102]) });
    renderList(sel);
    expect(headerNames()).toEqual(['', 'ID', 'Title', 'Defects', 'Result']);
    const row = screen.getByRole('row', { name: /UOT-002/ });
    expect(within(row).getAllByRole('cell')).toHaveLength(5);
    expect(within(row).getByRole('checkbox', { name: 'Select UOT-002' })).toBeChecked();
    expect(
      within(screen.getByRole('row', { name: /UOT-001/ })).getByRole('checkbox'),
    ).not.toBeChecked();
    fireEvent.click(within(screen.getByRole('row', { name: /UOT-001/ })).getByRole('checkbox'), {
      shiftKey: true,
    });
    expect(sel.toggle).toHaveBeenCalledWith(101, true);
  });

  it('keeps the section headers with their case counts and spans the narrower table', () => {
    renderList(selection());
    expect(screen.getByRole('button', { name: 'Power 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Network › Wi-Fi 1' })).toBeInTheDocument();
    const header = screen.getByRole('button', { name: 'Power 2' }).closest('th');
    expect(header).toHaveAttribute('colspan', '5');
  });

  it('opens a case when its row is clicked', async () => {
    const { user, onOpen } = renderList();
    await user.click(screen.getByRole('row', { name: /UOT-003/ }));
    expect(onOpen).toHaveBeenCalledWith(103);
  });

  it('uses theme tokens for its surfaces and borders, not fixed colours', () => {
    const { container } = renderList(selection());
    const row = screen.getByRole('row', { name: /UOT-001/ });
    expect(row).toHaveClass('bg-card', 'hover:bg-muted', 'aria-selected:bg-accent');
    const html = container.innerHTML;
    expect(html).not.toMatch(/bg-white|#[0-9a-fA-F]{3,6}/);
  });
});
