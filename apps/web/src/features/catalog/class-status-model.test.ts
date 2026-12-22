import { describe, expect, it } from '@jest/globals';
import {
  classesInUse,
  classStatusOf,
  classStatusSummary,
  retiredClasses,
  SAME_AS_MODEL,
  sizesText,
} from './class-status-model';
import { makeClass, makeModel } from './test-fixtures';

const retired = makeClass({ size: 71, marketStatus: 'new', retiredAt: '2026-12-10T00:00:00.000Z' });

describe('class status', () => {
  it('sends null for "Same as the model"', () => {
    expect(classStatusOf(SAME_AS_MODEL)).toBeNull();
    expect(classStatusOf('new')).toBe('new');
  });

  it('separates the classes in use from the retired ones', () => {
    const classes = [makeClass(), retired];
    expect(sizesText(classesInUse(classes))).toBe('25');
    expect(sizesText(retiredClasses(classes))).toBe('71');
  });

  it('tells which classes follow the model, without the retired ones', () => {
    const model = makeModel({
      classes: [
        makeClass(),
        makeClass({ size: 35 }),
        makeClass({ size: 60, marketStatus: 'new' }),
        retired,
      ],
    });
    const summary = classStatusSummary(model);
    expect(sizesText(summary.asModel)).toBe('25, 35');
    expect(summary.own.map((o) => [o.cls.size, o.status])).toEqual([[60, 'new']]);
  });
});
