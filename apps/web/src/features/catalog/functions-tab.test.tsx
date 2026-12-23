import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelSpecsDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl } from '@/features/cases/test-utils';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import { editorAuth, LEAD, makeFunction, makeModel } from './test-fixtures';

afterEach(() => {
  jest.clearAllMocks();
});

const functions = [
  makeFunction(1, 'Eco', { nameTh: 'โหมดประหยัด' }),
  makeFunction(2, 'Sleep'),
  makeFunction(3, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
];
const specs: CatalogModelSpecsDTO = {
  modelId: 7,
  functions,
  specs: [
    { functionId: 1, controlPath: 'app', value: 'read_write' },
    { functionId: 1, controlPath: 'remote', value: 'read_only' },
  ],
};
const model = makeModel();
const SPECS = '/catalog/models/7/specs';

function open({
  editor = true,
  api = {},
  query = '',
}: { editor?: boolean; api?: Record<string, unknown>; query?: string } = {}) {
  openUrl(`/catalog/7${query}`);
  const { calls } = mockApi({
    'GET /catalog/models/7': model,
    [`GET ${SPECS}`]: specs,
    ...api,
  });
  const view = renderWithProviders(
    <>
      <a href="/catalog">away</a>
      <ModelPage modelId={7} />
    </>,
    editor ? { auth: editorAuth() } : {},
  );
  return { calls, ...view };
}

const puts = (calls: { method: string; body: unknown }[]) =>
  calls.filter((c) => c.method === 'PUT').map((c) => c.body);
const row = (name: string) => screen.getByRole('row', { name: new RegExp(`^${name}`) });
const eco = () => screen.findByRole('row', { name: /^Eco/ });

async function choose(
  user: ReturnType<typeof open>['user'],
  cell: string,
  value: string,
): Promise<void> {
  await user.click(screen.getByRole('combobox', { name: cell }));
  await user.click(await screen.findByRole('option', { name: value }));
}

describe('tab "Functions" of a model', () => {
  it('is the first tab and shows both control paths by group in words', async () => {
    open({ editor: false });
    await eco();
    expect(screen.getByRole('link', { name: 'Functions' })).toHaveAttribute('aria-current', 'page');
    expect(within(row('Eco')).getByText('Read/Write')).toBeInTheDocument();
    expect(within(row('Eco')).getByText('Read only')).toBeInTheDocument();
    expect(within(row('Sleep')).getAllByText('Spec not known')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Edit spec' })).not.toBeInTheDocument();
  });

  it('searches, and closes a group', async () => {
    const { user } = open();
    await eco();
    await user.click(screen.getByRole('button', { name: /Air flow/ }));
    expect(screen.queryByRole('row', { name: /^Swing/ })).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search functions' }), 'slee');
    expect(screen.queryByRole('row', { name: /^Eco/ })).not.toBeInTheDocument();
    expect(row('Sleep')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3 functions');
  });

  it('saves only the changed cells, with what the person saw', async () => {
    const { user, calls } = open({ api: { [`PUT ${SPECS}`]: specs } });
    await eco();
    await user.click(screen.getByRole('button', { name: 'Edit spec' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await choose(user, 'Sleep via app', 'Not supported');
    expect(screen.getByText('1 change not saved')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(puts(calls)).toEqual([
        {
          changes: [{ functionId: 2, controlPath: 'app', value: 'not_supported', seen: 'unknown' }],
        },
      ]),
    );
    expect(await screen.findByRole('button', { name: 'Edit spec' })).toBeInTheDocument();
  });

  it('keeps the draft in this browser until Cancel', async () => {
    const first = open();
    await eco();
    await first.user.click(screen.getByRole('button', { name: 'Edit spec' }));
    await choose(first.user, 'Sleep via remote', 'Read only');
    first.unmount();

    const { user } = open();
    await eco();
    expect(screen.getByText('1 change not saved')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Sleep via remote' })).toHaveTextContent(
      'Read only',
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Edit spec' })).toBeInTheDocument();
    expect(Object.keys(localStorage).filter((k) => k.startsWith('tmt:catalog-spec-draft'))).toEqual(
      [],
    );
  });

  it('asks before a link leaves unsaved changes', async () => {
    const { user } = open();
    await eco();
    await user.click(screen.getByRole('button', { name: 'Edit spec' }));
    await choose(user, 'Sleep via app', 'Read only');
    await user.click(screen.getByRole('link', { name: 'away' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(mockRouter.push).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Leave page' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/catalog'));
  });

  it('asks before Back leaves unsaved changes, and no more after Cancel', async () => {
    const browser = mockNavigation();
    const { user } = open();
    await eco();
    await user.click(screen.getByRole('button', { name: 'Edit spec' }));
    act(() => browser.back());
    expect(browser.left).toBe(1);
    await choose(user, 'Sleep via app', 'Read only');
    act(() => browser.back());
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByText(/This browser keeps them until you save/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Stay on page' }));
    expect(browser.left).toBe(1);
    expect(screen.getByText('1 change not saved')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    act(() => browser.back());
    expect(browser.left).toBe(2);
  });

  it('saves nothing after somebody else changed a cell, until mine is applied again', async () => {
    let theirs = false;
    const { user, calls } = open({
      api: {
        [`GET ${SPECS}`]: () =>
          theirs
            ? {
                ...specs,
                specs: [{ functionId: 2, controlPath: 'app', value: 'read_write' }],
              }
            : specs,
        [`PUT ${SPECS}`]: () => {
          if (theirs) return specs;
          theirs = true;
          return apiError(409, 'CATALOG_CHANGED', 'changed', {
            changedBy: LEAD,
            changedAt: '2026-12-22T01:00:00.000Z',
            cells: [{ functionId: 2, controlPath: 'app', value: 'read_write' }],
          });
        },
      },
    });
    await eco();
    await user.click(screen.getByRole('button', { name: 'Edit spec' }));
    await choose(user, 'Sleep via app', 'Not supported');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Demo Lead/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.click(await screen.findByRole('button', { name: 'Apply mine again' }));
    await waitFor(() => expect(puts(calls)).toHaveLength(2));
    expect(puts(calls)[1]).toEqual({
      changes: [{ functionId: 2, controlPath: 'app', value: 'not_supported', seen: 'read_write' }],
    });
  });

  it('marks the function a link points at and brings it into view', async () => {
    const scroll = jest.spyOn(Element.prototype, 'scrollIntoView');
    open({ query: '?function=2' });
    await eco();
    expect(row('Sleep')).toHaveAttribute('aria-current', 'true');
    expect(row('Sleep')).toHaveFocus();
    expect(scroll.mock.contexts).toContain(row('Sleep'));
    expect(row('Eco')).not.toHaveAttribute('aria-current');
  });
});
