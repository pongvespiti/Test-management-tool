import { describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type { Worksheet } from 'exceljs';
import { DEFAULT_RELEASE_GATE, emptyCounts } from '@tmt/shared';
import { releaseSummaryOf } from './release-summary.js';
import { releaseSummaryWorkbook } from './release-summary-xlsx.js';

async function read(buffer: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  return wb;
}

function rowsOf(ws: Worksheet): unknown[][] {
  const out: unknown[][] = [];
  ws.eachRow((row) => out.push((row.values as unknown[]).slice(1)));
  return out;
}

const data = releaseSummaryOf({
  release: { id: 1, name: 'R1' },
  builds: [{ id: 1, name: 'B1', builtDate: '2026-11-03' }],
  selectedBuildIds: [],
  notCounted: ['rejected'],
  defects: [
    {
      severity: 'major',
      status: 'open',
      foundInBuildId: 1,
      fixedInBuildId: null,
      source: { suite: 'Unit', section: 'Mode' },
    },
    { severity: 'minor', status: 'open', foundInBuildId: null, fixedInBuildId: null, source: null },
  ],
  progress: { ...emptyCounts(), ok: 3, ng: 1 },
  buildResults: new Map([[1, { ...emptyCounts(), ok: 3, ng: 1 }]]),
  gate: DEFAULT_RELEASE_GATE,
});

describe('releaseSummaryWorkbook', () => {
  it('writes the gate, the build table with its total and the source table', async () => {
    const wb = await read(await releaseSummaryWorkbook(data));
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Summary',
      'Per build',
      'By suite › section',
    ]);

    const summary = rowsOf(wb.getWorksheet('Summary')!);
    expect(summary[0]?.[0]).toBe('Release summary · R1');
    expect(summary).toContainEqual(['Quality gate: NOT READY']);
    expect(summary).toContainEqual(['Open Major ≤ 2', 1, 'Passed']);
    expect(summary).toContainEqual(['Pass rate ≥ 95%', '75%', 'Failed']);
    expect(summary).toContainEqual(['Not counted', 'Rejected']);

    const perBuild = rowsOf(wb.getWorksheet('Per build')!);
    expect(perBuild[0]).toEqual([
      'Build',
      'Tested from',
      'Critical',
      'Major',
      'Minor',
      'Trivial',
      'New',
      'Closed',
      'Still open',
      'Closure rate',
      'Pass rate',
    ]);
    expect(perBuild[1]).toEqual(['B1', '2026-11-03', 0, 1, 0, 0, 1, 0, 1, '0%', '75%']);
    expect(perBuild[2]?.slice(0, 1)).toEqual(['Total']);
    expect(perBuild.at(-1)).toEqual([
      'Defects not found in a build of this release (not in the rows)',
      1,
    ]);

    const source = rowsOf(wb.getWorksheet('By suite › section')!);
    expect(source[1]).toEqual(['Unit', 'Mode', 0, 1, 1]);
    expect(source.at(-1)).toEqual(['Defects not linked to a case', 1]);
  });
});
