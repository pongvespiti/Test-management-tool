import { beforeEach, describe, expect, it } from '@jest/globals';
import { saveInHistory } from '@/lib/history-place';
import { readMatrixPlace, saveMatrixPlace } from './matrix-place';

describe('place in Function support', () => {
  beforeEach(() => window.history.replaceState(null, ''));

  it('comes back as it was saved, also for a server feature', () => {
    expect(readMatrixPlace()).toBeNull();
    const place = { modelId: 7, columnId: 's1', top: 90, left: 40 };
    saveMatrixPlace(place);
    expect(readMatrixPlace()).toEqual(place);
  });

  it('reads an entry without a kind as a function, and its 0 as the model', () => {
    const old = (functionId: unknown) => {
      saveInHistory('tmtMatrixPlace', { modelId: 7, functionId, top: 0, left: 0 });
      return readMatrixPlace()?.columnId;
    };
    expect(old(1)).toBe('1');
    expect(old(0)).toBe('model');
    expect(old('1')).toBeUndefined();
  });
});
