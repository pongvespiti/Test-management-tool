import { describe, expect, it } from '@jest/globals';
import {
  applyMine,
  EMPTY_MODEL,
  fieldsChangedByOthers,
  modelChanges,
  modelFormErrors,
  modelFormValues,
  toCreateBody,
} from './model-form-model';
import { makeModel } from './test-fixtures';

const opened = makeModel();
const typed = (patch: object) => ({ ...modelFormValues(opened), ...patch });

describe('model form', () => {
  it('names every missing field once', () => {
    expect(Object.keys(modelFormErrors(EMPTY_MODEL)).sort()).toEqual([
      'code',
      'gen',
      'marketStatus',
      'markets',
    ]);
  });

  it('refuses a code without ** and accepts a complete form', () => {
    expect(modelFormErrors(typed({ code: 'ACU25X' })).code).toMatch(/\*\*/);
    expect(modelFormErrors(typed({}))).toEqual({});
  });

  it('sends codes in upper case and an empty note as null', () => {
    expect(toCreateBody(typed({ code: ' ack**a ', markets: ['vn', 'TH'], sizeIds: [3] }))).toEqual({
      code: 'ACK**A',
      markets: ['TH', 'VN'],
      marketStatus: 'current',
      gen: 'Gen 4',
      remark: null,
      fitment: 'unknown',
      remoteCode: null,
      manualUrl: null,
      sizeIds: [3],
    });
  });

  it('keeps the remote and the manual only as they were typed, and refuses other links', () => {
    const filled = makeModel({ remoteCode: 'RC-10', manualUrl: 'https://example.com/m' });
    expect(modelChanges(filled, modelFormValues(filled))).toEqual({});
    const values = {
      ...modelFormValues(filled),
      remoteCode: ' ',
      manualUrl: '',
      fitment: 'option',
    };
    expect(modelChanges(filled, values as ReturnType<typeof modelFormValues>)).toEqual({
      remoteCode: null,
      manualUrl: null,
      fitment: 'option',
    });
    expect(Object.keys(modelFormErrors(typed({ manualUrl: 'javascript:alert(1)' })))).toEqual([
      'manualUrl',
    ]);
  });

  it('sends only what the person changed', () => {
    expect(modelChanges(opened, typed({}))).toEqual({});
    expect(modelChanges(opened, typed({ code: 'acu**x', markets: ['TW', 'TH'] }))).toEqual({});
    expect(modelChanges(opened, typed({ gen: 'Gen 5' }))).toEqual({ gen: 'Gen 5' });
    expect(modelChanges(makeModel({ remark: 'old' }), typed({ remark: '' }))).toEqual({
      remark: null,
    });
  });
});

describe('when somebody else saved first', () => {
  const fresh = makeModel({ marketStatus: 'discontinued', gen: 'Gen 5' });

  it('names what they changed', () => {
    expect(fieldsChangedByOthers(opened, fresh)).toEqual(['gen', 'marketStatus']);
  });

  it('puts only my own changes on top of theirs', () => {
    const { values, changes } = applyMine(opened, fresh, typed({ gen: 'Gen 6' }));
    expect(changes).toEqual({ gen: 'Gen 6' });
    expect(values).toMatchObject({ gen: 'Gen 6', marketStatus: 'discontinued' });
  });

  it('has nothing left to send when they made the same change', () => {
    expect(applyMine(opened, fresh, typed({ gen: 'Gen 5' })).changes).toEqual({});
  });
});
