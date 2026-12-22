/** Function support as a workbook: who may have it, its filters, and what stands in the file. */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type {
  CatalogControlPath,
  CatalogFunctionDTO,
  CatalogModelDetailDTO,
  CatalogSpecValue,
} from '@tmt/shared';
import { catalogSnapshot } from './catalog-helpers.js';
import {
  binary,
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const URL = '/catalog/function-matrix/export.xlsx';
const HOSTILE = '=1+1';

let t: TestApp;
let lead: Client;
let eco: CatalogFunctionDTO;
let swing: CatalogFunctionDTO;

beforeAll(async () => {
  t = await createTestApp();
  const leadId = (await createUser(t.prisma, 'lead')).id;
  const viewerId = (await createUser(t.prisma, 'viewer')).id;
  await createUser(t.prisma, 'technician', { isTechnician: true });
  await createProject(t.prisma, 'FSX', [
    { userId: leadId, role: 'lead' },
    { userId: viewerId, role: 'viewer' },
  ]);
  lead = await login(t, 'lead');
  eco = await addFunction('Comfort', 'Eco');
  await addFunction('Comfort', HOSTILE);
  swing = await addFunction('Air flow', 'Swing');
  await addModel('ACA**X', ['TH'], [eco, 'remote', 'read_only'], [swing, 'app', 'not_supported']);
  await addModel('ACB**X', ['VN'], [eco, 'remote', 'read_write']);
  await addModel('ACK**D', ['TH', 'VN']);
});
afterAll(() => t.close());

const addFunction = async (groupName: string, name: string) =>
  expectBody<CatalogFunctionDTO>(await lead.post('/catalog/functions', { groupName, name }), 201);

async function addModel(
  code: string,
  markets: string[],
  ...cells: [CatalogFunctionDTO, CatalogControlPath, CatalogSpecValue][]
): Promise<void> {
  const body = { code, markets, marketStatus: 'current', gen: 'G1', sizeIds: [] };
  const { id } = expectBody<CatalogModelDetailDTO>(await lead.post('/catalog/models', body), 201);
  if (cells.length === 0) return;
  const changes = cells.map(([f, controlPath, value]) => ({
    functionId: f.id,
    controlPath,
    value,
    seen: 'unknown',
  }));
  expectBody(await lead.put(`/catalog/models/${id}/specs`, { changes }), 200);
}

/** The sheets of a download as rows of text. */
async function download(query: Record<string, string> = {}, client = lead) {
  const res = await binary(client.get(`${URL}?${new URLSearchParams(query)}`));
  expect(res.status).toBe(200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(res.body as never);
  const rows = (sheet: string) => {
    const out: string[][] = [];
    wb.getWorksheet(sheet)!.eachRow((r) => out.push((r.values as string[]).slice(1)));
    return out;
  };
  const models = (sheet = 'Via app') =>
    rows(sheet)
      .slice(2)
      .map(([code]) => code);
  return { res, wb, rows, models };
}

describe('GET /catalog/function-matrix/export.xlsx', () => {
  it('has every model and function in use, one sheet per control path', async () => {
    const { res, wb, rows } = await download();
    expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="Function support \d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Via app', 'Via remote', 'Filters']);
    expect(rows('Via app')).toEqual([
      ['Model', 'Markets', 'Market status', 'Comfort', 'Comfort', 'Air flow'],
      ['Model', 'Markets', 'Market status', 'Eco', HOSTILE, 'Swing'],
      ['ACA**X', 'TH', 'Current', 'Not known', 'Not known', 'Not supported'],
      ['ACB**X', 'VN', 'Current', 'Not known', 'Not known', 'Not known'],
      ['ACK**D', 'TH, VN', 'Current', 'Not known', 'Not known', 'Not known'],
    ]);
    expect(rows('Via remote').map((r) => r[3])).toEqual([
      'Comfort',
      'Eco',
      'Read only',
      'Read/Write',
      'Not known',
    ]);
    expect(wb.getWorksheet('Via app')!.getCell('E2').type).toBe(ExcelJS.ValueType.String);
  });

  it('takes the filters and the order of the screen, on both sheets', async () => {
    expect((await download({ q: 'ack' })).models()).toEqual(['ACK**D']);
    expect((await download({ markets: 'TH' })).models()).toEqual(['ACA**X', 'ACK**D']);
    expect((await download({ ids: 'SW-4120' })).models()).toEqual([]);
    const ordered = await download({
      values: `${eco.id}.remote.read_write.unknown`,
      sort: `${eco.id}.remote.desc`,
      path: 'remote',
    });
    for (const sheet of ['Via app', 'Via remote'])
      expect(ordered.models(sheet)).toEqual(['ACK**D', 'ACB**X']);
    expect(ordered.wb.views[0]!.activeTab).toBe(1);
    expect(ordered.rows('Filters')).toEqual(
      expect.arrayContaining([
        ['Value', 'Comfort › Eco, via remote: Read/Write or Not known'],
        ['Order of models', 'Comfort › Eco, via remote: Not known first'],
        ['Models', '2 of 3'],
      ]),
    );
  });

  it('takes the functions of a group and a search; a group that is gone means all', async () => {
    const names = async (query: Record<string, string>) =>
      (await download(query)).rows('Via app')[1]!.slice(3);
    expect(await names({ group: 'Air flow' })).toEqual(['Swing']);
    expect(await names({ fq: 'ec' })).toEqual(['Eco']);
    expect(await names({ group: 'Gone' })).toEqual(['Eco', HOSTILE, 'Swing']);
  });

  it('is open to readers, closed to technicians, and writes nothing', async () => {
    const before = await catalogSnapshot(t);
    expect((await download({}, await login(t, 'viewer'))).models()).toHaveLength(3);
    const refused = await (await login(t, 'technician')).get(URL);
    expect([refused.status, errorCode(refused)]).toEqual([403, 'TECHNICIAN_NOT_ALLOWED']);
    expect(await catalogSnapshot(t)).toEqual(before);
  });

  it('refuses texts that are too long and a path that does not exist', async () => {
    for (const query of [`q=${'x'.repeat(201)}`, `values=${'1'.repeat(4001)}`, 'path=voice']) {
      const res = await lead.get(`${URL}?${query}`);
      expect([res.status, errorCode(res)]).toEqual([400, 'VALIDATION_ERROR']);
    }
  });
});
