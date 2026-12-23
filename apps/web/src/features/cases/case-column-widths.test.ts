import { describe, expect, it } from '@jest/globals';
import { columnWidths, widthLimits, widthNeeded, type ColumnSet } from './case-column-widths';

const PLAIN = ['id', 'priority', 'title', 'type', 'owner', 'status', 'updated'];
const set = (ids: string[], more: Partial<ColumnSet> = {}): ColumnSet => ({
  ids,
  selectable: true,
  hasCodes: false,
  natural: {},
  ...more,
});
const total = (widths: Record<string, number>) =>
  36 + Object.values(widths).reduce((a, b) => a + b, 0);

describe('columnWidths', () => {
  it('gives the title the room the other columns leave, down to its floor', () => {
    const wide = columnWidths(set(PLAIN), {}, 900, false);
    expect(total(wide)).toBe(900);
    expect(columnWidths(set(PLAIN), {}, 400, false).title).toBe(116);
  });

  it('changes only the column with a width of its own, so the others do not jump', () => {
    const auto = columnWidths(set(PLAIN), {}, 900, false);
    expect(columnWidths(set(PLAIN), { status: 150 }, 900, false)).toEqual({ ...auto, status: 150 });
  });

  it('keeps a saved width inside the limits', () => {
    const widths = columnWidths(set(PLAIN), { title: 99_999, id: 1 }, 900, false);
    expect(widths).toMatchObject({ title: 2000, id: 64 });
  });

  it('never gives the title more by itself than a drag may, on the widest page', () => {
    const { title } = columnWidths(set(['id', 'title']), {}, 1680, false);
    expect(title).toBeLessThanOrEqual(widthLimits('title').max);
  });

  it('makes room for the longest ID, type and status on the page, and for a code', () => {
    const natural = { id: 130, status: 119.4 };
    const widths = columnWidths(set(PLAIN, { natural }), {}, 900, false);
    expect(widths).toMatchObject({ id: 146, status: 136 });
    expect(columnWidths(set(PLAIN, { hasCodes: true }), {}, 900, false).id).toBe(92);
  });

  it('keeps the time on one line and shows only the avatar with the fields under the title', () => {
    const natural = { updated: 96 };
    const ids = set(PLAIN, { natural });
    expect(columnWidths(ids, {}, 900, true)).toMatchObject({ updated: 112, owner: 80 });
    expect(columnWidths(ids, {}, 900, false)).toMatchObject({ updated: 90, owner: 120 });
  });

  it('shares spare room between the title and the field columns', () => {
    const ids = [...PLAIN, 'field:a', 'field:b'];
    const needs = widthNeeded(set(ids), {});
    const tight = columnWidths(set(ids), {}, needs, false);
    expect(tight).toMatchObject({ title: 180, 'field:a': 88 });
    const roomy = columnWidths(set(ids), {}, needs + 400, false);
    expect(roomy['field:a']).toBe(188);
    expect(total(roomy)).toBe(needs + 400);
  });
});

describe('widthNeeded', () => {
  it('counts the widths of the person, in their limits, instead of the floors', () => {
    const ids = ['id', 'title', 'field:a'];
    expect(widthNeeded(set(ids), {})).toBe(36 + 76 + 180 + 88);
    expect(widthNeeded(set(ids), { 'field:a': 300, 'field:b': 500 })).toBe(36 + 76 + 180 + 300);
    expect(widthNeeded(set(ids, { selectable: false }), { title: 9999 })).toBe(76 + 2000 + 88);
  });
});
