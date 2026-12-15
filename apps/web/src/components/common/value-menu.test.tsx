import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chipText, ValueMenu } from './value-menu';

const OPTIONS = [
  { value: 'a', label: 'Alpha', count: 3 },
  { value: 'b', label: 'Beta', count: 0 },
];

describe('ValueMenu', () => {
  it('ticks values, shows counts and clears', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    render(<ValueMenu name="Topic" options={OPTIONS} selected={['a']} onChange={onChange} />);
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Beta/ }));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);
    await user.click(screen.getByRole('checkbox', { name: /Alpha/ }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('keeps one value in single mode and searches long lists', async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    render(
      <ValueMenu
        name="Topic"
        single
        searchFrom={2}
        options={OPTIONS}
        selected={['a']}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('checkbox', { name: /Beta/ }));
    expect(onChange).toHaveBeenLastCalledWith(['b']);
    await user.type(screen.getByRole('textbox', { name: 'Search topic' }), 'alp');
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();
  });

  it('writes chip text as the first value and +N', () => {
    expect(chipText([])).toBeNull();
    expect(chipText(['One'])).toBe('One');
    expect(chipText(['One', 'Two', 'Three'])).toBe('One, +2');
  });
});
