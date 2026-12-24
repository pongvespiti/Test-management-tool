import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ListHistory } from '../list-history';
import { makeEntry } from '../test-fixtures';

describe('history of the list of app versions', () => {
  it('asks for the version rows and says the change with its reason', async () => {
    const { calls } = mockApi({
      'GET /catalog/history': [
        makeEntry({
          entityType: 'app_version',
          entityId: 8,
          modelId: null,
          before: { versionName: '1.1.8', targetOn: '2027-01-20' },
          after: { versionName: '1.1.8', targetOn: '2027-02-03' },
          reason: 'The test took longer.',
        }),
      ],
    });
    renderWithProviders(<ListHistory entityType="app_version" />);
    expect(
      await screen.findByText('Planned release of 1.1.8: Jan 20, 2027 to Feb 3, 2027'),
    ).toBeInTheDocument();
    expect(screen.getByText('The test took longer.')).toBeInTheDocument();
    expect(calls.at(-1)!.query.get('entityType')).toBe('app_version');
  });
});
