import { describe, expect, it } from '@jest/globals';
import { teamsOf } from './url-lists';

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
