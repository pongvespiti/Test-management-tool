import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import { formatUploadStamp } from '@/lib/format';
import { makeComment } from '../cases/test-utils';
import { rc2, rc3, rc4, renderRun, savedRow, wideScreen } from './run-test-setup';
import { alice, bob, installFakeXhr, makeAttachment, makeDetail } from './test-fixtures';

const PUT_102 = 'PUT /projects/3/run-cases/102/result';

/** `Date.now()` stays put so an elapsed second never ends up in a request body. */
const freezeClock = () => jest.spyOn(Date, 'now').mockReturnValue(Date.now());

/** The tabs of the case panel: the left side of the page has its own. */
const caseTabs = () => within(document.querySelector<HTMLElement>('[data-run-panel]')!);
const tab = (name: string | RegExp) => caseTabs().getByRole('tab', { name });
const selected = (name: string | RegExp) =>
  expect(tab(name)).toHaveAttribute('aria-selected', 'true');

describe('Run case tabs (normal view)', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens on Result and counts History, Defects, Other runs and Comments', async () => {
    renderRun('/projects/3/runs/7?case=103', {
      handlers: {
        'GET /projects/3/run-cases/103': makeDetail(rc3, {
          history: [
            {
              id: 1,
              status: 'ng',
              actualResult: 'Pairing fails',
              remark: null,
              elapsedSec: null,
              waitingSec: null,
              stepResults: null,
              source: 'ui',
              executedBy: bob,
              executedAt: '2026-11-01T04:00:00.000Z',
              undoneAt: null,
            },
          ],
          defects: [
            { id: 12, key: 'BUG-12', title: 'No pairing', severity: 'major', status: 'open' },
          ] as never,
        }),
        'GET /projects/3/comments': [
          makeComment({ id: 1, entityType: 'run_case', entityId: 103 }),
          makeComment({ id: 2, entityType: 'run_case', entityId: 103, body: 'Again' }),
        ],
      },
    });
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    selected('Result');
    expect(await screen.findByRole('tab', { name: 'History (1)' })).toBeInTheDocument();
    expect(tab(/^Defects/)).toHaveTextContent('Defects (1)');
    expect(tab(/^Other runs/)).toHaveTextContent('Other runs (0)');
    expect(await screen.findByRole('tab', { name: 'Comments (2)' })).toBeInTheDocument();
    // Result tab: buttons, keys, Actual result, Remark, Evidence.
    expect(screen.getByRole('button', { name: 'NG', pressed: true })).toBeInTheDocument();
    expect(screen.getByLabelText('Actual result')).toHaveValue('Pairing fails');
    expect(screen.getByLabelText('Remark')).toBeInTheDocument();
    expect(screen.getByText(/^Evidence \(/)).toBeInTheDocument();
  });

  it('shows the steps above the tabs, whichever tab is open', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=104');
    await screen.findByRole('heading', { name: 'Timer schedule' });
    const steps = screen.getByRole('row', { name: 'Step 1' });
    expect(steps.compareDocumentPosition(tab('Result')) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    await user.click(tab(/^History/));
    expect(screen.getByRole('row', { name: 'Step 1' })).toBeInTheDocument();
    expect(rc4.steps).toHaveLength(2);
  });

  it('shows the upload date and time and the uploader under each evidence file', async () => {
    const files = [
      makeAttachment({
        id: 'a1',
        fileName: 'display-step2.png',
        createdAt: '2026-12-16T10:42:00.000Z',
      }),
      makeAttachment({
        id: 'a2',
        fileName: 'repro.mp4',
        mimeType: 'video/mp4',
        createdBy: bob,
        createdAt: '2026-12-16T11:05:00.000Z',
      }),
    ];
    renderRun('/projects/3/runs/7?case=103', {
      handlers: { 'GET /projects/3/run-cases/103': makeDetail(rc3, { attachments: files }) },
    });
    expect(await screen.findByText('Evidence (2)')).toBeInTheDocument();
    for (const f of files) {
      const time = await screen.findByText(formatUploadStamp(f.createdAt));
      expect(time.closest('li')).toHaveTextContent(f.fileName);
    }
    expect(screen.getByText(/· Bob Lead$/)).toBeInTheDocument();
  });

  it('names the tab list for screen readers', async () => {
    renderRun('/projects/3/runs/7?case=103');
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    expect(screen.getByRole('tablist', { name: 'Case sections' })).toBeInTheDocument();
  });

  it('puts the drop zone before the evidence tiles in the Result tab', async () => {
    renderRun('/projects/3/runs/7?case=103', {
      handlers: {
        'GET /projects/3/run-cases/103': makeDetail(rc3, {
          attachments: [makeAttachment({ id: 'a1', fileName: 'display-step2.png' })],
        }),
      },
    });
    const zone = await screen.findByRole('button', { name: 'Upload files' });
    const tile = await screen.findByText('display-step2.png');
    expect(zone.compareDocumentPosition(tile) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(zone).toHaveTextContent('Paste or drop files and screenshots (Ctrl+V)');
  });

  describe('pasting a screenshot', () => {
    const paste = () => {
      const file = new File(['png'], 'shot.png', { type: 'image/png' });
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: { files: [file], types: ['Files'] } });
      act(() => {
        document.body.dispatchEvent(event);
      });
      return event;
    };

    it('uploads evidence only while the Result tab is on screen', async () => {
      const requests = installFakeXhr();
      const { user } = renderRun('/projects/3/runs/7?case=103');
      await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
      await user.click(tab(/^History/));
      expect(paste().defaultPrevented).toBe(false);
      await user.click(tab(/^Comments/));
      expect(paste().defaultPrevented).toBe(false);
      expect(requests).toHaveLength(0);
      await user.click(tab(/^Result/));
      expect(paste().defaultPrevented).toBe(true);
      await waitFor(() => expect(requests).toHaveLength(1));
    });

    it('keeps the Result panel (and its draft) mounted on the other tabs', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=103');
      await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
      await user.click(tab(/^Comments/));
      expect(screen.getByLabelText('Remark', { selector: 'textarea' })).not.toBeVisible();
    });
  });

  describe('Comments tab', () => {
    const comments = [
      makeComment({
        id: 1,
        entityType: 'run_case',
        entityId: 103,
        author: bob,
        body: 'Please check again with rc3',
      }),
      makeComment({
        id: 2,
        entityType: 'run_case',
        entityId: 103,
        author: alice,
        body: 'Will do',
      }),
    ];

    it('badges the case author, lists oldest first and ends with the input and Send', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=103', {
        handlers: {
          'GET /projects/3/run-cases/103': makeDetail(rc3, { caseCreatedBy: bob }),
          'GET /projects/3/comments': comments,
        },
      });
      await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
      await user.click(tab(/^Comments/));
      const first = (await screen.findByText('Please check again with rc3')).closest('li')!;
      const second = screen.getByText('Will do').closest('li')!;
      expect(within(first).getByText('Case author')).toBeInTheDocument();
      expect(within(second).queryByText('Case author')).not.toBeInTheDocument();
      expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      const box = screen.getByRole('textbox', { name: 'Add a comment' });
      expect(second.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
    });
  });

  describe('save bar', () => {
    it('uses the theme surface (works in dark mode) and explains Save & next', async () => {
      renderRun('/projects/3/runs/7?case=103');
      await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
      const button = screen.getByRole('button', { name: 'Save & next' });
      expect(button).toHaveAttribute(
        'title',
        expect.stringMatching(/^Save and go to the next case \(Enter\)/),
      );
      const bar = button.closest('[data-run-bar]')!;
      expect(bar).toHaveClass('bg-card', 'border-border');
      expect(bar.className).not.toMatch(/bg-white|#e3e6ea/);
    });
  });

  describe('in Thai', () => {
    beforeEach(() => window.localStorage.setItem('tmt.locale', 'th'));
    afterEach(() => window.localStorage.clear());

    it('translates the tab list name, the save bar tooltip, Send, the badge and the stamp', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=103', {
        handlers: {
          'GET /projects/3/run-cases/103': makeDetail(rc3, {
            caseCreatedBy: bob,
            attachments: [makeAttachment({ createdAt: '2026-12-16T10:42:00.000Z' })],
          }),
          'GET /projects/3/comments': [
            makeComment({ id: 1, entityType: 'run_case', entityId: 103, author: bob }),
          ],
        },
      });
      expect(await screen.findByRole('tablist', { name: 'ส่วนต่าง ๆ ของเคส' })).toBeInTheDocument();
      const save = screen.getByRole('button', { name: 'บันทึกและถัดไป' });
      expect(save).toHaveAttribute(
        'title',
        expect.stringContaining('บันทึกแล้วไปเคสถัดไป (Enter)'),
      );
      const stamp = formatUploadStamp('2026-12-16T10:42:00.000Z');
      expect(stamp).toMatch(/ธ\.ค\./);
      expect(await screen.findByText(stamp)).toBeInTheDocument();
      expect(screen.getByText(/วางหรือลากไฟล์/)).toBeInTheDocument();
      await user.click(screen.getByRole('tab', { name: /^ความคิดเห็น|^Comments/ }));
      const note = (await screen.findAllByText('ผู้เขียนเคส')).find((el) => el.closest('li'));
      expect(note).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'ส่ง' })).toBeInTheDocument();
    });
  });

  describe('draft, timer and tabs', () => {
    it('keeps the draft across tab changes and shows a dot on Result only while it is unsaved', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      expect(screen.queryByTestId('unsaved-dot')).not.toBeInTheDocument();
      await user.type(screen.getByLabelText('Actual result'), 'Fan stays off');
      expect(within(tab(/^Result/)).getByTestId('unsaved-dot')).toBeInTheDocument();
      expect(screen.getAllByTestId('unsaved-dot')).toHaveLength(1);
      await user.click(tab(/^History/));
      selected(/^History/);
      // The Result panel stays mounted but is hidden while another tab is open.
      expect(screen.queryByLabelText('Actual result')).not.toBeVisible();
      expect(within(tab(/^Result/)).getByTestId('unsaved-dot')).toBeInTheDocument();
      await user.click(tab(/^Comments/));
      await user.click(tab(/^Result/));
      expect(screen.getByLabelText('Actual result')).toHaveValue('Fan stays off');
      // The save bar belongs to every tab.
      await user.click(tab(/^Other runs/));
      expect(screen.getByRole('button', { name: 'Save & next' })).toBeInTheDocument();
      expect(
        screen.getByText('Unsaved changes', { selector: '[role=status]' }),
      ).toBeInTheDocument();
    });

    it('keeps the timer running and its time when another tab is opened', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=103');
      await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
      await user.click(screen.getByRole('button', { name: 'Start timer' }));
      await user.click(tab(/^History/));
      expect(screen.getByRole('button', { name: 'Pause timer' })).toBeInTheDocument();
      await user.click(tab(/^Result/));
      expect(screen.getByRole('button', { name: 'Pause timer' })).toBeInTheDocument();
      // A running timer alone is not an unsaved edit.
      expect(screen.queryByTestId('unsaved-dot')).not.toBeInTheDocument();
    });

    it('goes back to Result when a result letter is pressed on another tab', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.click(tab(/^History/));
      selected(/^History/);
      await user.keyboard('n');
      selected(/^Result/);
      expect(screen.getByRole('button', { name: 'NG', pressed: true })).toBeInTheDocument();
    });

    it('does not treat letters typed in the comment box as result shortcuts', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.click(tab(/^Comments/));
      await user.type(await screen.findByRole('textbox', { name: 'Add a comment' }), 'onbtj');
      selected(/^Comments/);
      expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('onbtj');
      expect(screen.queryByTestId('unsaved-dot')).not.toBeInTheDocument();
    });

    it('moves between the tabs with the arrow keys', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.click(tab(/^Result/));
      await user.keyboard('{ArrowRight}');
      selected(/^History/);
      await user.keyboard('{ArrowRight}');
      selected(/^Defects/);
      await user.keyboard('{ArrowLeft}{ArrowLeft}');
      selected(/^Result/);
    });

    it('saves from another tab with Ctrl+Enter after bringing Result back', async () => {
      freezeClock();
      const { user, api } = renderRun('/projects/3/runs/7?case=102', {
        handlers: { [PUT_102]: savedRow(rc2) },
      });
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.keyboard('o');
      await user.click(tab(/^Comments/));
      await user.keyboard('{Control>}{Enter}{/Control}');
      selected(/^Result/);
      await waitFor(() =>
        expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
      );
      expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
        status: 'ok',
      });
    });

    it('prefills a defect from the draft when it is created from the Defects tab', async () => {
      const { user } = renderRun('/projects/3/runs/7?case=102', {
        handlers: {
          'GET /projects/3/plans/2': { id: 2, release: { id: 4, name: 'FW 2.4.0' } },
          'GET /projects/3/releases': [],
        },
      });
      await screen.findByRole('heading', { name: 'Fan speed' });
      await user.keyboard('n');
      await user.type(screen.getByLabelText('Actual result'), 'Fan stays off');
      await user.click(tab(/^Defects/));
      await user.click(screen.getByRole('button', { name: 'Create defect' }));
      const dialog = await screen.findByRole('dialog', { name: 'New defect from UOT-002' });
      expect(await within(dialog).findByLabelText('Actual result')).toHaveValue('Fan stays off');
    });
  });

  it('lists the comments on the Comments tab', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102', {
      handlers: {
        'GET /projects/3/comments': [
          makeComment({
            id: 1,
            entityType: 'run_case',
            entityId: 102,
            body: 'Check FW rc3',
            author: alice,
          }),
        ],
      },
    });
    await screen.findByRole('heading', { name: 'Fan speed' });
    await user.click(await screen.findByRole('tab', { name: 'Comments (1)' }));
    expect(await screen.findByText('Check FW rc3')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toBeInTheDocument();
  });

  it('shows a viewer the saved result, Actual result and Remark read-only, with the tabs', async () => {
    const saved = { ...rc3, resultRemark: 'Seen twice' };
    renderRun('/projects/3/runs/7?case=103', {
      role: 'viewer',
      handlers: {
        'GET /projects/3/runs/7/cases': [saved],
        'GET /projects/3/run-cases/103': makeDetail(saved),
      },
    });
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    selected(/^Result/);
    expect(screen.getByText('Pairing fails')).toBeInTheDocument();
    expect(screen.getByText('Seen twice')).toBeInTheDocument();
    expect(screen.queryByLabelText('Actual result')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save & next' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('unsaved-dot')).not.toBeInTheDocument();
    expect(caseTabs().getAllByRole('tab')).toHaveLength(5);
  });
});
