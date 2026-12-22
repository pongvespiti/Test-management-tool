import { describe, expect, it } from '@jest/globals';
import { ApiError } from '@/services/client';
import {
  changedDetails,
  codeTakenText,
  inUseDetails,
  sizeRetiredText,
  sizeTakenText,
} from './catalog-errors';

const t = (text: string, values: object = {}) =>
  text.replace(/\{(\w+)\}/g, (_m, key: string) => String((values as Record<string, unknown>)[key]));

describe('catalog errors', () => {
  it('words a taken code and size with the value from the server', () => {
    expect(codeTakenText(new ApiError(409, 'CATALOG_CODE_TAKEN', '', { code: 'ACU25X' }), t)).toBe(
      'ACU25X is already in the catalog',
    );
    expect(sizeTakenText(new ApiError(409, 'CATALOG_SIZE_TAKEN', '', { size: 71 }), t)).toBe(
      'Class 71 is already in the list',
    );
    expect(sizeRetiredText(new ApiError(422, 'CATALOG_SIZE_RETIRED', ''), t)).toMatch(/retired/);
  });

  it('gives the details of a changed record and of one in use', () => {
    expect(inUseDetails(new ApiError(409, 'CATALOG_IN_USE', '', { count: 3 }))).toEqual({
      count: 3,
    });
    expect(changedDetails(new ApiError(409, 'CATALOG_CHANGED', ''))).toEqual({});
  });

  it('leaves every other error alone', () => {
    const other = new ApiError(500, 'INTERNAL', '');
    expect(codeTakenText(other, t)).toBeNull();
    expect(sizeTakenText(new Error('x'), t)).toBeNull();
    expect(sizeRetiredText(other, t)).toBeNull();
    expect(changedDetails(other)).toBeNull();
    expect(inUseDetails(other)).toBeNull();
  });
});
