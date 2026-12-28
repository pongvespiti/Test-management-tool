/** What Compare SW/EEPROM says of earlier tests and of IDs that wait for approval. */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CatalogCompareUnitDTO } from '@tmt/shared';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { makeTest } from '../test-fixtures';
import { ComparePage } from './compare-page';
import { compareAnswer, compareMatrix } from './compare-units-fixtures';

type Units = Record<string, Partial<CatalogCompareUnitDTO>>;

function open(units: Units = {}, query = '', answer: unknown = compareAnswer(units)) {
  openUrl(`/catalog/compare${query}`);
  const api = mockApi({
    'GET /catalog/function-matrix': compareMatrix,
    'GET /catalog/compare': answer,
  });
  return { ...renderWithProviders(<ComparePage />), ...api };
}
const rowOf = (code: string) => screen.getByRole('link', { name: code }).closest('tr')!;
/** The cells after Unit, three IDs and Set. */
const tested = (code: string) => [...rowOf(code).children].slice(5).map((c) => c.textContent);
const ready = () => screen.findByRole('table', { name: 'Compare SW/EEPROM' });

beforeEach(() => {
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(900);
  jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
  window.history.replaceState(null, '');
});
afterEach(() => setCurrentLocale('en'));

describe('earlier tests on Compare SW/EEPROM', () => {
  it('names the newest run with what its cases say, the date, the app and the suite', async () => {
    open({
      ACK35D: { tests: [makeTest(20, { state: 'in_progress', testedOn: '2026-12-20' })] },
      ACK25D: {
        tests: [
          makeTest(2, {
            place: null,
            state: 'ng',
            cases: 1,
            appVersion: { name: '1.1.9', testBuild: true },
          }),
        ],
      },
      ACU25X: { tests: [makeTest(9, { testedOn: null, appVersion: null, asDevelop: true })] },
    });
    await ready();
    await waitFor(() =>
      expect(tested('ACK35D')).toEqual([
        'RUN-20Test in progress',
        'Dec 20, 2026',
        '1.1.8App control',
      ]),
    );
    expect(screen.getByRole('link', { name: 'RUN-20' })).toHaveAttribute(
      'href',
      '/projects/1/runs/20',
    );
    // Another project: the evidence number and no link.
    expect(tested('ACK25D')).toEqual([
      'RUN-2 E-21 NG',
      'Dec 10, 2026',
      '1.1.9 test buildApp control',
    ]);
    expect(screen.queryByRole('link', { name: 'RUN-2' })).not.toBeInTheDocument();
    expect(tested('ACU25X')).toEqual([
      'RUN-9All cases OK or N/ATested as Develop',
      'No test date',
      'No app versionApp control',
    ]);
    expect(tested('ACU50X')).toEqual(['Not tested yet']);
  });

  it('opens the other runs of a unit under its newest one', async () => {
    const tests = [9, 8, 7].map((id) => makeTest(id));
    const { user } = open({ ACU25X: { tests } });
    const more = await screen.findByRole('button', { name: 'and 2 more of ACU25X' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(within(rowOf('ACU25X')).queryByRole('link', { name: 'RUN-8' })).toBeNull();
    await user.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(more).toHaveFocus();
    const links = () => within(rowOf('ACU25X')).getAllByRole('link').slice(1);
    expect(links().map((a) => a.textContent)).toEqual(['RUN-9', 'RUN-8', 'RUN-7']);
    await user.click(more);
    expect(links()).toHaveLength(1);
  });

  it('keeps the runs open on the way back from one of them', async () => {
    const { user, unmount } = open({ ACU25X: { tests: [9, 8, 7].map((id) => makeTest(id)) } });
    await user.click(await screen.findByRole('button', { name: /and 2 more/ }));
    const link = screen.getByRole('link', { name: 'RUN-7' });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    unmount();
    renderWithProviders(
      <main tabIndex={-1} ref={(main) => main?.focus()}>
        <ComparePage />
      </main>,
    );
    await waitFor(() => expect(screen.getByRole('link', { name: 'RUN-7' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /of ACU25X/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('tells two runs with one code apart by the plan, or by the evidence number', async () => {
    const other = { projectId: 1, projectKey: 'DEMO', planId: 4, planDocNo: '26TR-02', runId: 12 };
    open({
      ACK35D: { tests: [makeTest(11)] },
      ACK25D: { tests: [makeTest(12, { runCode: 'RUN-11', place: other })] },
      ACU25X: { tests: [makeTest(13, { runCode: 'RUN-11', place: null })] },
      ACU50X: { tests: [makeTest(14)] },
    });
    await ready();
    await waitFor(() => expect(tested('ACK35D')[0]).toBe('RUN-1126TR-01All cases OK or N/A'));
    expect(tested('ACK25D')[0]).toBe('RUN-1126TR-02All cases OK or N/A');
    expect(tested('ACU25X')[0]).toBe('RUN-11 E-13All cases OK or N/A');
    expect(tested('ACU50X')[0]).toBe('RUN-14All cases OK or N/A');
  });

  it('names the newest test of a previous set when the current one has none', async () => {
    open({ ACU25X: { previous: makeTest(4, { testedOn: '2026-11-20' }) } });
    await ready();
    await waitFor(() =>
      expect(tested('ACU25X')).toEqual(['Not tested yetPrevious set: RUN-4, Nov 20, 2026']),
    );
    expect(screen.getByRole('button', { name: 'Not tested yet 6' })).toBeInTheDocument();
  });

  it('shows the units without a test, beside the first unit of their group', async () => {
    const { user, rerender } = open({ ACK35D: { tests: [makeTest(1)] } });
    await user.click(await screen.findByRole('button', { name: 'Not tested yet 5' }));
    expect(urlParams()).toEqual({ view: 'untested' });
    followUrl();
    rerender(<ComparePage />);
    expect(rowOf('ACK35D')).toHaveTextContent('Compared with');
    expect(screen.getByRole('status')).toHaveTextContent('5 units in 3 indoor SW numbers.');
  });
});

describe('IDs that wait for approval on Compare SW/EEPROM', () => {
  const [ack, acu] = compareMatrix.models as [
    (typeof compareMatrix.models)[0],
    (typeof compareMatrix.models)[0],
  ];
  const currentOf = (code: string) =>
    [...ack.classes, ...acu.classes].find((c) => c.code === code)!.currentSet!;
  const correction = (code: string, ids: object, wrongSetId = currentOf(code).id) => ({
    id: 5,
    kind: 'id_correction' as const,
    runCode: 'RUN-9',
    ids: { ...currentOf(code), ...ids },
    wrongSetId,
  });

  it('stand below the ID in use and change nothing else', async () => {
    open({
      ACU25X: { waiting: [correction('ACU25X', { eepromIndoor: 'EE-2216' })] },
      ACU50X: { waiting: [correction('ACU50X', { swIndoor: 'SW-4121' })] },
      // Of a set that is not in use any more.
      ACU71X: { waiting: [correction('ACU71X', { swOutdoor: 'SW-1' }, 1)] },
    });
    await ready();
    await waitFor(() =>
      expect(rowOf('ACU25X').children[2]).toHaveTextContent(
        'EE-2261DifferentWaiting for approval: EE-2216',
      ),
    );
    expect(rowOf('ACU50X').children[0]).toHaveTextContent(
      'SW indoor waiting for approval: SW-4121',
    );
    expect(rowOf('ACU71X')).not.toHaveTextContent('Waiting');
    // Still three units in the group, and the number is not found by the search.
    expect(
      screen.getByText('SW-4121', { selector: '.font-semibold' }).closest('tr'),
    ).toHaveTextContent('3 units');
  });

  it('are not found by the ID filter', async () => {
    open(
      { ACU25X: { waiting: [correction('ACU25X', { eepromIndoor: 'EE-2216' })] } },
      '?ids=EE-2216',
    );
    expect(await screen.findByText('No units with an indoor SW number match')).toBeInTheDocument();
  });

  it('are named beside a unit that is in no group', async () => {
    const waiting = [
      { ...correction('ACU25X', {}), kind: 'new_configuration' as const, runCode: 'RUN-18' },
    ];
    const { user } = open({ ACU60X: { waiting } });
    const line = await screen.findByRole('button', {
      name: '2 units not in a group, no indoor SW number · 1 waits for approval',
    });
    await user.click(line);
    const item = screen.getByRole('link', { name: 'ACU60X' }).closest('li');
    expect(item).toHaveTextContent('ACU60X(IDs from RUN-18 wait for approval)');
  });
});

describe('Compare SW/EEPROM without the earlier tests', () => {
  it('still compares, says that they load, and never "Not tested yet"', async () => {
    open({}, '', () => new Promise(() => undefined));
    await ready();
    expect(tested('ACK35D')).toEqual(['Loading…']);
    expect(rowOf('ACU25X').children[1]).toHaveTextContent('SW-5120Same');
    expect(within(await ready()).queryByText('Not tested yet')).not.toBeInTheDocument();
    // No number either.
    expect(screen.getByRole('button', { name: 'Not tested yet' })).toBeInTheDocument();
  });

  it('says that they could not be read, and reads them again on request', async () => {
    let fails = true;
    const { user } = open({}, '', () => (fails ? apiError(500, 'BOOM') : compareAnswer()));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The earlier tests could not be read.',
    );
    expect(tested('ACK35D')).toEqual(['Earlier tests could not be read']);
    fails = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(tested('ACK35D')).toEqual(['Not tested yet']));
  });

  it('shows no units of the view "Not tested yet" before they are known', async () => {
    open({}, '?view=untested', () => new Promise(() => undefined));
    // The card stands, without a number and without "none".
    expect(await screen.findByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    expect(screen.queryByText('No units with an indoor SW number match')).not.toBeInTheDocument();
  });

  it('reads both again, once, when a set was saved between the two answers', async () => {
    const { calls } = open({ ACU25X: { setId: 999 } });
    await ready();
    await waitFor(() => expect(tested('ACU50X')).toEqual(['Not tested yet']));
    expect(tested('ACU25X')).toEqual(['Loading…']);
    await waitFor(() => expect(calls.filter((x) => x.path === '/catalog/compare')).toHaveLength(2));
    await new Promise((done) => setTimeout(done, 50));
    expect(calls.filter((x) => x.path === '/catalog/function-matrix')).toHaveLength(2);
  });
});
