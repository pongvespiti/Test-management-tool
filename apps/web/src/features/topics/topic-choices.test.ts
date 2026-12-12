import { describe, expect, it } from '@jest/globals';
import { topicChoicesOf } from './topic-choices';
import { nextTopicSuite } from './topic-suite-filter';

const suites = [
  { id: 1, name: 'Unit operation test', topic: 'System test' },
  { id: 2, name: 'Energy demand long run test', topic: ' system test ' },
  { id: 3, name: 'App GUI test', topic: null },
  { id: 4, name: 'Modbus', topic: '' },
];

describe('topicChoicesOf', () => {
  it('groups suites under their topic, ignoring case and spaces', () => {
    expect(topicChoicesOf(suites)).toEqual([
      {
        topic: 'System test',
        suites: [
          { id: 1, name: 'Unit operation test' },
          { id: 2, name: 'Energy demand long run test' },
        ],
      },
      { topic: 'App GUI test', suites: [{ id: 3, name: 'App GUI test' }] },
      { topic: 'Modbus', suites: [{ id: 4, name: 'Modbus' }] },
    ]);
  });
});

describe('nextTopicSuite', () => {
  const choices = topicChoicesOf(suites);
  it('keeps a sub-topic that belongs to the chosen topic and drops one that does not', () => {
    const current = { topic: null, suiteId: 3 };
    expect(nextTopicSuite(choices, current, { topic: 'App GUI test' })).toEqual({
      topic: 'App GUI test',
      suiteId: 3,
    });
    expect(nextTopicSuite(choices, current, { topic: 'system TEST' })).toEqual({
      topic: 'system TEST',
      suiteId: null,
    });
  });
  it('clears with null', () => {
    expect(nextTopicSuite(choices, { topic: 'Modbus', suiteId: 4 }, { topic: null })).toEqual({
      topic: null,
      suiteId: 4,
    });
  });
});
