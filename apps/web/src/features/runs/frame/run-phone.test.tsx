import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { urlParams } from '../../cases/test-utils';
import { panelTab, phoneScreen, rc2, rc4, renderRun, savedRow } from '../run-test-setup';

const bar = () => document.querySelector<HTMLElement>('[data-run-bar]')!;
const head = () => document.querySelector<HTMLElement>('[data-phone-head]')!;
const list = () => screen.getByRole('tablist', { name: 'Run panel' }).parentElement!;
const open = (name = 'Fan speed') => screen.findByRole('heading', { name });

beforeEach(() => phoneScreen());
afterEach(() => {
  jest.restoreAllMocks();
});

describe('the run page on a phone', () => {
  it('shows one case, with the bar in the page and no drawer', async () => {
    renderRun();
    await open();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('[data-run-frame]')).toContainElement(bar());
    expect(list()).toHaveAttribute('inert');
    expect(within(head()).getByText('KR_01')).toBeInTheDocument();
  });

  it('opens the case list over the case and closes it on a choice', async () => {
    const { user, sync } = renderRun();
    await open();
    await user.click(within(head()).getByRole('button', { name: 'Case list' }));
    expect(list()).not.toHaveAttribute('inert');
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    await user.click(screen.getByText('Wi-Fi pairing'));
    sync();
    expect(urlParams().case).toBe('103');
    expect(list()).toHaveAttribute('inert');
    await user.click(within(head()).getByRole('button', { name: 'Case list' }));
    await user.click(screen.getByRole('button', { name: 'Close panel' }));
    expect(list()).toHaveAttribute('inert');
  });

  it('goes from another tab of the panel to the list', async () => {
    const { user } = renderRun();
    await open();
    await user.click(within(head()).getByRole('button', { name: /more values/ }));
    expect(list()).not.toHaveAttribute('inert');
    await user.click(panelTab(/^Cases/));
    expect(list()).not.toHaveAttribute('inert');
    expect(panelTab(/^Cases/)).toHaveAttribute('aria-selected', 'true');
  });

  it('has the three daily results and the others in one menu, and saves', async () => {
    const { user, api } = renderRun('/projects/3/runs/7?case=102', {
      handlers: { 'PUT /projects/3/run-cases/102/result': savedRow(rc2) },
    });
    await open();
    const group = within(bar()).getByRole('group', { name: 'Result' });
    expect(within(group).getAllByRole('button')).toHaveLength(3);
    await user.click(within(bar()).getByRole('button', { name: 'Other results' }));
    await user.click(await screen.findByRole('menuitem', { name: 'N/A' }));
    expect(within(bar()).getByRole('button', { name: 'N/A' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(bar()).getByRole('button', { name: /^Save & next/ }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
      status: 'na',
    });
  });

  it('makes a tapped step the current one', async () => {
    renderRun('/projects/3/runs/7?case=104');
    await open(rc4.title);
    const step = (n: number) => document.querySelector(`[data-step-row="${n}"]`)!;
    expect(step(0)).toHaveAttribute('aria-current', 'step');
    fireEvent.click(step(1).querySelector('td')!);
    expect(step(1)).toHaveAttribute('aria-current', 'step');
  });

  it('leaves editing the run, Add cases and JUnit to a computer, and says so', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102', { role: 'lead' });
    await open();
    expect(screen.queryByRole('button', { name: 'Edit test run' })).not.toBeInTheDocument();
    await user.click(within(head()).getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('dialog');
    expect(menu).toHaveTextContent('are done on a computer');
    expect(within(menu).getByRole('button', { name: 'Re-run…' })).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: /Add cases/ })).not.toBeInTheDocument();
  });
});
