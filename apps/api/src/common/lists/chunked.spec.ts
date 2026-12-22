import { describe, expect, it } from '@jest/globals';
import { chunked } from './chunked.js';

describe('chunked', () => {
  it('keeps the order and gives no empty part', () => {
    expect([...chunked([1, 2, 3, 4, 5], 2)]).toEqual([[1, 2], [3, 4], [5]]);
    expect([...chunked([1, 2], 2)]).toEqual([[1, 2]]);
    expect([...chunked([])]).toEqual([]);
  });
});
