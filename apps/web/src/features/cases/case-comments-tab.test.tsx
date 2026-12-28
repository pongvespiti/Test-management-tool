import { afterEach, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { setCurrentLocale } from '@/lib/i18n/current';
import { makeProject, renderWithProviders } from '@/test/render';
import { CaseCommentsTab } from './case-comments-tab';
import { mockApi } from './test-utils';

afterEach(() => {
  localStorage.clear();
  setCurrentLocale('en');
});

it('says on its button what the button does, in Thai too', async () => {
  setCurrentLocale('th');
  localStorage.setItem('tmt.locale', 'th');
  mockApi({ 'GET /projects/3/comments': [] });
  renderWithProviders(<CaseCommentsTab caseId={5} />, {
    project: makeProject({ myRole: 'tester' }),
  });
  expect(await screen.findByRole('button', { name: 'ส่งความคิดเห็น' })).toBeDisabled();
});
