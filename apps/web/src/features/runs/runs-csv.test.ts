import { describe, expect, it } from '@jest/globals';
import { counts, makeRun } from './test-fixtures';
import { runsCsv } from './runs-csv';

describe('runsCsv', () => {
  it('writes a header and one row per run with plan, tester, dates, results and judgement', () => {
    const csv = runsCsv([
      makeRun({
        code: 'KR_01',
        dueDate: '2026-12-10',
        counts: counts({ ok: 3, ng: 1 }),
        judgement: 'not_pass',
        build: { id: 5, name: '1.0.0(2.0.0)' } as never,
      }),
      makeRun({ id: 8, code: 'EU_02', tester: null, testedDate: null, judgement: null }),
    ]);
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      'Test ID,Topic,Sub topic,Plan,Plan title,Plan status,Tester,Tested date,Due date,Build,OK,OK w/ cond.,NG,Blocked,N/T,N/A,untested,Pass rate,Judgement',
    );
    expect(lines[1]).toContain('KR_01,Unit operation test,Unit operation test,26TR-TEAM-11-001');
    expect(lines[1]).toContain('Alice Tester,2026-11-01,2026-12-10,1.0.0(2.0.0),3,0,1,0,0,0,');
    expect(lines[2]).toContain('EU_02');
    expect(lines[2]).toContain(',,,');
  });
});
