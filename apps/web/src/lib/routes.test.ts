import { describe, expect, it } from '@jest/globals';
import { isUnder, routes, toQueryString } from './routes';

describe('routes', () => {
  it('builds project paths', () => {
    expect(routes.project(3)).toBe('/projects/3');
    expect(routes.plan(3, 9)).toBe('/projects/3/plans/9');
    expect(routes.runReport(3, 7)).toBe('/projects/3/runs/7/report');
    expect(routes.settingsTemplates(3)).toBe('/projects/3/settings/templates');
  });

  it('adds only meaningful query parameters', () => {
    expect(routes.cases(3)).toBe('/projects/3/cases');
    expect(routes.cases(3, { suite: 2, q: 'power on', section: null })).toBe(
      '/projects/3/cases?suite=2&q=power+on',
    );
    expect(routes.run(3, 7, { case: 11 })).toBe('/projects/3/runs/7?case=11');
    expect(routes.run(3, 7, { case: 11, step: 2 })).toBe('/projects/3/runs/7?case=11&step=2');
    expect(routes.run(3, 7, { case: 11, step: null })).toBe('/projects/3/runs/7?case=11');
  });

  it('keeps the release in the links to Team and My work', () => {
    expect(routes.team(3, { release: 5 })).toBe('/projects/3/team?release=5');
    expect(routes.team(3, { release: null })).toBe('/projects/3/team');
    expect(routes.myWork(3, { user: 5, release: 4 })).toBe('/projects/3/my-work?user=5&release=4');
    expect(routes.myWork(3, { user: 5, release: null })).toBe('/projects/3/my-work?user=5');
  });

  it('builds the links of Compare', () => {
    expect(routes.catalogCompare()).toBe('/catalog/compare');
    expect(routes.catalogCompare({ q: 'SW-4121' })).toBe('/catalog/compare?q=SW-4121');
    expect(routes.catalogCompareFunctions({ sw: 'SW 41/2' })).toBe(
      '/catalog/compare/functions?sw=SW+41%2F2',
    );
    expect(routes.catalogCompareFunctions({ models: [3, 7] })).toBe(
      '/catalog/compare/functions?models=3%2C7',
    );
    expect(routes.catalogCompareFunctions({ models: [3], version: 8 })).toBe(
      '/catalog/compare/functions?models=3&version=8',
    );
    expect(routes.catalogCompareFunctions({ models: [3], version: null })).toBe(
      '/catalog/compare/functions?models=3',
    );
  });

  it('keeps the login back-link except for the start page', () => {
    expect(routes.login()).toBe('/login');
    expect(routes.login('/')).toBe('/login');
    expect(routes.login('/projects/3?x=1')).toBe('/login?next=%2Fprojects%2F3%3Fx%3D1');
  });

  it('serialises query strings and prefix matches', () => {
    expect(toQueryString({ a: 1, b: '', c: null, d: false, e: true })).toBe('?a=1&e=true');
    expect(toQueryString()).toBe('');
    expect(isUnder('/projects/3/plans/9', '/projects/3/plans')).toBe(true);
    expect(isUnder('/projects/3/plansx', '/projects/3/plans')).toBe(false);
  });
});
