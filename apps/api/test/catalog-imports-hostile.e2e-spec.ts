/** Workbooks and answers made to break the server or to get something harmful into the catalog. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import JSZip from 'jszip';
import { CATALOG_LIMITS } from '@tmt/shared';
import { catalogSnapshot, expectRefused } from './catalog-helpers.js';
import {
  answerAll,
  emptyCatalog,
  IMPORTS,
  importsAs,
  leaveOut,
  newsOf,
  NOTHING,
  workbook,
  type Imports,
  type SheetModel,
} from './catalog-import-helpers.js';
import {
  createProject,
  createTestApp,
  createUser,
  expectBody,
  login,
  uploadAs,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let imports: Imports;

beforeAll(async () => {
  t = await createTestApp();
  await createProject(t.prisma, 'HOS', [
    { userId: (await createUser(t.prisma, 'lead')).id, role: 'lead' },
  ]);
  lead = await login(t, 'lead');
  imports = importsAs(t, lead);
});
afterAll(() => t.close());
beforeEach(() => emptyCatalog(t));

const ACU: SheetModel = {
  code: 'ACU**X',
  sw: 'SW-4120',
  eeprom: 'EE-2214',
  gen: 'Gen 4',
  market: 'TH',
  status: 'CUR',
  app: { Cool: 'O', Eco: 'X' },
  remote: { Cool: 'O' },
};
const SHEET = 'xl/worksheets/sheet1.xml';

async function changed(file: Buffer, change: (zip: JSZip) => Promise<void> | void) {
  const zip = await JSZip.loadAsync(file);
  await change(zip);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
const inSheet = (file: Buffer, change: (xml: string) => string) =>
  changed(file, async (zip) => {
    zip.file(SHEET, change(await zip.file(SHEET)!.async('string')));
  });

const fill = [{ code: 'ACU**X', action: 'fill', size: 25, addSize: true }] as const;

describe('files', () => {
  it('that unpack to far more than they are get 413 and write nothing', async () => {
    const good = await workbook([ACU]);
    const bomb = await changed(good, (zip) => {
      for (let i = 0; i < 12; i += 1) {
        zip.file(`xl/media/${i}.xml`, Buffer.alloc(50 * 1024 * 1024));
      }
    });
    expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
    const wide = await inSheet(good, (xml) =>
      xml.replace('</mergeCells>', '<mergeCell ref="Z100:XFD1048576"/></mergeCells>'),
    );
    for (const file of [bomb, wide]) {
      await expectRefused(t, () => imports.previewRequest(file), 413, 'FILE_TOO_LARGE');
      await expectRefused(t, () => imports.confirmRequest(file, 'x'), 413, 'FILE_TOO_LARGE');
    }
    // The server still works.
    expect((await imports.preview(good)).models).toHaveLength(1);
  }, 60_000);

  it('with formulas, scripts and very long texts leave no such value behind', async () => {
    const long = 'x'.repeat(30_000);
    const file = await workbook([
      {
        ...ACU,
        remark: long,
        gen: '=HYPERLINK("https://bad.example","Gen 4")',
        remoteCode: '<img src=x onerror=alert(1)>',
        app: { Cool: 'javascript:alert(1)', Eco: { text: 'O', hyperlink: 'javascript:alert(1)' } },
      } as SheetModel,
      { ...ACU, code: long },
      { ...ACU, code: '=1+1' },
      { ...ACU, code: 'ACN**X', sw: long, eeprom: '<script>' },
    ]);
    const done = await imports.run(file, leaveOut);
    expect(done.stats.added).toBe(2);
    const acu = await imports.modelByCode('ACU**X');
    expect(acu.manualUrl).toBeNull();
    expect((acu.remark ?? '').length).toBeLessThanOrEqual(CATALOG_LIMITS.maxRemark);
    expect(done.warnings.length).toBeGreaterThan(4);
    // The cut texts of the warnings, not the texts of the file.
    expect(JSON.stringify(done).length).toBeLessThan(20_000);
    expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
  });
});

describe('texts that the database cannot keep', () => {
  it('in a reason give 400, not 500', async () => {
    await imports.run(await workbook([ACU]), answerAll([...fill]));
    const next = await workbook([{ ...ACU, sw: 'SW-4121' }]);
    const { fingerprint } = await imports.preview(next);
    for (const reason of ['Typing\u0000 mistake', 'Typing \ud83d mistake']) {
      const ids = [{ code: 'ACU**X', action: 'correct', reason }] as const;
      await expectRefused(
        t,
        () => imports.confirmRequest(next, fingerprint, { ids: [...ids] }),
        400,
        'VALIDATION_ERROR',
      );
    }
    // By hand it is the same text in the same place.
    const { classes } = await imports.modelByCode('ACU**X');
    const { set } = classes[0]!.periods[0]!;
    const { id, swOutdoor, eepromIndoor, eepromOutdoor } = set;
    await expectRefused(
      t,
      () =>
        lead.post(`/catalog/configurations/${id}/correct`, {
          swIndoor: 'SW-4121',
          swOutdoor,
          eepromIndoor,
          eepromOutdoor,
          classIds: [classes[0]!.id],
          reason: 'Typing\u0000 mistake',
        }),
      400,
      'VALIDATION_ERROR',
    );
  });

  it('in the name of the file are left out', async () => {
    const content = await workbook([ACU]);
    const p = await imports.preview(content);
    const name = `../../<b>${'n'.repeat(150)}.xlsx`;
    const res = await uploadAs(t, lead, IMPORTS, {
      file: { name, content },
      fields: { fingerprint: p.fingerprint, decisions: JSON.stringify(leaveOut(p)) },
    });
    const { fileName } = expectBody<{ fileName: string }>(res, 201);
    expect(fileName).not.toMatch(/[/\\\p{Cc}]/u);
    expect(fileName.length).toBeLessThanOrEqual(255);
  });
});

it('answers with names like those of an object change nothing else', async () => {
  const file = await workbook([ACU]);
  const { fingerprint } = await imports.preview(file);
  const before = await catalogSnapshot(t);
  const decisions =
    '{"__proto__":{"ids":[]},"headers":[{"headerKey":"__proto__","action":"add"},{"headerKey":"constructor","action":"ignore"}]}';
  const res = await uploadAs(t, lead, IMPORTS, {
    file: { name: 'models.xlsx', content: file },
    fields: { fingerprint, decisions },
  });
  expect(res.status).toBe(422);
  expect(await catalogSnapshot(t)).toEqual(before);
});
