import { describe, expect, it } from '@jest/globals';
import { isNavItemActive, navSections, projectNav } from './nav-config';

const ALL = () => true;
/** What a tester may do (no team, suites, templates, integrations or members admin). */
const TESTER = (p: string) =>
  !['viewTeam', 'manageSuites', 'manageTemplates', 'manageIntegrations', 'manageMembers'].includes(
    p,
  );
const MANAGER = (p: string) => p === 'viewTeam';
const NO_PROPOSALS = { propose: false };
const items = (can: (p: string) => boolean) =>
  projectNav(3, can, NO_PROPOSALS).map((s) => [s.title, s.items.map((i) => i.label)]);

describe('navigation config', () => {
  it('groups the project menu as approved', () => {
    expect(items(ALL)).toEqual([
      ['Overview', ['Dashboard', 'Reports']],
      ['Testing', ['My work', 'Test plans', 'Test runs', 'Exploratory', 'Defects']],
      ['Planning', ['Releases', 'Team']],
      ['Lab', ['Devices', 'Test stands']],
      ['Library', ['Test cases', 'Requirements', 'Shared steps', 'Case sets', 'Case reviews']],
      ['Products', ['AC models', 'Function support', 'App support plan', 'Compare SW/EEPROM']],
      ['Project settings', ['Members', 'Suites & fields', 'Settings']],
    ]);
  });

  it('hides what a role cannot use', () => {
    const tester = Object.fromEntries(items(TESTER));
    expect(tester['Planning']).toEqual(['Releases']);
    expect(tester['Project settings']).toEqual(['Members']);
    const manager = Object.fromEntries(items(MANAGER));
    expect(manager['Planning']).toEqual(['Releases', 'Team']);
    expect(manager['Project settings']).toEqual(['Members']);
    const onlyTemplates = Object.fromEntries(items((p) => p === 'manageTemplates'));
    expect(onlyTemplates['Project settings']).toEqual(['Members', 'Settings']);
  });

  it('keeps moved pages under their new menu item', () => {
    const all = projectNav(3, ALL, NO_PROPOSALS).flatMap((s) => s.items);
    const find = (label: string) => all.find((i) => i.label === label)!;
    expect(isNavItemActive('/projects/3/settings/environment', find('Devices'))).toBe(true);
    expect(isNavItemActive('/projects/3/settings/templates', find('Settings'))).toBe(true);
    expect(isNavItemActive('/projects/3/settings/integrations', find('Settings'))).toBe(true);
    expect(isNavItemActive('/projects/3/import', find('Test cases'))).toBe(true);
    expect(find('Case reviews').href).toBe('/projects/3/reviews');
    expect(all.map((i) => i.label)).not.toContain('Import from Excel');
    expect(all.map((i) => i.label)).not.toContain('Device library');
  });

  it('marks the shared products and keeps a model page under AC models', () => {
    const products = projectNav(3, ALL, NO_PROPOSALS).find((s) => s.title === 'Products')!;
    expect(products.allProjects).toBe(true);
    expect(products.items[0]!.href).toBe('/catalog');
    expect(isNavItemActive('/catalog/7', products.items[0]!)).toBe(true);
    const [models, support, plan, compare] = products.items;
    expect(support!.href).toBe('/catalog/functions');
    expect(isNavItemActive('/catalog/functions', support!)).toBe(true);
    expect(isNavItemActive('/catalog/functions', models!)).toBe(false);
    expect(products.items.filter((i) => isNavItemActive('/catalog/app-support', i))).toEqual([
      plan,
    ]);
    expect(compare!.label).toBe('Compare SW/EEPROM');
    for (const path of ['/catalog/compare', '/catalog/compare/functions'])
      expect(products.items.filter((i) => isNavItemActive(path, i))).toEqual([compare]);
    expect(projectNav(3, ALL, NO_PROPOSALS).filter((s) => s.allProjects)).toHaveLength(1);
  });

  it('has the approvals with their count for people who propose, with and without a project', () => {
    for (const projectId of [3, null]) {
      const products = (propose: boolean) =>
        navSections(projectId, false, ALL, { propose, waiting: 4 }).find(
          (s) => s.title === 'Products',
        )!.items;
      const entry = products(true).at(-1)!;
      expect(entry).toMatchObject({
        label: 'Model data approvals',
        href: '/catalog/approvals',
        waiting: 4,
      });
      expect(products(true).filter((i) => isNavItemActive('/catalog/approvals', i))).toEqual([
        entry,
      ]);
      expect(products(false).map((i) => i.label)).not.toContain('Model data approvals');
      expect(products(false).filter((i) => isNavItemActive('/catalog/approvals', i))).toEqual([]);
    }
  });

  it('shows technicians the test stands only', () => {
    const sections = navSections(3, false, ALL, NO_PROPOSALS, true);
    expect(sections.map((s) => s.title)).toEqual(['Lab']);
    expect(sections[0]!.items.map((i) => [i.label, i.href])).toEqual([['Test stands', '/stands']]);
  });

  it('shows the products first, then the workspace outside projects, and the admin section to admins only', () => {
    expect(navSections(null, false, ALL, NO_PROPOSALS).map((s) => s.title)).toEqual([
      'Products',
      'Workspace',
    ]);
    expect(navSections(null, true, ALL, NO_PROPOSALS).map((s) => s.title)).toEqual([
      'Products',
      'Workspace',
      'Admin',
    ]);
    expect(
      navSections(3, true, ALL, NO_PROPOSALS)
        .map((s) => s.title)
        .at(-1),
    ).toBe('Admin');
  });

  it('marks the dashboard only on exact match and keeps plans and runs apart', () => {
    const all = projectNav(3, ALL, NO_PROPOSALS).flatMap((s) => s.items);
    const dashboard = all.find((i) => i.label === 'Dashboard')!;
    const plans = all.find((i) => i.label === 'Test plans')!;
    const runs = all.find((i) => i.label === 'Test runs')!;
    expect(isNavItemActive('/projects/3', dashboard)).toBe(true);
    expect(isNavItemActive('/projects/3/plans', dashboard)).toBe(false);
    expect(isNavItemActive('/projects/3/plans/5', plans)).toBe(true);
    expect(isNavItemActive('/projects/3/runs', runs)).toBe(true);
    expect(isNavItemActive('/projects/3/runs/7/report', runs)).toBe(true);
    expect(isNavItemActive('/projects/3/runs/7/report', plans)).toBe(false);
  });
});
