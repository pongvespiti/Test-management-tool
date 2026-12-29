import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { renderRun, run as baseRun, wideScreen } from './run-test-setup';
import { alice, bob, makeDetail, makeRun, makeRunCase } from './test-fixtures';

const fieldDefs = [
  { key: 'fw', label: 'Firmware target', type: 'text' as const, showInTable: false },
  { key: 'cls', label: 'Priority class', type: 'text' as const, showInTable: false },
];

const suiteRun = (patch: Partial<RunDTO['suite']> = {}): RunDTO =>
  makeRun({ suite: { ...baseRun.suite, fieldDefs, ...patch } });

/** Opens one case of a run that holds only that case. */
function openCase(rc: RunCaseDTO, runDto: RunDTO, detail = {}) {
  return renderRun(`/projects/3/runs/7?case=${rc.id}`, {
    runDto,
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      [`GET /projects/3/run-cases/${rc.id}`]: makeDetail(rc, {
        caseCreatedBy: alice,
        caseOwner: alice,
        ...detail,
      }),
    },
  });
}

/** The info box item that holds `label`. */
const itemOf = (label: string) => screen.getByText(label).parentElement!;

const bare = (patch: Partial<RunCaseDTO> = {}) =>
  makeRunCase({ id: 105, displayId: 'UOT-005', title: 'Cold start', references: null, ...patch });

describe('Run case panel (normal view)', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the id, type, code, priority and "suite › section" above the title with the saved result', async () => {
    const rc = bare({
      code: '1-1',
      caseType: 'Boundary',
      priority: 'low',
      sectionPath: ['Network', 'Wi-Fi'],
      status: 'ng',
      actualResult: 'No pairing',
    });
    openCase(rc, suiteRun());
    const title = await screen.findByRole('heading', { name: 'Cold start' });
    const header = title.closest('header')!;
    expect(within(header).getByText('UOT-005')).toBeInTheDocument();
    expect(within(header).getByText('Boundary')).toBeInTheDocument();
    expect(within(header).getByText('1-1')).toBeInTheDocument();
    expect(within(header).getByText('Low')).toBeInTheDocument();
    expect(within(header).getByText('Unit operation test › Network › Wi-Fi')).toBeInTheDocument();
    expect(within(header).getByText('Saved result').parentElement).toHaveTextContent('NG');
    expect(within(header).getByRole('button', { name: 'Copy link to this case' })).toBeEnabled();
  });

  it('draws no code badge without a code and names just the suite for a case outside sections', async () => {
    openCase(bare({ code: null, sectionPath: [] }), suiteRun());
    const header = (await screen.findByRole('heading', { name: 'Cold start' })).closest('header')!;
    expect(within(header).getByText('Unit operation test')).toBeInTheDocument();
    expect(within(header).queryByText('1-1')).not.toBeInTheDocument();
    expect(within(header).getByText('Saved result').parentElement).toHaveTextContent('Untested');
  });

  it('puts assignee, author, estimate, last test and tags in one info box', async () => {
    const rc = bare({
      assignee: bob,
      estimateMinutes: 10,
      tags: ['auto-mode'],
      executedAt: '2026-11-01T02:00:00.000Z',
      executedBy: alice,
      status: 'ok',
    });
    openCase(rc, suiteRun(), { caseCreatedBy: alice });
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(itemOf('Assignee')).toHaveTextContent('Bob Lead');
    expect(await within(itemOf('Written by')).findByText('Alice Tester')).toBeInTheDocument();
    expect(itemOf('Estimate')).toHaveTextContent('10m');
    expect(itemOf('Last executed')).toHaveTextContent('Alice Tester');
    expect(itemOf('Assignee').parentElement).toContainElement(screen.getByText('auto-mode'));
    expect(itemOf('Assignee').parentElement).toBe(itemOf('Estimate').parentElement);
  });

  it('shows the run tester as the assignee of an unassigned case, and dashes for no estimate', async () => {
    openCase(bare({ assignee: null, estimateMinutes: null }), suiteRun());
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(screen.getByText('Assignee').parentElement).toHaveTextContent('Alice Tester');
    expect(screen.getByTitle('run tester')).toBeInTheDocument();
    expect(screen.getByText('Estimate').parentElement).toHaveTextContent('—');
    expect(screen.getByText('Last executed').parentElement).toHaveTextContent('—');
  });

  describe('More row', () => {
    it('is not drawn when the case has no owner of its own, references, custom fields or note', async () => {
      openCase(bare(), suiteRun());
      await screen.findByRole('heading', { name: 'Cold start' });
      expect(screen.queryByRole('button', { name: /^More ·/ })).not.toBeInTheDocument();
    });

    it('is closed by default, lists only the groups the case has and opens on a click', async () => {
      const rc = bare({
        references: 'REQ-1, https://example.test/issue/9',
        custom: { fw: '1.0.0-rc2', cls: '' },
        caseRemark: 'Use the remote that came with the unit.',
      });
      const { user } = openCase(rc, suiteRun(), { caseOwner: bob });
      const toggle = await screen.findByRole('button', {
        name: 'More · Owner, References (2), Custom fields (1), Case note',
      });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Use the remote that came with the unit.')).not.toBeInTheDocument();
      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Owner').parentElement).toHaveTextContent('Bob Lead');
      expect(screen.getByText('Firmware target').parentElement).toHaveTextContent('custom');
      expect(screen.getByText('1.0.0-rc2')).toBeInTheDocument();
      expect(screen.queryByText('Priority class')).not.toBeInTheDocument();
      expect(screen.getByText('Use the remote that came with the unit.')).toBeInTheDocument();
      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('lists the owner only when it is somebody other than the author', async () => {
      const rc = bare({ references: 'REQ-1' });
      const { user } = openCase(rc, suiteRun(), { caseCreatedBy: alice, caseOwner: alice });
      await user.click(await screen.findByRole('button', { name: 'More · References (1)' }));
      expect(screen.queryByText('Owner')).not.toBeInTheDocument();
      expect(screen.getByText('REQ-1')).toBeInTheDocument();
    });

    it('shows web addresses among the references as links and ids as text', async () => {
      const rc = bare({ references: 'REQ-1; https://example.test/spec' });
      const { user } = openCase(rc, suiteRun());
      await user.click(await screen.findByRole('button', { name: /^More ·/ }));
      const link = screen.getByRole('link', { name: 'https://example.test/spec' });
      expect(link).toHaveAttribute('target', '_blank');
      expect(screen.getByText('REQ-1')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'REQ-1' })).not.toBeInTheDocument();
    });

    it('starts closed again for the next case', async () => {
      const first = bare({ references: 'REQ-1' });
      const second = bare({
        id: 106,
        displayId: 'UOT-006',
        title: 'Warm start',
        references: 'REQ-2',
      });
      const { user, sync } = renderRun('/projects/3/runs/7?case=105', {
        runDto: suiteRun(),
        handlers: {
          'GET /projects/3/runs/7/cases': [first, second],
          'GET /projects/3/run-cases/105': makeDetail(first, {
            caseCreatedBy: alice,
            caseOwner: alice,
          }),
          'GET /projects/3/run-cases/106': makeDetail(second, {
            caseCreatedBy: alice,
            caseOwner: alice,
          }),
        },
      });
      await user.click(await screen.findByRole('button', { name: 'More · References (1)' }));
      expect(screen.getByText('REQ-1')).toBeInTheDocument();
      await user.click(screen.getByRole('row', { name: /UOT-006/ }));
      sync();
      await screen.findByRole('heading', { name: 'Warm start' });
      expect(screen.getByRole('button', { name: 'More · References (1)' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });
  });

  it('shows the precondition with its links, and no strip without one', async () => {
    const { unmount } = openCase(
      bare({ precondition: 'Unit paired, see https://example.test/setup' }),
      suiteRun(),
    );
    expect(await screen.findByText('Precondition')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://example.test/setup' })).toHaveAttribute(
      'href',
      'https://example.test/setup',
    );
    unmount();
    openCase(bare({ precondition: null }), suiteRun());
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(screen.queryByText('Precondition')).not.toBeInTheDocument();
  });

  it('still shows the procedure and expected result of a text case, with a check list', async () => {
    openCase(
      bare({ steps: [], procedure: 'Do this:\n- press ON\n- wait 5 s', expected: 'Unit starts' }),
      suiteRun(),
    );
    expect(await screen.findByText('Test procedure')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'press ON' })).not.toBeChecked();
    expect(screen.getByText('Unit starts')).toBeInTheDocument();
  });

  it('does not show procedure and expected result for a case with steps', async () => {
    openCase(
      bare({
        template: 'steps',
        procedure: null,
        expected: null,
        steps: [{ action: 'Open the timer', expected: 'Timer screen', sharedStepName: null }],
      }),
      suiteRun(),
    );
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(screen.queryByText('Test procedure')).not.toBeInTheDocument();
    expect(screen.getByText('Open the timer')).toBeInTheDocument();
  });

  it('draws links and check lists in the text of a step', async () => {
    openCase(
      bare({
        template: 'steps',
        procedure: null,
        expected: null,
        steps: [
          {
            action: 'Open https://example.test/timer\n- tap Start',
            expected: 'javascript:alert(1) stays text',
            sharedStepName: null,
          },
        ],
      }),
      suiteRun(),
    );
    const link = await screen.findByRole('link', { name: 'https://example.test/timer' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('checkbox', { name: 'tap Start' })).not.toBeChecked();
    expect(screen.getByText('javascript:alert(1) stays text')).toBeInTheDocument();
    const expected = screen.getByText('javascript:alert(1) stays text');
    expect(within(expected.closest('p')!).queryByRole('link')).not.toBeInTheDocument();
  });

  it('keeps the older panel for a GUI-test suite', async () => {
    const rc = bare({ references: 'REQ-1', tags: ['ui'] });
    openCase(rc, suiteRun({ isGuiTest: true }));
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(screen.queryByText('Saved result')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^More ·/ })).not.toBeInTheDocument();
    expect(screen.getByText('References').parentElement).toHaveTextContent('REQ-1');
    expect(screen.getByText('Tags')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & next' })).toBeInTheDocument();
    // The older layout: no Result tab, the defects have their own block.
    expect(screen.queryByRole('tab', { name: /^Result/ })).not.toBeInTheDocument();
    expect(screen.getByText(/^Linked defects \(/)).toBeInTheDocument();
  });

  it('keeps the steps and the five-tab work area under the description', async () => {
    openCase(bare(), suiteRun());
    await screen.findByRole('heading', { name: 'Cold start' });
    expect(screen.getByRole('button', { name: 'Save & next' })).toBeInTheDocument();
    expect(screen.getByText(/^Evidence \(/)).toBeInTheDocument();
    expect(screen.queryByText(/^Linked defects \(/)).not.toBeInTheDocument();
    // The counts arrive with the case detail; the names are always there.
    expect(
      within(document.querySelector<HTMLElement>('[data-run-panel]')!)
        .getAllByRole('tab')
        .map((t) => t.textContent?.replace(/ \(\d+\)$/, '')),
    ).toEqual(['Result', 'History', 'Defects', 'Other runs', 'Comments']);
  });
});
