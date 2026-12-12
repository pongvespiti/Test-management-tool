import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { CellValue } from './device-table-format';
import { SuggestInput } from './device-suggest-input';

const SUGGESTIONS = [
  { value: 'Tablet B', parent: 'Android', detail: 'OS 15 · 1600 × 2560' },
  { value: 'Phone A', parent: 'Android', detail: 'OS 16' },
];

function Harness() {
  const [value, setValue] = useState('');
  return (
    <>
      <SuggestInput
        aria-label="Mobile"
        maxLength={50}
        value={value}
        suggestions={SUGGESTIONS}
        onChange={setValue}
      />
      <output>{value}</output>
    </>
  );
}

describe('SuggestInput', () => {
  it('shows the library values with their details and keeps what was typed', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('combobox', { name: 'Mobile' }));
    expect(await screen.findByText('From library · Android')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Tablet B · OS 15/ })).toBeInTheDocument();

    await user.type(screen.getByRole('combobox', { name: 'Mobile' }), 'Tab');
    expect(screen.queryByRole('option', { name: /Phone A/ })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Use “Tab” (typed)' })).toBeInTheDocument();
  });

  it('picks with the mouse and with Enter', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Mobile' });
    await user.click(input);
    await user.click(await screen.findByRole('option', { name: /Phone A/ }));
    expect(screen.getByRole('status')).toHaveTextContent('Phone A');

    await user.clear(input);
    await user.type(input, 'Tab{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Tablet B');
  });
});

describe('CellValue', () => {
  it('puts versions and resolutions in the monospace style and spaces the ×', () => {
    const { container } = render(
      <>
        <CellValue value="1.2.3" />
        <CellValue value="3.1.0 → 3.2.0" />
        <CellValue value="500x837" />
        <CellValue value="iPhone 17" hint="iOS" />
      </>,
    );
    expect(container.querySelectorAll('.font-mono')).toHaveLength(4);
    expect(container).toHaveTextContent('500 × 837');
    expect(container).toHaveTextContent('iPhone 17iOS');
  });
});
