import { describe, expect, it } from '@jest/globals';
import { assigneesOf, teamsOf } from './url-lists';

describe('teamsOf', () => {
  it('reads team ids and the "none" pick, "none" first', () => {
    expect(teamsOf('3,none,8')).toEqual(['none', 3, 8]);
    expect(teamsOf('8,3,3')).toEqual([8, 3]);
  });

  it('drops anything else and reads an empty parameter as no filter', () => {
    expect(teamsOf('abc,-2,0')).toEqual([]);
    expect(teamsOf('')).toEqual([]);
    expect(teamsOf(null)).toEqual([]);
  });
});

describe('assigneesOf', () => {
  it('reads me, none and ids, me first then none', () => {
    expect(assigneesOf('3,none,me,8')).toEqual(['me', 'none', 3, 8]);
    expect(assigneesOf('none,3')).toEqual(['none', 3]);
    expect(assigneesOf('3')).toEqual([3]);
    expect(assigneesOf('x')).toEqual([]);
    expect(assigneesOf(null)).toEqual([]);
  });
});
