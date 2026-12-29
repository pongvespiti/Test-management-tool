import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { StepResultButtons } from './step-result-buttons';

describe('StepResultButtons', () => {
  it('keeps full contrast for a step that is not current (no opacity, dashed frame instead)', () => {
    render(<StepResultButtons stepNumber={2} value="untested" muted onPick={jest.fn()} />);
    const group = screen.getByRole('group', { name: 'Result of step 2' });
    expect(group).toHaveClass('border-dashed');
    expect(group.className).not.toMatch(/opacity/);
  });

  it('uses theme tokens for the button text', () => {
    render(<StepResultButtons stepNumber={1} value="untested" muted={false} onPick={jest.fn()} />);
    expect(screen.getByRole('button', { name: /OK/ })).toHaveClass('text-success');
    expect(screen.getByRole('button', { name: /NG/ })).toHaveClass('text-destructive');
    expect(screen.getByRole('button', { name: /Blocked/ })).toHaveClass('text-warning');
  });

  it('keeps a result name on one line where the name is shown', () => {
    render(<StepResultButtons stepNumber={1} value="untested" muted={false} onPick={jest.fn()} />);
    // `not-sr-only` resets white-space, so each shown state sets it again.
    expect(screen.getByText('Blocked')).toHaveClass(
      'max-md:whitespace-nowrap',
      '@[40rem]:whitespace-nowrap',
    );
  });
});
