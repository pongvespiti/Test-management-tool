import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { urlParams } from '../cases/test-utils';
import { rc2, rc4, renderRun, savedRow, wideScreen } from './run-test-setup';

const PUT_102 = '/projects/3/run-cases/102/result';
const PUT_104 = '/projects/3/run-cases/104/result';
const open = (caseId: number) =>
  renderRun(`/projects/3/runs/7?case=${caseId}`, {
    handlers: { [`PUT ${PUT_102}`]: savedRow(rc2), [`PUT ${PUT_104}`]: savedRow(rc4) },
  });
const step = (n: number) => screen.getByRole('row', { name: `Step ${n}` });

describe('the suggested result and Enter without a result', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('writes the suggestion in the save button and saves it with Enter', async () => {
    const { user, api } = open(104);
    await screen.findByRole('heading', { name: 'Timer schedule' });
    await user.click(screen.getByRole('button', { name: /Mark all OK/ }));
    const save = screen.getByRole('button', { name: /Save as OK and next/ });
    await user.click(save);
    await waitFor(() => expect(api.find('PUT', PUT_104)).toHaveLength(1));
    expect(api.find('PUT', PUT_104)[0]!.body).toMatchObject({ status: 'ok' });
  });

  it('stays and says so without a result; J skips', async () => {
    const { user, api } = open(102);
    await screen.findByRole('heading', { name: 'Fan speed' });
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose a result first, or press J to skip',
    );
    await user.click(screen.getByRole('button', { name: 'Save & next' }));
    expect(urlParams().case).toBe('102');
    expect(api.find('PUT', PUT_102)).toHaveLength(0);
    await user.keyboard('o');
    expect(screen.queryByText('Choose a result first, or press J to skip')).not.toBeInTheDocument();
    await user.keyboard('j');
    expect(urlParams().case).toBe('103');
  });

  it('suggests NG at once and says which steps are open; a chosen result wins', async () => {
    const { user } = open(104);
    await screen.findByRole('heading', { name: 'Timer schedule' });
    await user.click(within(step(1)).getByRole('button', { name: 'NG' }));
    expect(screen.getByText('1 step not judged yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save as NG and next/ })).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('group', { name: 'Result' })).getByRole('button', { name: 'OK' }),
    );
    expect(screen.getByText('Step 1 is NG but the case result is OK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & next' })).toBeInTheDocument();
  });

  it('keeps the case untested with a plain Save of judged steps', async () => {
    const { user, api } = open(104);
    await screen.findByRole('heading', { name: 'Timer schedule' });
    await user.click(screen.getByRole('button', { name: /Mark all OK/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.find('PUT', PUT_104)).toHaveLength(1));
    expect(api.find('PUT', PUT_104)[0]!.body).toMatchObject({ status: 'untested' });
  });
});
