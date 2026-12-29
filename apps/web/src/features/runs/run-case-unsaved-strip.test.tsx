import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { rc2, rc3, renderRun, savedRow, wideScreen } from './run-test-setup';
import { makeDetail } from './test-fixtures';

const PUT_102 = 'PUT /projects/3/run-cases/102/result';
const STRIP_TEXT = 'Unsaved changes in the Result tab. Save them or go back to the Result tab.';

const tab = (name: string | RegExp) =>
  within(document.querySelector<HTMLElement>('[data-run-panel]')!).getByRole('tab', { name });
const strip = () => screen.queryByText(STRIP_TEXT);

describe('Unsaved changes strip under the case tabs', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([/^History/, /^Defects/, /^Other runs/, /^Comments/])(
    'appears on the %s tab while the draft is unsaved',
    async (name) => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.type(screen.getByLabelText('Actual result'), 'Fan stays off');
      await user.click(tab(name));
      expect(strip()).toBeInTheDocument();
      expect(strip()!.closest('[role=status]')).toBeInTheDocument();
      // The amber dot on the Result tab stays.
      expect(within(tab(/^Result/)).getByTestId('unsaved-dot')).toBeInTheDocument();
    },
  );

  it('is hidden on the Result tab, and when nothing is unsaved', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    await user.click(tab(/^History/));
    expect(strip()).not.toBeInTheDocument();
    await user.click(tab(/^Result/));
    await user.type(screen.getByLabelText('Actual result'), 'x');
    expect(strip()).not.toBeInTheDocument();
  });

  it('does not count a running timer alone', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=103');
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    await user.click(screen.getByRole('button', { name: 'Start timer' }));
    await user.click(tab(/^Comments/));
    expect(strip()).not.toBeInTheDocument();
  });

  it('is never shown to a viewer', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=103', {
      role: 'viewer',
      handlers: {
        'GET /projects/3/runs/7/cases': [rc3],
        'GET /projects/3/run-cases/103': makeDetail(rc3),
      },
    });
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    await user.click(tab(/^History/));
    expect(strip()).not.toBeInTheDocument();
  });

  it('"Go to Result" brings the Result tab back with the draft and hides the strip', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    await user.type(screen.getByLabelText('Actual result'), 'Fan stays off');
    await user.click(tab(/^Comments/));
    await user.click(screen.getByRole('button', { name: 'Go to Result' }));
    expect(tab(/^Result/)).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Actual result')).toHaveValue('Fan stays off');
    expect(strip()).not.toBeInTheDocument();
  });

  it('"Save" saves the result from the other tab, stays there and hides the strip', async () => {
    const { user, api } = renderRun('/projects/3/runs/7?case=102', {
      handlers: { [PUT_102]: savedRow(rc2) },
    });
    await screen.findByRole('heading', { name: 'Fan speed' });
    await user.keyboard('n');
    await user.type(screen.getByLabelText('Actual result'), 'Fan stays off');
    await user.click(tab(/^History/));
    const stripEl = strip()!.closest('[role=status]') as HTMLElement;
    await user.click(within(stripEl).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
      status: 'ng',
      actualResult: 'Fan stays off',
    });
    await waitFor(() => expect(strip()).not.toBeInTheDocument());
    expect(tab(/^History/)).toHaveAttribute('aria-selected', 'true');
  });

  describe('in Thai', () => {
    beforeEach(() => window.localStorage.setItem('tmt.locale', 'th'));
    afterEach(() => window.localStorage.clear());

    it('shows the strip text and both actions in Thai', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.type(screen.getByRole('textbox', { name: 'ผลที่เกิดขึ้นจริง' }), 'x');
      await user.click(screen.getByRole('tab', { name: /^ความคิดเห็น/ }));
      const text = screen.getByText(
        'มีการเปลี่ยนแปลงในแท็บผลที่ยังไม่ได้บันทึก บันทึกไว้ หรือกลับไปที่แท็บผล',
      );
      const stripEl = text.closest('[role=status]') as HTMLElement;
      expect(within(stripEl).getByRole('button', { name: 'ไปที่ผล' })).toBeInTheDocument();
      expect(within(stripEl).getByRole('button', { name: 'บันทึก' })).toBeInTheDocument();
    });
  });
});
