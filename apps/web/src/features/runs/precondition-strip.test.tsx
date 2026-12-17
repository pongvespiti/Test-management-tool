import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { PreconditionStrip } from './precondition-strip';
import { casePath } from './case-header';
import { makeRun, makeRunCase } from './test-fixtures';

describe('PreconditionStrip', () => {
  it('shows the text with a label and keeps room for an aside', () => {
    render(<PreconditionStrip precondition="Unit installed" aside={<span>pictures</span>} />);
    expect(screen.getByText('Precondition')).toBeInTheDocument();
    expect(screen.getByText('Unit installed')).toBeInTheDocument();
    expect(screen.getByText('pictures')).toBeInTheDocument();
  });

  it('is not drawn without a text and an aside, and is drawn for an aside alone', () => {
    const { container, rerender } = render(<PreconditionStrip precondition={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PreconditionStrip precondition={null} aside={<span>pictures</span>} />);
    expect(screen.getByText('pictures')).toBeInTheDocument();
  });
});

describe('casePath', () => {
  it('starts with the suite name and follows the section path', () => {
    const run = makeRun();
    expect(casePath(makeRunCase({ sectionPath: ['Network', 'Wi-Fi'] }), run)).toBe(
      'Unit operation test › Network › Wi-Fi',
    );
    expect(casePath(makeRunCase({ sectionPath: [] }), run)).toBe('Unit operation test');
  });
});
