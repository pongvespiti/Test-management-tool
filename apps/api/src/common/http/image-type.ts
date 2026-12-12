/** PNG or JPEG from the first bytes (signature pictures are only ever one of these). */
export function imageType(bytes: Buffer): string {
  return bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : 'image/png';
}
