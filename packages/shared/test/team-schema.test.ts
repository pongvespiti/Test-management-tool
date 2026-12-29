import { describe, expect, it } from '@jest/globals';
import { teamAssignRunsSchema, teamFiltersSchema, teamRunsQuerySchema } from '../src/schemas/team';

describe('team schemas', () => {
  it('reads the release choice from the query', () => {
    expect(teamFiltersSchema.parse({})).toEqual({ view: 'all' });
    expect(teamFiltersSchema.parse({ release: '3', noDue: 'true' })).toMatchObject({
      release: 3,
      noDue: true,
    });
    expect(teamFiltersSchema.parse({ release: 'none' }).release).toBe('none');
    expect(teamFiltersSchema.safeParse({ release: 'old' }).success).toBe(false);
    expect(teamRunsQuerySchema.parse({})).toMatchObject({ sort: 'group', page: 1 });
  });

  it('wants what the sender saw, and tells a date to keep from one to clear', () => {
    const item = { runId: 1, expectedTesterId: null, expectedDueDate: null, testerId: null };
    const parse = (value: object) => teamAssignRunsSchema.safeParse({ items: [value] });
    expect(parse(item).data!.items[0]!.dueDate).toBeUndefined();
    expect(parse({ ...item, dueDate: '' }).data!.items[0]!.dueDate).toBeNull();
    for (const key of ['expectedTesterId', 'expectedDueDate', 'testerId']) {
      const { [key as keyof typeof item]: _, ...rest } = item;
      expect(parse(rest).success).toBe(false);
    }
    expect(teamAssignRunsSchema.safeParse({ items: [] }).success).toBe(false);
  });
});
