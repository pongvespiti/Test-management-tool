import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PagingFooter, pageSizeOf } from './paging-footer';

describe('PagingFooter', () => {
  it('shows the rows on the page and moves between pages', async () => {
    const onPage = jest.fn();
    const user = userEvent.setup();
    render(
      <PagingFooter
        page={2}
        pageSize={25}
        total={64}
        noun="test run"
        sizes={[25, 50]}
        onPage={onPage}
        onPageSize={jest.fn()}
      />,
    );
    expect(screen.getByText('26–50 of 64 test runs')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPage).toHaveBeenLastCalledWith(3);
    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(onPage).toHaveBeenLastCalledWith(1);
    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveTextContent('25');
  });

  it('uses the page size of the address only when the server offers it', () => {
    expect(pageSizeOf(50, [25, 50], 25)).toBe(50);
    expect(pageSizeOf(40, [25, 50], 25)).toBe(25);
    expect(pageSizeOf(null, [25, 50], 25)).toBe(25);
  });
});
