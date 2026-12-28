import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { ComboboxSelect } from './combobox-select';

describe('ComboboxSelect with a search on the server', () => {
  it('forgets the search when it closes without a choice: the box is empty again too', async () => {
    const onSearch = jest.fn();
    const { user } = renderWithProviders(
      <ComboboxSelect
        aria-label="Run"
        options={[{ value: '1', label: 'RUN-1' }]}
        value={null}
        onChange={() => undefined}
        onSearch={onSearch}
      />,
    );
    await user.click(screen.getByRole('combobox', { name: 'Run' }));
    await user.type(screen.getByPlaceholderText('Search…'), '9');
    expect(onSearch).toHaveBeenLastCalledWith('9');
    await user.keyboard('{Escape}');
    expect(onSearch).toHaveBeenLastCalledWith('');
  });
});
