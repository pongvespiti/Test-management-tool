/** The runs on the page of a model: "Used in n runs", its list, and "Tested in" at each set. */
import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO, CatalogModelRunDTO } from '@tmt/shared';
import { toast } from 'sonner';
import { apiError, mockApi, openUrl, paged } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import {
  editorAuth,
  makeClass,
  makeClassWithSets,
  makeModel,
  makePeriod,
  makeSet,
  makeTest,
  testerAuth,
} from './test-fixtures';

const RUNS = 'GET /catalog/models/7/runs';

function run(id: number, overrides: Partial<CatalogModelRunDTO> = {}): CatalogModelRunDTO {
  const { evidenceNo, runCode, testedOn, place } = makeTest(id);
  return {
    evidenceNo,
    runCode,
    testedOn,
    place,
    classId: 250,
    classCode: 'ACU25X',
    setId: 50,
    label: 'final',
    planCompleted: false,
    state: 'known',
    ...overrides,
  };
}

function open(shown: CatalogModelDetailDTO, runs: unknown = paged([])) {
  openUrl('/catalog/7?tab=classes');
  const api = mockApi({ 'GET /catalog/models/7': shown, [RUNS]: runs, 'GET /projects': [] });
  return { ...api, ...renderWithProviders(<ModelPage modelId={7} />, { auth: testerAuth() }) };
}

const classWith = (tests: ReturnType<typeof makeTest>[]) =>
  makeClassWithSets([makePeriod({ set: makeSet({ id: 50 }), tests })], { size: 25 });

describe('"Used in n runs"', () => {
  it('is not there at 0', async () => {
    open(makeModel({ runCount: 0 }));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: /Used in/ })).not.toBeInTheDocument();
  });

  it('opens the runs, with a link only to those the person may open', async () => {
    const list = paged([
      run(5),
      run(6, { place: null, testedOn: null, state: 'unconfirmed', runCode: 'RUN-5' }),
    ]);
    const { user } = open(makeModel({ runCount: 2 }), list);
    const button = await screen.findByRole('button', { name: 'Used in 2 runs' });
    // As drawn: the words stand before the link, which is the number.
    expect(button).toHaveTextContent(/^2 runs$/);
    expect(button.parentElement).toHaveTextContent('Used in 2 runs');
    await user.click(button);
    const sheet = await screen.findByRole('dialog', { name: 'Runs of ACU**X' });
    const items = await within(sheet).findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('RUN-5ACU25XDEMO · 26TR-01');
    expect(items[0]).toHaveTextContent('Tested on Dec 10, 2026');
    expect(within(items[0]!).getByRole('link', { name: 'RUN-5' })).toHaveAttribute(
      'href',
      '/projects/1/runs/5',
    );
    expect(items[1]).toHaveTextContent('E-6');
    expect(items[1]).toHaveTextContent('Unit not confirmed');
    expect(items[1]).toHaveTextContent('No test date');
    expect(within(items[1]!).queryByRole('link')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Used in 2 runs' })).toHaveFocus();
  });

  it('is named in Thai by the words that are seen', async () => {
    setCurrentLocale('th');
    window.localStorage.setItem('tmt.locale', 'th');
    open(makeModel({ runCount: 2 }));
    const button = await screen.findByRole('button', { name: 'ใช้ใน 2 รอบทดสอบ' });
    expect(button).toHaveTextContent('2 รอบทดสอบ');
    window.localStorage.removeItem('tmt.locale');
    setCurrentLocale('en');
  });

  it('searches and pages through the API', async () => {
    const { user, find } = open(makeModel({ runCount: 60 }), {
      ...paged([run(5)]),
      total: 60,
    });
    await user.click(await screen.findByRole('button', { name: 'Used in 60 runs' }));
    const sheet = await screen.findByRole('dialog');
    await within(sheet).findAllByRole('listitem');
    const asked = () => Object.fromEntries(find('GET', '/catalog/models/7/runs').at(-1)!.query);
    expect(asked()).toEqual({ page: '1', pageSize: '25' });
    await user.click(within(sheet).getByRole('button', { name: /next page/i }));
    await waitFor(() => expect(asked()).toEqual({ page: '2', pageSize: '25' }));
    // A search starts again on the first page.
    await user.type(within(sheet).getByRole('textbox', { name: 'Search run, class or plan' }), 'x');
    await waitFor(() => expect(asked()).toEqual({ page: '1', pageSize: '25', q: 'x' }));
  });

  it('says that nothing matches, and offers to try again after a failure', async () => {
    let fails = true;
    const { user } = open(makeModel({ runCount: 1 }), () =>
      fails ? apiError(500, 'BOOM') : paged([]),
    );
    await user.click(await screen.findByRole('button', { name: 'Used in 1 run' }));
    const sheet = await screen.findByRole('dialog');
    const retry = await within(sheet).findByRole('button', { name: /again|retry/i });
    fails = false;
    await user.click(retry);
    expect(await within(sheet).findByText('No runs match')).toBeInTheDocument();
  });
});

describe('"Tested in" on the Classes tab', () => {
  const sourceCell = async () =>
    (await screen.findByRole('link', { name: 'RUN-9' })).closest('td')!;

  it('names the runs of a set and opens the rest', async () => {
    const tests = [9, 8, 7, 6, 5].map((id) => makeTest(id));
    const { user } = open(makeModel({ classes: [classWith(tests)] }));
    const cell = await sourceCell();
    expect(cell).toHaveTextContent('Tested in RUN-9, RUN-8, RUN-7 and 2 more');
    await user.click(within(cell).getByRole('button', { name: 'and 2 more' }));
    expect(cell).toHaveTextContent('Tested in RUN-9, RUN-8, RUN-7, RUN-6, RUN-5');
  });

  it('tells runs with one code apart, and links none of another project', async () => {
    const tests = [makeTest(9), makeTest(8, { runCode: 'RUN-9', place: null })];
    open(makeModel({ classes: [classWith(tests)] }));
    const cell = await sourceCell();
    expect(cell).toHaveTextContent('Tested in RUN-9 (26TR-01), RUN-9 (E-8)');
    expect(within(cell).getAllByRole('link')).toHaveLength(1);
  });

  it('says nothing without a test', async () => {
    open(makeModel({ classes: [classWith([])] }));
    expect((await screen.findAllByText('ACU25X')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Tested in/)).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Source and runs' })).toBeInTheDocument();
  });
});

describe('deleting what runs name', () => {
  it('names the runs, the number of "Used in n runs"', async () => {
    const cls = makeClass({ size: 25 });
    const warning = jest.spyOn(toast, 'warning');
    openUrl('/catalog/7?tab=classes');
    mockApi({
      'GET /catalog/models/7': makeModel({ classes: [cls], runCount: 3 }),
      'GET /projects': [],
      'DELETE /catalog/classes/250': () =>
        apiError(409, 'CATALOG_IN_USE', 'in use', { count: 3, runs: 3 }),
    });
    const { user } = renderWithProviders(<ModelPage modelId={7} />, { auth: editorAuth() });
    await user.click(await screen.findByRole('button', { name: 'Actions for ACU25X' }));
    await user.click(await screen.findByRole('menuitem', { name: /Delete/ }));
    const ask = await screen.findByRole('alertdialog');
    await user.click(within(ask).getByRole('button', { name: /Delete/ }));
    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        'ACU25X is used in 3 runs. Retire it instead.',
        expect.anything(),
      ),
    );
  });
});
