import { afterEach, expect, it } from '@jest/globals';
import type { PlanDTO } from '@tmt/shared';
import { screen } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { makeProject, renderWithProviders } from '@/test/render';
import { ReportComments } from './report-comments';

afterEach(() => {
  localStorage.clear();
  setCurrentLocale('en');
});

it('says on its button what the button does, in Thai too', async () => {
  setCurrentLocale('th');
  localStorage.setItem('tmt.locale', 'th');
  mockApi({ 'GET /projects/3/comments': [] });
  renderWithProviders(
    <ReportComments plan={{ id: 9 } as PlanDTO} topic="Eco" review={undefined} />,
    { project: makeProject({ myRole: 'lead' }) },
  );
  expect(await screen.findByRole('button', { name: 'ส่งความคิดเห็น' })).toBeDisabled();
});
