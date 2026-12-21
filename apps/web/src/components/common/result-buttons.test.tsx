import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { ResultButtons } from './result-buttons';

describe('ResultButtons fill layout', () => {
  it('renders one equal-width row in the given order', () => {
    render(
      <ResultButtons
        value={null}
        onChange={jest.fn()}
        fill
        statuses={['ok', 'ok_cond', 'ng', 'blocked', 'nt', 'na']}
      />,
    );
    const group = screen.getByRole('group', { name: 'Result' });
    expect(group).toHaveClass('grid', 'grid-cols-6');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'OK',
      'OK w/ cond.',
      'NG',
      'Blocked',
      'N/T',
      'N/A',
    ]);
  });
});
