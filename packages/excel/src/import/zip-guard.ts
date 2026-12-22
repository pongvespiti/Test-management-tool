import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';
import { ImportFormatError } from './errors';

const inflate = promisify(inflateRaw);

export interface ZipLimits {
  /** Maximum sum of uncompressed entry sizes in bytes. */
  maxTotalUncompressed: number;
  maxEntries: number;
}

export const DEFAULT_ZIP_LIMITS: ZipLimits = {
  maxTotalUncompressed: 400 * 1024 * 1024,
  maxEntries: 10_000,
};

/** True when the buffer starts with a ZIP local file header (`PK\x03\x04`). */
export function looksLikeZip(buf: Buffer): boolean {
  return (
    buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04
  );
}

/** A file in the archive, as its central directory describes it. */
export interface ZipEntry {
  name: string;
  /** 0 = stored, 8 = deflated. */
  method: number;
  compressed: number;
  /** What the archive says it is; `readZipEntry` holds it to that. */
  uncompressed: number;
  /** Of its local header. */
  offset: number;
}

const corrupt = () =>
  new ImportFormatError('CORRUPT_FILE', 'The file is not a valid .xlsx workbook');
const tooLarge = () =>
  new ImportFormatError('FILE_TOO_LARGE', 'The workbook is too large to import');

/**
 * Defence against decompression bombs: reads the ZIP central directory and rejects archives whose
 * declared uncompressed size or entry count exceeds the limits, before any decompression happens.
 * An archive that other readers may understand in another way than this one (ZIP64, a second
 * directory, more entries than it says) is refused too. Returns the entry names.
 */
export function assertSafeZip(buf: Buffer, limits: ZipLimits = DEFAULT_ZIP_LIMITS): string[] {
  return listZipEntries(buf, limits).map((e) => e.name);
}

/** The entries of an archive that passes the checks of `assertSafeZip`. */
export function listZipEntries(buf: Buffer, limits: ZipLimits = DEFAULT_ZIP_LIMITS): ZipEntry[] {
  const eocd = findEndOfCentralDirectory(buf);
  if (eocd < 0) throw corrupt();
  // Disk numbers and counts, then sizes: all ones in any of them means ZIP64.
  for (const at of [4, 6, 8, 10]) if (buf.readUInt16LE(eocd + at) === 0xffff) throw tooLarge();
  for (const at of [12, 16]) if (buf.readUInt32LE(eocd + at) === 0xffffffff) throw tooLarge();
  const count = buf.readUInt16LE(eocd + 10);
  if (count > limits.maxEntries) {
    throw new ImportFormatError('FILE_TOO_LARGE', 'The workbook contains too many parts to import');
  }
  const start = buf.readUInt32LE(eocd + 16);
  if (start + buf.readUInt32LE(eocd + 12) !== eocd) throw corrupt();

  let total = 0;
  const entries: ZipEntry[] = [];
  for (let p = start; p < eocd;) {
    if (p + 46 > eocd || buf.readUInt32LE(p) !== 0x02014b50) throw corrupt();
    const [compressed, uncompressed, offset] = [20, 24, 42].map((at) => buf.readUInt32LE(p + at));
    if ([compressed, uncompressed, offset].includes(0xffffffff)) throw tooLarge();
    total += uncompressed!;
    if (total > limits.maxTotalUncompressed) throw tooLarge();
    const [name, extra, comment] = [28, 30, 32].map((at) => buf.readUInt16LE(p + at));
    entries.push({
      name: buf.toString('utf8', p + 46, p + 46 + name!),
      method: buf.readUInt16LE(p + 10),
      compressed: compressed!,
      uncompressed: uncompressed!,
      offset: offset!,
    });
    p += 46 + name! + extra! + comment!;
  }
  if (entries.length !== count) throw corrupt();
  return entries;
}

/** The content of an entry; refused as soon as it is larger than the archive says. */
export async function readZipEntry(buf: Buffer, entry: ZipEntry): Promise<Buffer> {
  const { offset, compressed, uncompressed, method } = entry;
  if (offset + 30 > buf.length || buf.readUInt32LE(offset) !== 0x04034b50) throw corrupt();
  const start = offset + 30 + buf.readUInt16LE(offset + 26) + buf.readUInt16LE(offset + 28);
  const data = buf.subarray(start, start + compressed);
  if (method === 0) return data;
  if (method !== 8) throw corrupt();
  try {
    return await inflate(data, { maxOutputLength: Math.max(1, uncompressed) });
  } catch {
    throw corrupt();
  }
}

function findEndOfCentralDirectory(buf: Buffer): number {
  const min = Math.max(0, buf.length - 65_557);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}
