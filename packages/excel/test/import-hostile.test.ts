/** Files that are small and valid enough to be opened, but made to keep the server busy or to fill it. */
import JSZip from 'jszip';
import { describe, expect, it } from '@jest/globals';
import { assertSafeZip, readCatalogWorkbook, readUpload } from '../src/import';
import { catalogWorkbook } from './fixtures/catalog';

const SHEET = 'xl/worksheets/sheet1.xml';
const WORKBOOK = 'xl/workbook.xml';

/** The made-up workbook with one part changed. */
async function changed(part: string, change: (xml: string) => string) {
  const zip = await JSZip.loadAsync(await catalogWorkbook({ title: null }));
  const xml = await zip.file(part)!.async('string');
  const next = change(xml);
  if (next === xml) throw new Error('Nothing changed');
  zip.file(part, next);
  return zip;
}
const pack = (zip: JSZip) => zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });

const read = async (zip: JSZip) => readCatalogWorkbook(await pack(zip), 'models.xlsx');
const inSheet = (xml: string) => (sheet: string) =>
  sheet.replace('<pageMargins', `${xml}<pageMargins`);
const merged = (ref: string) => (sheet: string) =>
  sheet.replace('</mergeCells>', `<mergeCell ref="${ref}"/></mergeCells>`);

describe('a small file that names millions of cells', () => {
  it.each([
    ['a merged column', SHEET, merged('Z100:Z1048576')],
    [
      'a drop-down list',
      SHEET,
      inSheet(
        '<dataValidations count="1"><dataValidation type="list" sqref="Z1:XFD1048576"><formula1>"O,X"</formula1></dataValidation></dataValidations>',
      ),
    ],
    [
      'a column far to the right',
      SHEET,
      (xml: string) =>
        xml.replace(
          /<cols>.*?<\/cols>|(?=<sheetData)/,
          '<cols><col min="999999999" max="999999999"/></cols>',
        ),
    ],
    [
      'a named range',
      WORKBOOK,
      (xml: string) =>
        xml.replace(
          '<calcPr',
          '<definedNames><definedName name="All">Models!$A$1:$XFD$1048576</definedName></definedNames><calcPr',
        ),
    ],
    [
      'a cell in the last row',
      SHEET,
      (xml: string) =>
        xml.replace(
          '</sheetData>',
          '<row r="1048576"><c r="XFD1048576" t="str"><v>x</v></c></row></sheetData>',
        ),
    ],
  ])('is read all the same: %s', async (_, part, change) => {
    const { models } = await read(await changed(part, change));
    expect(models.map((m) => m.code)).toEqual(['ACU**X', 'ACK**D', 'ACW**H']);
  });

  it('is refused when a merged range or the links cover the whole sheet', async () => {
    const all = await changed(SHEET, merged('Z100:XFD1048576'));
    await expect(read(all)).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
    // The case import reads the same files.
    await expect(readUpload(await pack(all), 'cases.xlsx')).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
    });

    const links = '<hyperlink ref="A1:XFD1048576" r:id="rId9"/>'.repeat(5000);
    const zip = await changed(SHEET, inSheet(`<hyperlinks>${links}</hyperlinks>`));
    zip.file(
      'xl/worksheets/_rels/sheet1.xml.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://manuals.example/a" TargetMode="External"/></Relationships>',
    );
    await expect(read(zip)).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });

  it('is refused when ranges are merged twice, as before', async () => {
    const zip = await changed(SHEET, merged('A1:C3'));
    await expect(read(zip)).rejects.toMatchObject({ code: 'CORRUPT_FILE' });
  });
});

it('reads as many merged cells as the largest workbook of models has', async () => {
  const ranges = Array.from({ length: 20_000 }, (_, i) => `Z${i * 2 + 100}:Z${i * 2 + 101}`);
  const refs = ranges.map((ref) => `<mergeCell ref="${ref}"/>`).join('');
  const zip = await changed(SHEET, (xml) => xml.replace('</mergeCells>', `${refs}</mergeCells>`));
  const started = Date.now();
  expect((await read(zip)).models).toHaveLength(3);
  // ExcelJS alone needs half a minute for them, and the server does nothing else meanwhile.
  expect(Date.now() - started).toBeLessThan(5000);
});

describe('an archive that is not what it says', () => {
  const small = () => catalogWorkbook().then((content) => JSZip.loadAsync(content));
  /** Every place of the entry's name in the directory at the end of the archive. */
  const directoryEntry = (buf: Buffer, name: string) => buf.lastIndexOf(name) - 46;

  it('is refused when an entry unpacks to more than it says', async () => {
    const zip = await small();
    zip.file('xl/media/bomb.bin', Buffer.alloc(50 * 1024 * 1024));
    const buf = await pack(zip);
    expect(buf.length).toBeLessThan(100_000);
    buf.writeUInt32LE(1000, directoryEntry(buf, 'xl/media/bomb.bin') + 24);
    expect(() => assertSafeZip(buf)).not.toThrow();
    await expect(readUpload(buf, 'a.xlsx')).rejects.toMatchObject({ code: 'CORRUPT_FILE' });
  });

  it('is refused when it has more entries than it counts, or its directory is somewhere else', async () => {
    const buf = await pack(await small());
    const end = buf.length - 22;
    const fewer = Buffer.from(buf);
    fewer.writeUInt16LE(1, end + 10);
    expect(() => assertSafeZip(fewer)).toThrow(/not a valid/);
    const moved = Buffer.from(buf);
    moved.writeUInt32LE(moved.readUInt32LE(end + 16) - 4, end + 16);
    expect(() => assertSafeZip(moved)).toThrow(/not a valid/);
    const zip64 = Buffer.from(buf);
    zip64.writeUInt16LE(0xffff, end + 4);
    expect(() => assertSafeZip(zip64)).toThrow(/too large/);
  });

  it('is refused when it has more cells than fit in the memory', async () => {
    const row = (r: number) => `<row r="${r}">${'<c><v>1</v></c>'.repeat(200)}</row>`;
    const rows = Array.from({ length: 8000 }, (_, i) => row(i + 100)).join('');
    const zip = await changed(SHEET, (xml) => xml.replace('</sheetData>', `${rows}</sheetData>`));
    const buf = await pack(zip);
    expect(buf.length).toBeLessThan(1024 * 1024);
    await expect(readUpload(buf, 'a.xlsx')).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });
});
