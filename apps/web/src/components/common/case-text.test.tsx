import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CaseText } from './case-text';
import { MultilineText } from './multiline-text';

describe('CaseText', () => {
  it('draws links that open in a new tab and a check list that can be ticked', async () => {
    render(<CaseText value={'Spec https://example.test/spec\n- door closed\n- lamp on'} />);
    const link = screen.getByRole('link', { name: 'https://example.test/spec' });
    expect(link).toHaveAttribute('href', 'https://example.test/spec');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const door = screen.getByRole('checkbox', { name: 'door closed' });
    expect(door).not.toBeChecked();
    await userEvent.click(door);
    expect(door).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'lamp on' })).not.toBeChecked();
  });

  it('shows markup typed in the text as text', () => {
    const { container } = render(<CaseText value={'<b>bold</b>'} />);
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('<b>bold</b>')).toBeInTheDocument();
  });
});

describe('MultilineText', () => {
  it('stays plain unless rich is asked for', () => {
    const { rerender } = render(<MultilineText value="- a https://example.test" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    rerender(<MultilineText value="- a https://example.test" rich />);
    expect(screen.getByRole('link')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  it('shows the empty text', () => {
    render(<MultilineText value={null} empty="none" rich />);
    expect(screen.getByText('none')).toBeInTheDocument();
  });
});
