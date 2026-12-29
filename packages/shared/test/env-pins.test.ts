import { describe, expect, it } from '@jest/globals';
import { MAX_ENV_PINS } from '../src/constants';
import { createSuiteSchema, updateSuiteSchema } from '../src/schemas/library';
import { pinnedEnv, prunePins } from '../src/logic/env-dimensions';

const env = ['Unit model', 'OS version', 'Adapter', 'Phone', 'Router'].map((label) => ({ label }));
const labels = (list: { label: string }[]) => list.map((e) => e.label);

describe('pinnedEnv', () => {
  it('shows the first values when nothing is pinned', () => {
    expect(labels(pinnedEnv(env, [], MAX_ENV_PINS))).toEqual(labels(env.slice(0, 4)));
  });

  it('shows the pinned values in pin order and skips a label the run lacks', () => {
    expect(labels(pinnedEnv(env, ['router', 'Gone', 'Phone'], MAX_ENV_PINS))).toEqual([
      'Router',
      'Phone',
    ]);
  });
});

describe('prunePins', () => {
  it('keeps only template labels, spelled as the template does', () => {
    expect(prunePins(['phone', 'Gone'], ['Phone', 'OS'])).toEqual(['Phone']);
  });
});

describe('suite schema pins', () => {
  it('takes four at most, each once', () => {
    expect(updateSuiteSchema.safeParse({ envPins: ['a', 'b', 'c', 'd'] }).success).toBe(true);
    expect(updateSuiteSchema.safeParse({ envPins: ['a', 'b', 'c', 'd', 'e'] }).success).toBe(false);
    expect(updateSuiteSchema.safeParse({ envPins: ['a', 'A'] }).success).toBe(false);
  });

  it('starts a suite without pins', () => {
    expect(createSuiteSchema.parse({ name: 'S', prefix: 'S' }).envPins).toEqual([]);
  });
});
