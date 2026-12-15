import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { Table, TableBody } from '@/components/ui/table';
import { GroupHeaderRow } from './group-header-row';

const renderRow = (props: Partial<Parameters<typeof GroupHeaderRow>[0]> = {}) => {
  const onToggle = jest.fn();
  const view = renderWithProviders(
    <Table>
      <TableBody>
        <GroupHeaderRow name="Phone" count={3} open columns={5} onToggle={onToggle} {...props} />
      </TableBody>
    </Table>,
  );
  return { onToggle, ...view };
};

describe('GroupHeaderRow', () => {
  it('shows the name and the count and folds on a click of the row', async () => {
    const { user, onToggle } = renderRow();
    expect(screen.getByText('Phone')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    await user.click(screen.getByText('Phone'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('toggles once from the chevron and names it by state', async () => {
    const { user, onToggle } = renderRow({ open: false });
    await user.click(screen.getByRole('button', { name: 'Expand Phone' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('spans the table, or leaves the last cell for the aside', () => {
    const { container, rerender } = renderRow();
    expect(container.querySelectorAll('td')).toHaveLength(1);
    expect(container.querySelector('td')).toHaveAttribute('colspan', '5');
    rerender(
      <Table>
        <TableBody>
          <GroupHeaderRow
            name="v1"
            count={1}
            open
            columns={5}
            onToggle={() => {}}
            aside="Dec 2026"
          />
        </TableBody>
      </Table>,
    );
    expect(container.querySelectorAll('td')).toHaveLength(2);
    expect(screen.getByText('Dec 2026')).toBeInTheDocument();
  });
});
