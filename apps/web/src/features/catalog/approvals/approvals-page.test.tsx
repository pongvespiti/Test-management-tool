import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import type { CatalogProposalDetailDTO, CatalogProposalDTO } from '@tmt/shared';
import {
  apiError,
  followUrl,
  mockApi,
  openUrl,
  urlParams,
  userRef,
  type ApiCall,
} from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { answer, clickAppLink, question } from '@/test/leave';
import { renderWithProviders } from '@/test/render';
import {
  editorAuth,
  freezeToday,
  HIDDEN_SENDER,
  LEAD,
  makeNewSetProposal,
  makeProposal,
  makeProposalDetail,
  makeSet,
  makeSetClass,
  testerAuth,
} from '../test-fixtures';
import { ApprovalsPage } from './approvals-page';

const correction = makeProposal();
const newSet = makeNewSetProposal();
const approved = makeProposal({
  id: 23,
  status: 'approved',
  decision: {
    by: LEAD,
    at: '2026-12-21T05:00:00.000Z',
    note: 'Checked in the plan.',
    approved: {
      kind: 'id_correction',
      set: makeSet({ id: 60, eepromIndoor: 'EE-2216' }),
      wrongSet: correction.recorded,
    },
  },
});

const LIST = 'GET /catalog/proposals';
const COUNTS = { waiting: 2, decided: 1, mine: 0 };
const listOf = (items: CatalogProposalDTO[]) => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 25,
  counts: COUNTS,
});

function open({
  auth = editorAuth(),
  url = '/catalog/approvals',
  items = [correction, newSet],
  details = [makeProposalDetail(correction), makeProposalDetail(newSet)],
  api = {},
}: {
  auth?: ReturnType<typeof editorAuth>;
  url?: string;
  items?: CatalogProposalDTO[];
  details?: CatalogProposalDetailDTO[];
  api?: Record<string, unknown>;
} = {}) {
  openUrl(url);
  const server = mockApi({
    [LIST]: listOf(items),
    ...Object.fromEntries(details.map((d) => [`GET /catalog/proposals/${d.id}`, d])),
    ...api,
  });
  const ui = (
    <main tabIndex={-1}>
      <ApprovalsPage />
    </main>
  );
  const view = renderWithProviders(ui, { auth });
  /** Next.js hands the changed address to the page; the test does it by hand. */
  const follow = () => {
    act(followUrl);
    view.rerender(
      <main tabIndex={-1}>
        <ApprovalsPage />
      </main>,
    );
  };
  return { ...server, ...view, follow };
}

const queries = (calls: ApiCall[]) =>
  calls
    .filter((c) => c.path === '/catalog/proposals')
    .map((c) => Object.fromEntries(c.query as unknown as Iterable<[string, string]>));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const rowOf = async (code: string) =>
  (await screen.findByRole('link', { name: code })).closest('tr')!;

beforeEach(() => void freezeToday());
afterEach(() => {
  jest.useRealTimers();
  setCurrentLocale('en');
});

describe('Model data approvals', () => {
  describe('the views', () => {
    it('opens on what waits for people who decide', async () => {
      const { calls } = open();
      const row = await rowOf('ACU50X');
      expect(row).toHaveTextContent('Correct an ID');
      expect(row).toHaveTextContent('EEPROM indoor');
      expect(within(row).getByText('EE-2261').tagName).toBe('S');
      expect(row).toHaveTextContent('EE-2216');
      expect(row).toHaveTextContent('Demo Tester');
      expect(queries(calls)[0]).toEqual({ status: 'waiting', page: '1', pageSize: '25' });
      expect(await button('Waiting for approval 2')).toHaveAttribute('aria-pressed', 'true');
      expect(await button('My proposals 0')).toBeInTheDocument();
      const other = await rowOf('ACU60X');
      expect(other).toHaveTextContent('ACU60X has no IDs yet.');
      expect(other).toHaveTextContent('Starts Dec 19, 2026');
      expect(other).toHaveTextContent('Develop');
    });

    it('opens on My proposals for a tester, who withdraws but does not review', async () => {
      const mine = { ...correction, own: true };
      const { calls, user, find } = open({
        auth: testerAuth(),
        items: [mine, { ...approved, own: true }],
        api: { 'POST /catalog/proposals/21/withdraw': { ...mine, status: 'withdrawn' } },
      });
      await rowOf('ACU50X').catch(() => null);
      expect(queries(calls)[0]).toMatchObject({ mine: 'true' });
      expect(screen.getByText(/You can withdraw your own request/)).toBeInTheDocument();
      expect(screen.getByText(/open the class on its model page/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Review/ })).not.toBeInTheDocument();
      expect(screen.getByText('The old ID stays in use until a decision.')).toBeInTheDocument();
      expect(screen.getByText('Checked in the plan.')).toBeInTheDocument();
      const buttons = screen.getAllByRole('button', { name: 'Withdraw the request for ACU50X' });
      expect(buttons).toHaveLength(1);

      await user.click(buttons[0]!);
      const dialog = await screen.findByRole('dialog');
      await user.type(within(dialog).getByLabelText(/Reason/), 'Sent twice');
      await user.click(within(dialog).getByRole('button', { name: 'Withdraw' }));
      await waitFor(() =>
        expect(find('POST', '/catalog/proposals/21/withdraw')[0]?.body).toEqual({
          note: 'Sent twice',
        }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('puts the focus on the result when the opened request is withdrawn', async () => {
      const mine = { ...correction, own: true };
      const withdrawn = {
        ...mine,
        status: 'withdrawn' as const,
        decision: { by: LEAD, at: '2026-12-21T05:00:00.000Z', note: null, approved: null },
      };
      let gone = false;
      const { user } = open({
        auth: testerAuth(),
        url: '/catalog/approvals?view=mine&proposal=21',
        items: [mine],
        api: {
          'GET /catalog/proposals/21': () => makeProposalDetail(gone ? withdrawn : mine),
          'POST /catalog/proposals/21/withdraw': () => ((gone = true), withdrawn),
        },
      });
      await user.click(await button('Withdraw the request for ACU50X'));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Withdraw' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole('region', { name: 'Result' })).toHaveFocus());
    });

    it('has no My proposals for people without a role, also when the address asks for it', async () => {
      const { calls } = open({
        auth: { ...testerAuth(), me: undefined as never },
        url: '/catalog/approvals?view=mine',
      });
      await rowOf('ACU50X');
      expect(queries(calls)[0]).toMatchObject({ status: 'waiting' });
      expect(screen.queryByRole('button', { name: /My proposals/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Review/ })).not.toBeInTheDocument();
    });

    it('goes to the last page when the address names a page there is not', async () => {
      open({ url: '/catalog/approvals?page=4' });
      await waitFor(() => expect(urlParams()).toEqual({}));
    });

    it('takes view, search and type from the address', async () => {
      const { calls } = open({
        url: '/catalog/approvals?view=decided&q=ACU50&kind=id_correction',
        items: [],
      });
      await screen.findByText('No request matches');
      expect(queries(calls)[0]).toMatchObject({
        status: 'decided',
        q: 'ACU50',
        kind: 'id_correction',
      });
    });

    it('says that a sender of another project is hidden, not missing', async () => {
      open({ items: [makeProposal({ ...HIDDEN_SENDER })] });
      expect(await rowOf('ACU50X')).toHaveTextContent('A person of another project');
    });

    it('says that the reason of a rejection is hidden, not missing', async () => {
      const hidden = makeProposal({
        status: 'rejected',
        senderHidden: true,
        createdBy: null,
        note: null,
        decision: { by: LEAD, at: '2026-12-21T05:00:00.000Z', note: null, approved: null },
      });
      open({ url: '/catalog/approvals?view=decided', items: [hidden] });
      expect(
        await screen.findByText('The note is not shown: it is of another project.'),
      ).toBeInTheDocument();
    });

    it('speaks Thai', async () => {
      setCurrentLocale('th');
      window.localStorage.setItem('tmt.locale', 'th');
      open();
      expect(await screen.findByText('แก้เลขที่ผิด')).toBeInTheDocument();
      expect(screen.getByText('เลขชุดใหม่')).toBeInTheDocument();
      window.localStorage.clear();
    });
  });

  describe('an opened request', () => {
    const DECIDED = { ...approved, id: 21 };

    it('says that a recorded value stays only where one is recorded', async () => {
      const ids = { ...correction.ids, swOutdoor: '', eepromOutdoor: 'EE-3312' };
      const partly = makeProposal({
        ids,
        recorded: { ...correction.recorded!, swOutdoor: '' },
        notRead: ['swOutdoor', 'eepromOutdoor'],
      });
      open({
        url: '/catalog/approvals?proposal=21',
        items: [partly],
        details: [makeProposalDetail(partly)],
      });
      expect(
        await screen.findByText('EEPROM outdoor was not read. The recorded value stays there.'),
      ).toBeInTheDocument();
      expect(screen.getByText('SW outdoor was not read.')).toBeInTheDocument();
    });

    it('is shown in its row with the evidence, the effect and the decision', async () => {
      const { user, follow } = open();
      await user.click(await button('Review the request for ACU60X'));
      expect(urlParams()).toEqual({ proposal: '22' });
      follow();
      expect(await screen.findByText('EEPROM outdoor was not read.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'RUN-18' })).toHaveAttribute(
        'href',
        '/projects/3/runs/1009',
      );
      expect(screen.getByText('App 1.1.8 test build')).toBeInTheDocument();
      expect(screen.getByText('ACU60X uses the new set from Dec 19, 2026.')).toBeInTheDocument();
      // A class without a set: there is nothing to correct, so nothing to choose.
      expect(screen.queryByText('What happened')).not.toBeInTheDocument();
      // It stays at its place, below the correction.
      const links = screen.getAllByRole('link', { name: /ACU/ }).map((l) => l.textContent);
      expect(links).toEqual(['ACU50X', 'ACU60X']);
    });

    it('opens from a link above the list, whatever the filters are', async () => {
      open({ url: '/catalog/approvals?view=decided&proposal=21', items: [approved] });
      expect(await screen.findByText('Your decision')).toBeInTheDocument();
      expect(screen.getByText(/Only ACU50X uses it/)).toBeInTheDocument();
      await waitFor(() => expect(screen.getAllByText('Correct an ID')).toHaveLength(2));
      expect(screen.getAllByText('Correct an ID')[0]!.closest('tr')).toHaveTextContent('Waiting');
    });

    it('says when there is no such request, and closes', async () => {
      const { user } = open({ url: '/catalog/approvals?proposal=99' });
      expect(await screen.findByText('Could not open the request')).toBeInTheDocument();
      await user.click(await button('Close'));
      expect(urlParams()).toEqual({});
    });

    it('hides the place of a run of another project and says so', async () => {
      open({
        url: '/catalog/approvals?proposal=21',
        details: [makeProposalDetail(makeProposal({ ...HIDDEN_SENDER }))],
      });
      expect(await screen.findByText(/Tested in another project/)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'RUN-9' })).not.toBeInTheDocument();
      expect(screen.queryByText(/26TR-TEAM/)).not.toBeInTheDocument();
      // No note to rest on: the approver has to give the reason of the correction.
      expect(screen.getByLabelText(/Reason/)).toBeRequired();
    });

    it('has no decision for a tester', async () => {
      open({ auth: testerAuth(), url: '/catalog/approvals?view=waiting&proposal=21' });
      expect(await screen.findByText('If it is approved')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
      expect(screen.queryByText('Your decision')).not.toBeInTheDocument();
    });

    it('is approved as it was sent, and stays with its result', async () => {
      let done = false;
      const { user, find } = open({
        url: '/catalog/approvals?proposal=21',
        api: {
          [LIST]: () => listOf(done ? [newSet] : [correction, newSet]),
          'GET /catalog/proposals/21': () => makeProposalDetail(done ? DECIDED : correction),
          'POST /catalog/proposals/21/approve': () => {
            done = true;
            return DECIDED;
          },
        },
      });
      await user.click(await button('Approve'));
      expect(await screen.findByText('What was approved')).toBeInTheDocument();
      expect(find('POST', '/catalog/proposals/21/approve')[0]?.body).toMatchObject({
        updatedAt: correction.updatedAt,
        currentPeriodId: 501,
        kind: 'id_correction',
        wrongConfigurationId: 50,
        eepromIndoor: 'EE-2216',
        classIds: [],
      });
      expect(await screen.findByRole('link', { name: 'ACU50X' })).toBeInTheDocument();
      expect(screen.queryByText('Your decision')).not.toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Result' })).toHaveFocus();
    });

    it('is rejected only with a reason', async () => {
      const { user, find } = open({
        url: '/catalog/approvals?proposal=21',
        api: { 'POST /catalog/proposals/21/reject': { ...DECIDED, status: 'rejected' } },
      });
      await user.click(await button('Reject'));
      expect(await screen.findByText('Type a reason')).toBeInTheDocument();
      expect(find('POST', '/catalog/proposals/21/reject')).toHaveLength(0);
      await user.type(screen.getByLabelText(/Reason/), 'Read it again');
      await user.click(await button('Reject'));
      await waitFor(() =>
        expect(find('POST', '/catalog/proposals/21/reject')[0]?.body).toEqual({
          updatedAt: correction.updatedAt,
          note: 'Read it again',
        }),
      );
    });

    it('becomes a new set when the approver answers so', async () => {
      const { user, find } = open({
        url: '/catalog/approvals?proposal=21',
        api: { 'POST /catalog/proposals/21/approve': DECIDED },
      });
      await user.click(await screen.findByRole('radio', { name: 'This unit has a new set' }));
      expect(
        await screen.findByText('ACU50X uses the new set from Dec 10, 2026.'),
      ).toBeInTheDocument();
      await user.click(await button('Approve'));
      await waitFor(() =>
        expect(find('POST', '/catalog/proposals/21/approve')[0]?.body).toMatchObject({
          kind: 'new_configuration',
          wrongConfigurationId: null,
          validFrom: '2026-12-10',
          classIds: [],
        }),
      );
    });

    it('corrects other classes with the same wrong record when they are ticked', async () => {
      const other = makeSetClass({ size: 35 });
      const { user, find } = open({
        url: '/catalog/approvals?proposal=21',
        details: [makeProposalDetail(correction, { otherClasses: [other] })],
        api: { 'POST /catalog/proposals/21/approve': DECIDED },
      });
      expect(await screen.findByText(/ACU35X has the same record and keeps it/)).toBeVisible();
      await user.click(await screen.findByRole('checkbox', { name: /ACU35X/ }));
      expect(await screen.findByText(/The record of ACU50X, ACU35X is corrected/)).toBeVisible();
      await user.click(await button('Approve'));
      await waitFor(() =>
        expect(find('POST', '/catalog/proposals/21/approve')[0]?.body).toMatchObject({
          classIds: [other.id],
        }),
      );
    });

    it('keeps typed work when somebody changed the record, and waits for a new look', async () => {
      let changed = false;
      const newer = makeSet({ id: 51, eepromIndoor: 'EE-2299' });
      const { user, find } = open({
        url: '/catalog/approvals?proposal=21',
        api: {
          'GET /catalog/proposals/21': () =>
            changed
              ? makeProposalDetail(
                  { ...correction, updatedAt: '2026-12-21T06:00:00.000Z' },
                  {
                    currentPeriodId: 502,
                    periods: [{ id: 502, validFrom: '2026-12-09', validTo: null, set: newer }],
                    wrongSet: newer,
                  },
                )
              : makeProposalDetail(correction),
          'POST /catalog/proposals/21/approve': (call: ApiCall) => {
            if ((call.body as { currentPeriodId: number }).currentPeriodId === 502) return DECIDED;
            changed = true;
            return apiError(409, 'CATALOG_CHANGED', 'changed', {
              changedBy: userRef(6, 'Demo Manager'),
              changedAt: '2026-12-21T06:00:00.000Z',
            });
          },
        },
      });
      await user.type(await screen.findByLabelText(/Reason/), 'Checked');
      await user.click(await button('Approve'));
      expect(await screen.findByText(/Demo Manager/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Reason/)).toHaveValue('Checked');
      expect(find('POST', '/catalog/proposals/21/approve')).toHaveLength(1);
      await user.click(await button('Approve'));
      await waitFor(() => expect(find('POST', '/catalog/proposals/21/approve')).toHaveLength(2));
      expect(find('POST', '/catalog/proposals/21/approve')[1]?.body).toMatchObject({
        updatedAt: '2026-12-21T06:00:00.000Z',
        wrongConfigurationId: 51,
        note: 'Checked',
      });
    });

    it('shows the answer when somebody else decided first', async () => {
      let done = false;
      const { user } = open({
        url: '/catalog/approvals?proposal=21',
        api: {
          'GET /catalog/proposals/21': () => makeProposalDetail(done ? DECIDED : correction),
          'POST /catalog/proposals/21/approve': () => {
            done = true;
            return apiError(409, 'CATALOG_CHANGED', 'changed', { changedBy: LEAD });
          },
        },
      });
      await user.click(await button('Approve'));
      expect(await screen.findByText('What was approved')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
      // The own press did nothing, also when both wanted the same.
      expect(await screen.findByText('Your decision was not saved')).toBeInTheDocument();
      expect(screen.getByText(/Demo Lead/)).toBeInTheDocument();
    });

    it('shows no such notice when the own decision was saved and only its answer was lost', async () => {
      let done = false;
      const auth = editorAuth();
      const own = {
        ...DECIDED,
        decision: { ...DECIDED.decision!, by: { ...LEAD, id: auth.me!.user.id } },
      };
      const { user } = open({
        auth,
        url: '/catalog/approvals?proposal=21',
        api: {
          'GET /catalog/proposals/21': () => makeProposalDetail(done ? own : correction),
          'POST /catalog/proposals/21/approve': () => {
            done = true;
            return apiError(409, 'CATALOG_CHANGED', 'changed', {});
          },
        },
      });
      await user.click(await button('Approve'));
      await waitFor(() => expect(screen.getByRole('region', { name: 'Result' })).toHaveFocus());
      expect(screen.queryByText('Your decision was not saved')).not.toBeInTheDocument();
    });

    it('opens the fields and marks the start when the start is not possible', async () => {
      const { user } = open({
        url: '/catalog/approvals?proposal=22',
        api: {
          'POST /catalog/proposals/22/approve': apiError(409, 'CATALOG_PERIOD_OVERLAP', 'x', {
            earliestStart: '2026-12-20',
            latestStart: null,
          }),
        },
      });
      await user.click(await button('Approve'));
      expect(await button('Hide the fields')).toHaveAttribute('aria-expanded', 'true');
      expect(await screen.findByLabelText(/Start date/)).toHaveAttribute('aria-invalid', 'true');
    });

    it('asks for the set of other IDs before it can be approved', async () => {
      const { user, find } = open({
        url: '/catalog/approvals?proposal=22',
        api: {
          'GET /catalog/proposals/22': (call: ApiCall) =>
            makeProposalDetail(newSet, {
              existingSet: call.query.get('eepromOutdoor')
                ? makeSet({ id: 90, label: 'final' })
                : null,
            }),
        },
      });
      await user.click(await button('Edit before approving…'));
      expect(screen.getByRole('radio', { name: 'Develop' })).toBeInTheDocument();
      await user.type(screen.getByLabelText('EEPROM outdoor'), 'EE-3314');
      expect(await button('Approve')).toBeDisabled();
      await waitFor(async () => expect(await button('Approve')).toBeEnabled());
      expect(
        find('GET', '/catalog/proposals/22').some(
          (c) => c.query.get('eepromOutdoor') === 'EE-3314',
        ),
      ).toBe(true);
      // The set is there with its own label, which a request never changes.
      expect(screen.getByText('The set stays Final.')).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: 'Develop' })).not.toBeInTheDocument();
    });

    it('keeps typed work when another view is chosen', async () => {
      const { user, follow } = open({ url: '/catalog/approvals?proposal=21' });
      await user.type(await screen.findByLabelText(/Reason/), 'Half a rea');
      for (const view of [/^My proposals/, /^Decided/, /^Waiting for approval/]) {
        await user.click(await button(view));
        follow();
        expect(await screen.findByLabelText(/Reason/)).toHaveValue('Half a rea');
      }
    });

    it('keeps the focus on its row when it opens and closes', async () => {
      const { user, follow } = open();
      await user.click(await button('Review the request for ACU60X'));
      follow();
      const toggle = () => screen.getByRole('button', { name: 'New SW/EEPROM set, ACU60X' });
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(toggle()).toHaveFocus();
      await user.keyboard('{Enter}');
      follow();
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(toggle()).toHaveFocus();
    });

    it('gives the focus to the page when the closed request is not in the list any more', async () => {
      let items = [correction, newSet];
      const { user, follow } = open({ api: { [LIST]: () => listOf(items) } });
      await user.click(await button('Review the request for ACU60X'));
      follow();
      // Decided meanwhile: the list is read again without it.
      items = [correction];
      await user.click(await button(/^Decided/));
      follow();
      await user.click(await button(/^Waiting for approval/));
      follow();
      await user.click(await button('New SW/EEPROM set, ACU60X'));
      follow();
      expect(screen.queryByRole('link', { name: 'ACU60X' })).not.toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveFocus();
      // The row comes back with another list: it does not pull the focus out of the search box.
      items = [correction, newSet];
      await user.type(screen.getByRole('textbox', { name: 'Search model or class code' }), 'ACU');
      await waitFor(() => expect(urlParams()).toEqual({ q: 'ACU' }));
      follow();
      await rowOf('ACU60X');
      expect(screen.getByRole('textbox', { name: 'Search model or class code' })).toHaveFocus();
    });

    it('says which label stands when Final was asked and Develop approved', async () => {
      const set = makeSet({ id: 61, label: 'develop' });
      const asDevelop = makeProposal({
        ...approved,
        label: 'final',
        decision: {
          ...approved.decision!,
          approved: { ...approved.decision!.approved!, set },
        },
      });
      open({
        url: '/catalog/approvals?view=decided&proposal=23',
        items: [asDevelop],
        details: [makeProposalDetail(asDevelop)],
      });
      expect(
        await screen.findByText('The request asked for Final, but the set is Develop.'),
      ).toBeInTheDocument();
    });

    it('says what a correction changes when the record was corrected after it was sent', async () => {
      const now = makeSet({ id: 51, swIndoor: 'SW-4999', eepromIndoor: 'EE-2261' });
      open({
        url: '/catalog/approvals?proposal=21',
        details: [
          makeProposalDetail(correction, {
            wrongSet: now,
            periods: [{ id: 502, validFrom: '2026-12-08', validTo: null, set: now }],
          }),
        ],
      });
      const line = await screen.findByText(/The record changed after this request was sent/);
      expect(line).toHaveTextContent(`SW indoor: SW-4999 to ${correction.ids.swIndoor}`);
      expect(line).toHaveTextContent('EEPROM indoor: EE-2261 to EE-2216');
    });

    it('says what is saved when the approver typed other IDs, also with the fields closed', async () => {
      const { user } = open({ url: '/catalog/approvals?proposal=21' });
      await user.click(await button('Edit before approving…'));
      await user.type(screen.getByLabelText('EEPROM indoor'), '7');
      await user.click(await button('Hide the fields'));
      expect(
        screen.getByText('This is corrected: EEPROM indoor: EE-2261 to EE-22167.'),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('radio', { name: 'This unit has a new set' }));
      expect(screen.getByText(/^IDs of the new set:.*EEPROM indoor EE-22167/)).toBeInTheDocument();
    });

    it('says that the label stays, also when only the set is there already', async () => {
      const there = makeSet({ id: 70, ...newSet.ids, label: 'develop' });
      const asked = makeNewSetProposal({ label: 'final' });
      open({
        url: '/catalog/approvals?proposal=22',
        details: [
          makeProposalDetail(asked, {
            currentPeriodId: 503,
            periods: [{ id: 503, validFrom: '2026-12-19', validTo: null, set: there }],
            existingSet: there,
          }),
        ],
      });
      expect(
        await screen.findByText('The class has this set already. Nothing changes.'),
      ).toBeInTheDocument();
      expect(screen.getByText('The set stays Develop.')).toBeInTheDocument();
    });

    it('asks before typed work goes', async () => {
      const { user } = open({ url: '/catalog/approvals?proposal=21' });
      await user.type(await screen.findByLabelText(/Reason/), 'Half a rea');
      await user.click(await button('Review the request for ACU60X'));
      expect(question()).toBeInTheDocument();
      expect(urlParams()).toEqual({ proposal: '21' });
      await answer(user, 'Keep editing');
      expect(screen.getByLabelText(/Reason/)).toHaveValue('Half a rea');
      clickAppLink();
      expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
      await answer(user, 'Leave page');
    });
  });
});
