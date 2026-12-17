import { describe, expect, it } from '@jest/globals';
import { moreContent, moreGroups } from './case-more-model';
import { alice, bob, makeRun, makeRunCase } from './test-fixtures';

const run = makeRun({
  suite: {
    ...makeRun().suite,
    fieldDefs: [
      { key: 'fw', label: 'Firmware target', type: 'text', showInTable: false },
      { key: 'cls', label: 'Priority class', type: 'text', showInTable: false },
    ],
  },
});

describe('moreContent / moreGroups', () => {
  it('has no groups for a case with none of the extra data', () => {
    const c = moreContent(makeRunCase({ references: null, caseRemark: null }), run, alice, alice);
    expect(moreGroups(c)).toEqual([]);
  });

  it('lists the owner only when it is not the author', () => {
    const rc = makeRunCase({ references: null });
    expect(moreGroups(moreContent(rc, run, alice, alice))).toEqual([]);
    expect(moreGroups(moreContent(rc, run, alice, bob))).toEqual([{ key: 'owner', count: null }]);
    expect(moreContent(rc, run, null, bob).owner).toEqual(bob);
    expect(moreContent(rc, run, alice, null).owner).toBeNull();
  });

  it('counts references and filled custom fields, and skips blank ones', () => {
    const rc = makeRunCase({
      references: 'REQ-1, req 2; REQ-1',
      custom: { fw: '1.0.0-rc2', cls: '  ' },
      caseRemark: 'Use the remote',
    });
    const c = moreContent(rc, run, alice, alice);
    expect(c.references).toEqual(['REQ-1', 'REQ-2']);
    expect(c.custom.map((f) => f.def.key)).toEqual(['fw']);
    expect(moreGroups(c)).toEqual([
      { key: 'references', count: 2 },
      { key: 'custom', count: 1 },
      { key: 'note', count: null },
    ]);
  });

  it('ignores a case note that is only white space', () => {
    expect(
      moreContent(makeRunCase({ references: null, caseRemark: ' \n' }), run, alice, alice).note,
    ).toBeNull();
  });
});
