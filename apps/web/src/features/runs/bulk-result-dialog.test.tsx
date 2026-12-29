import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RunCaseStatus } from '@tmt/shared';
import { BulkResultDialog, type BulkChoice } from './bulk-result-dialog';

const cases = (...groups: [number, RunCaseStatus][]) =>
  groups.flatMap(([n, status]) => Array.from({ length: n }, () => ({ status })));

function open(list: { status: RunCaseStatus }[], queued = 0) {
  const onSubmit = jest.fn<(choice: BulkChoice) => void>();
  render(
    <BulkResultDialog
      cases={list}
      queued={queued}
      pending={false}
      onSubmit={onSubmit}
      onClose={() => undefined}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe('BulkResultDialog', () => {
  it('starts on the untested cases only and says how many', async () => {
    const { user, onSubmit } = open(cases([47, 'untested'], [3, 'ng']));
    expect(screen.getByRole('radio', { name: 'Only the 47 cases not tested yet' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'OK' }));
    await user.click(screen.getByRole('button', { name: 'Set 47 cases to OK' }));
    expect(onSubmit).toHaveBeenCalledWith({ status: 'ok', scope: 'untested', actualResult: '' });
  });

  it('has no choice when every selected case is untested', () => {
    open(cases([2, 'untested']));
    expect(screen.getByText('All selected cases are untested.')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('makes replacing a choice of the person when none is untested', async () => {
    const { user, onSubmit } = open(cases([2, 'ok']));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    const replace = screen.getByRole('radio', { name: 'Replace the results of all 2 cases' });
    expect(replace).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Set result' })).toBeDisabled();
    await user.click(replace);
    await user.click(screen.getByRole('button', { name: 'Set 2 cases to OK' }));
    expect(onSubmit).toHaveBeenCalledWith({ status: 'ok', scope: 'all', actualResult: '' });
  });

  it('asks for a text before NG and puts the cursor there', async () => {
    const { user, onSubmit } = open(cases([1, 'untested']));
    await user.click(screen.getByRole('button', { name: 'NG' }));
    await user.click(screen.getByRole('button', { name: 'Set 1 case to NG' }));
    expect(onSubmit).not.toHaveBeenCalled();
    const text = screen.getByLabelText('Actual result (the same for every case)');
    expect(text).toHaveFocus();
    await user.type(text, 'No power');
    await user.click(screen.getByRole('button', { name: 'Set 1 case to NG' }));
    expect(onSubmit).toHaveBeenCalledWith({
      status: 'ng',
      scope: 'untested',
      actualResult: 'No power',
    });
  });

  it('says how many cases are left out because a result waits here', () => {
    open(cases([2, 'untested']), 1);
    expect(screen.getByText(/1 case left out/)).toBeInTheDocument();
  });
});
