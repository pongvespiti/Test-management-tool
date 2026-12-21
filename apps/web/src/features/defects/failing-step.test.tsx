import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { hasFailingStep, markFailedLine, parseStepText } from './failing-step';
import { FailingStepText } from './failing-step-text';

const TEXT =
  'Precondition:\nUnit is installed\n\n1. Open the app\n→ 2. Look at the card  [FAILED]\n3. Done';

describe('parseStepText', () => {
  it('finds the marked line and strips the marker', () => {
    const lines = parseStepText(TEXT);
    expect(lines.filter((l) => l.failed)).toEqual([{ text: '2. Look at the card', failed: true }]);
    expect(lines[1]).toEqual({ text: 'Unit is installed', failed: false });
  });
  it('round-trips markFailedLine and survives an edited line', () => {
    expect(parseStepText(markFailedLine('2. Go'))).toEqual([{ text: '2. Go', failed: true }]);
    expect(parseStepText('2. Go edited [FAILED]')[0]).toEqual({
      text: '2. Go edited',
      failed: true,
    });
  });
  it('handles several marked lines and none', () => {
    expect(parseStepText('a [FAILED]\nb [FAILED]').every((l) => l.failed)).toBe(true);
    expect(hasFailingStep('1. a\n2. b')).toBe(false);
    expect(hasFailingStep(TEXT)).toBe(true);
  });
});

describe('FailingStepText', () => {
  it('highlights the failing line with a chip and hides the marker', () => {
    const { container } = render(<FailingStepText text={TEXT} />);
    expect(screen.getByText('Failed here')).toBeInTheDocument();
    expect(container.textContent).not.toContain('[FAILED]');
    const failed = container.querySelector('[data-failed="true"]')!;
    expect(failed.textContent).toContain('2. Look at the card');
    expect(failed.className).toContain('border-destructive');
    expect(container.querySelectorAll('[data-failed="true"]')).toHaveLength(1);
  });
  it('shows no chip when nothing is marked', () => {
    render(<FailingStepText text={'1. a\n2. b'} />);
    expect(screen.queryByText('Failed here')).not.toBeInTheDocument();
  });
});
