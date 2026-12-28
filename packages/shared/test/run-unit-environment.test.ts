import { describe, expect, it } from '@jest/globals';
import {
  runUnitEnvDifferences,
  runUnitEnvironment,
  runUnitEnvPlace,
  runUnitFromEnvironment,
  type EnvEntryDTO,
  type RunUnitEnvEntry,
  type RunUnitEnvPlace,
} from '../src';

const READ = {
  classCode: 'ACU35X',
  swIndoor: 'SW-4120',
  swOutdoor: '',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: '',
};
const env = (rows: Record<string, string>): EnvEntryDTO[] =>
  Object.entries(rows).map(([label, value]) => ({ label, value }));

describe('runUnitEnvPlace', () => {
  it.each<[RunUnitEnvPlace, string[]]>([
    ['classCode', ['Unit model', 'UNIT-MODEL', 'unit  model:']],
    [
      'swIndoor',
      [
        'SW ID',
        'SW indoor',
        'SW IND',
        'Software ID',
        'Software indoor',
        'SW ID (indoor)',
        'SW indoor ID',
      ],
    ],
    [
      'swOutdoor',
      ['SW outdoor', 'SW OD', 'SW ODU', 'SW-ID ODU', 'Software outdoor', 'Software OD'],
    ],
    [
      'eepromIndoor',
      ['EEPROM', 'EEPROM ID', 'EEPROM indoor', 'EEPROM IND', 'EPROM', 'EPPROM ID', 'EPROM ID IND'],
    ],
    ['eepromOutdoor', ['EEPROM outdoor', 'EEPROM OD', 'EEPROM ODU', 'EPPROM OD ID', 'EPROM ODU']],
  ])('%s', (place, labels) => {
    for (const label of labels) expect([label, runUnitEnvPlace(label)]).toEqual([label, place]);
  });

  it('never takes a label that can mean something else', () => {
    const others = [
      'SW',
      'Software',
      'FW version',
      'Wi-Fi adapter',
      'Adapter SW ID',
      'Unit',
      'รุ่น',
    ];
    for (const label of others) expect([label, runUnitEnvPlace(label)]).toEqual([label, null]);
  });
});

describe('runUnitEnvironment', () => {
  it('fills rows that are empty, adds none and leaves the others', () => {
    const before = env({
      'Unit model': '',
      'SW ID': ' ',
      'SW OD': '',
      'FW version': '',
      Phone: 'A',
    });
    expect(runUnitEnvironment(before, [], READ)).toEqual({
      environment: env({
        'Unit model': 'ACU35X',
        'SW ID': 'SW-4120',
        'SW OD': '',
        'FW version': '',
        Phone: 'A',
      }),
      entries: [
        { label: 'Unit model', value: 'ACU35X', by: 'filled' },
        { label: 'SW ID', value: 'SW-4120', by: 'filled' },
      ],
      changed: [0, 1],
    });
  });

  it('remembers text that says the same, in its own spelling, and keeps other text', () => {
    const before = env({ 'Unit model': 'acu35x', 'SW ID': 'sw-4120', EEPROM: 'EE-9' });
    expect(runUnitEnvironment(before, [], READ)).toEqual({
      environment: before,
      entries: [
        { label: 'Unit model', value: 'acu35x', by: 'typed' },
        { label: 'SW ID', value: 'sw-4120', by: 'typed' },
      ],
      changed: [],
    });
  });

  const OLD: RunUnitEnvEntry[] = [
    { label: 'SW ID', value: 'SW-4119', by: 'filled' },
    { label: 'EEPROM', value: 'EE-2213', by: 'typed' },
  ];
  it('replaces the old reading, also when a person had typed it, and nothing that changed since', () => {
    const copied = env({ 'SW ID': 'SW-4119', EEPROM: 'EE-2213' });
    expect(runUnitEnvironment(copied, OLD, READ)).toMatchObject({
      environment: env({ 'SW ID': 'SW-4120', EEPROM: 'EE-2214' }),
      changed: [0, 1],
    });
    const edited = env({ 'SW ID': 'SW-4117', EEPROM: 'EE-2213' });
    expect(runUnitEnvironment(edited, OLD, READ).environment).toEqual(
      env({ 'SW ID': 'SW-4117', EEPROM: 'EE-2214' }),
    );
  });

  it('empties only what TMT filled in, when the unit is removed or a place is left empty', () => {
    const now = env({ 'SW ID': 'sw-4119', EEPROM: 'EE-2213' });
    expect(runUnitEnvironment(now, OLD, null)).toEqual({
      environment: env({ 'SW ID': '', EEPROM: 'EE-2213' }),
      entries: [],
      changed: [0],
    });
    const partial = { ...READ, swIndoor: '', eepromIndoor: '' };
    expect(runUnitEnvironment(now, OLD, partial)).toMatchObject({ changed: [0], entries: [] });
  });

  it('still knows after a second save which text it filled in', () => {
    const first = runUnitEnvironment(env({ 'SW ID': '' }), [], READ);
    const second = runUnitEnvironment(first.environment, first.entries, READ);
    expect(second).toMatchObject({ changed: [], entries: first.entries });
    const removed = runUnitEnvironment(second.environment, second.entries, null);
    expect(removed.environment).toEqual(env({ 'SW ID': '' }));
  });

  it('keeps apart two rows with one label, also when they say the same', () => {
    const rows = ['', 'sw-4120'].map((value) => ({ label: 'SW ID', value }));
    const { environment, entries } = runUnitEnvironment(rows, [], READ);
    expect(entries.map((e) => e.by)).toEqual(['filled', 'typed']);
    const removed = runUnitEnvironment(environment, entries, null);
    expect(removed.environment.map((e) => e.value)).toEqual(['', 'sw-4120']);
  });

  it('does not change what it is given', () => {
    const before = env({ 'SW ID': '' });
    runUnitEnvironment(before, [], READ);
    expect(before).toEqual(env({ 'SW ID': '' }));
  });
});

describe('runUnitEnvDifferences', () => {
  it('names text that says something else, but no spelling, empty row or place without a reading', () => {
    const now = env({
      'Unit model': 'ACU 35X',
      'SW ID': 'SW-4119',
      EEPROM: 'ee-2214',
      'SW OD': 'SW-1',
    });
    expect(runUnitEnvDifferences([...now, { label: 'EPROM', value: '' }], READ)).toEqual([
      { label: 'Unit model', place: 'classCode', environment: 'ACU 35X', read: 'ACU35X' },
      { label: 'SW ID', place: 'swIndoor', environment: 'SW-4119', read: 'SW-4120' },
    ]);
  });
});

describe('runUnitFromEnvironment', () => {
  it('offers the class and the IDs, not a text that cannot be an ID', () => {
    const now = env({ 'Unit model': 'ACU35X', 'SW ID': 'sw-4120', EEPROM: 'รอเช็ค', Phone: 'A' });
    expect(runUnitFromEnvironment(now)).toEqual({ ...READ, eepromIndoor: '' });
    expect(runUnitFromEnvironment(env({ 'SW ID': '', Phone: 'A' }))).toBeNull();
  });
});
