import { afterEach, describe, expect, it } from '@jest/globals';
import { setCurrentLocale } from '@/lib/i18n/current';
import { ApiError } from '@/services/client';
import { errorMessage } from './notify';

describe('errorMessage', () => {
  afterEach(() => setCurrentLocale('en'));

  it('shows the API message as it came in English', () => {
    expect(errorMessage(new ApiError(404, 'NOT_FOUND', 'Test plan not found'))).toBe(
      'Test plan not found',
    );
  });

  it('shows a known API message in Thai, and any other error as it is', () => {
    setCurrentLocale('th');
    expect(errorMessage(new ApiError(404, 'NOT_FOUND', 'Test plan not found'))).toBe(
      'ไม่พบแผนทดสอบ',
    );
    expect(errorMessage(new Error('Network down'))).toBe('Network down');
  });
});
