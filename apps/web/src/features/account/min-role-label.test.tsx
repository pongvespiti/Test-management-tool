import { afterEach, describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { translate } from '@/lib/i18n';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { MinRoleLabel, minRoleHint, type CallerRole } from './min-role-label';

const en = (text: string, values?: Parameters<typeof translate>[2]) =>
  translate('en', text, values);
const builds: CallerRole = { minRole: 'tester', roleText: 'tester, manager or lead' };

describe('who may call an operation', () => {
  afterEach(() => {
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it('names every role of a fixed set, the lowest role of the others', () => {
    renderWithProviders(<MinRoleLabel {...builds} />);
    expect(screen.getByText('Project role: Tester, Manager or Lead')).toBeInTheDocument();
    expect(minRoleHint(builds, en)).toBe('Tester, Manager or Lead of the project');
    expect(minRoleHint({ minRole: 'tester', roleText: 'tester' }, en)).toBe(
      'testers and leads of the project',
    );
    expect(minRoleHint({ minRole: 'manager', roleText: 'manager' }, en)).toBe(
      'managers of the project',
    );
    expect(minRoleHint({ minRole: null, roleText: null }, en)).toBe('not documented');
  });

  it('words it in Thai', () => {
    window.localStorage.setItem('tmt.locale', 'th');
    renderWithProviders(<MinRoleLabel {...builds} />);
    expect(screen.getByText(/^บทบาทในโปรเจกต์: .+ หรือ .+$/)).toBeInTheDocument();
  });
});
