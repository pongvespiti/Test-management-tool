import { describe, expect, it } from '@jest/globals';
import {
  renameEnvSchema,
  renameInDimensions,
  renameInEntries,
  renameInSummaryView,
  renameInTemplate,
  type EnvDimension,
} from '../src';

const dims = (): EnvDimension[] => [
  {
    label: 'Platform',
    parent: null,
    values: [
      { value: 'Android', parent: null },
      { value: 'iOS', parent: null },
    ],
  },
  {
    label: 'OS ver',
    parent: 'Platform',
    values: [
      { value: '18', parent: 'iOS' },
      { value: '15', parent: 'Android' },
      { value: '18', parent: 'Android' },
    ],
  },
  { label: 'Appearance', parent: null, values: [{ value: 'Dark', parent: null }] },
];

describe('renaming an environment list', () => {
  it('renames the list and the lists that depend on it', () => {
    const out = renameInDimensions(dims(), { kind: 'list', from: 'platform', to: ' OS family ' });
    expect('dimensions' in out && out.dimensions.map((d) => [d.label, d.parent])).toEqual([
      ['OS family', null],
      ['OS ver', 'OS family'],
      ['Appearance', null],
    ]);
  });

  it('refuses unknown, taken and unchanged names but allows a change of case', () => {
    expect(renameInDimensions(dims(), { kind: 'list', from: 'Theme', to: 'X' })).toEqual({
      error: 'LIST_NOT_FOUND',
    });
    expect(renameInDimensions(dims(), { kind: 'list', from: 'Appearance', to: 'os VER' })).toEqual({
      error: 'NAME_TAKEN',
    });
    expect(
      renameInDimensions(dims(), { kind: 'list', from: 'Appearance', to: 'Appearance' }),
    ).toEqual({ error: 'SAME_NAME' });
    const out = renameInDimensions(dims(), { kind: 'list', from: 'Appearance', to: 'appearance' });
    expect('dimensions' in out && out.dimensions[2]!.label).toBe('appearance');
  });
});

describe('renaming an environment value', () => {
  it('renames the value and its children', () => {
    const out = renameInDimensions(dims(), {
      kind: 'value',
      list: 'Platform',
      from: 'ios',
      to: 'iPadOS',
    });
    expect('dimensions' in out && out.dimensions[0]!.values.map((v) => v.value)).toEqual([
      'Android',
      'iPadOS',
    ]);
    expect('dimensions' in out && out.dimensions[1]!.values[0]).toEqual({
      value: '18',
      parent: 'iPadOS',
    });
  });

  it('renames a value under every parent and refuses a clash under the same parent', () => {
    const all = renameInDimensions(dims(), {
      kind: 'value',
      list: 'OS ver',
      from: '18',
      to: '18.1',
    });
    expect('dimensions' in all && all.dimensions[1]!.values.map((v) => v.value)).toEqual([
      '18.1',
      '15',
      '18.1',
    ]);
    expect(
      renameInDimensions(dims(), { kind: 'value', list: 'OS ver', from: '15', to: '18' }),
    ).toEqual({ error: 'NAME_TAKEN' });
    expect(
      renameInDimensions(dims(), { kind: 'value', list: 'Appearance', from: 'Light', to: 'L' }),
    ).toEqual({ error: 'VALUE_NOT_FOUND' });
    expect(
      renameInDimensions(dims(), { kind: 'value', list: 'Theme', from: 'Dark', to: 'D' }),
    ).toEqual({ error: 'LIST_NOT_FOUND' });
  });
});

describe('renaming in stored data', () => {
  const entries = [
    { label: 'appearance', value: 'dark' },
    { label: 'Platform', value: 'iOS' },
  ];

  it('rewrites run environments', () => {
    expect(
      renameInEntries(entries, { kind: 'list', from: 'Appearance', to: 'Theme' }).entries[0],
    ).toEqual({ label: 'Theme', value: 'dark' });
    const v = renameInEntries(entries, {
      kind: 'value',
      list: 'Appearance',
      from: 'Dark',
      to: 'Dark mode',
    });
    expect(v).toEqual({
      changed: true,
      entries: [
        { label: 'appearance', value: 'Dark mode' },
        { label: 'Platform', value: 'iOS' },
      ],
    });
    expect(renameInEntries(entries, { kind: 'list', from: 'Router', to: 'AP' }).changed).toBe(
      false,
    );
  });

  it('rewrites suite templates for list names only', () => {
    expect(
      renameInTemplate(['Platform', 'Appearance'], {
        kind: 'list',
        from: 'appearance',
        to: 'Theme',
      }),
    ).toEqual({ labels: ['Platform', 'Theme'], changed: true });
    expect(
      renameInTemplate(['Appearance'], { kind: 'value', list: 'Appearance', from: 'a', to: 'b' }),
    ).toEqual({ labels: ['Appearance'], changed: false });
  });

  it('rewrites saved summary views', () => {
    const config = {
      rows: ['Platform', 'Appearance'],
      cols: ['@build'],
      filters: { Appearance: ['Dark'] },
    };
    expect(renameInSummaryView(config, { kind: 'list', from: 'Appearance', to: 'Theme' })).toEqual({
      changed: true,
      config: { rows: ['Platform', 'Theme'], cols: ['@build'], filters: { Theme: ['Dark'] } },
    });
    expect(
      renameInSummaryView(config, { kind: 'value', list: 'Appearance', from: 'dark', to: 'Night' })
        .config.filters,
    ).toEqual({ Appearance: ['Night'] });
  });

  it('validates the request', () => {
    expect(renameEnvSchema.safeParse({ kind: 'list', from: 'A', to: '' }).success).toBe(false);
    expect(
      renameEnvSchema.safeParse({ kind: 'value', list: 'A', from: 'x', to: 'y' }).success,
    ).toBe(true);
  });
});
