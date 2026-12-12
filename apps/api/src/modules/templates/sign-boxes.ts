import type { Workbook, Worksheet } from '@tmt/excel';
import type { Db } from '../../prisma/prisma.service.js';
import { dateInZone } from '../execution/report-time.js';
import { topicKeyOf } from '@tmt/shared';

/** One signed box of a printed document. */
export interface SignBox {
  image: Buffer | null;
  name: string;
  date: string;
}

export interface SignBoxes {
  approve: SignBox | null;
  check: SignBox | null;
  make: SignBox | null;
}

export const NO_SIGNATURES: SignBoxes = { approve: null, check: null, make: null };

/**
 * The signatures of a report (`@plan` = the test plan document) for the built-in layouts; empty
 * when `blank` (boxes left for signing by hand).
 */
export async function loadSignBoxes(
  db: Db,
  planId: number,
  topic: string,
  blank: boolean,
  timezone: string,
): Promise<SignBoxes> {
  if (blank) return NO_SIGNATURES;
  const r = await db.reportReview.findUnique({
    where: { planId_topicKey: { planId, topicKey: topicKeyOf(topic) } },
    include: {
      madeBy: { select: { displayName: true } },
      checkedBy: { select: { displayName: true } },
      approvedBy: { select: { displayName: true } },
      approvedFor: { select: { displayName: true } },
    },
  });
  if (!r) return NO_SIGNATURES;
  const box = (
    at: Date | null,
    image: Uint8Array | null,
    name: string | undefined,
  ): SignBox | null =>
    at
      ? {
          image: image ? Buffer.from(image) : null,
          name: name ?? '',
          date: dateInZone(at, timezone),
        }
      : null;
  return {
    make: box(r.madeAt, r.madeSignature, r.madeBy?.displayName),
    check: box(r.checkedAt, r.checkedSignature, r.checkedBy?.displayName),
    approve: box(
      r.approvedAt,
      r.approvedSignature,
      r.approvedFor
        ? `${r.approvedBy?.displayName ?? ''} for ${r.approvedFor.displayName}`
        : r.approvedBy?.displayName,
    ),
  };
}

const EMU = 9525;

/**
 * Writes the signature of a box: the picture inside the merged signature cells (top-left at
 * `row`, `col`, both 1-based) and "name · date" in `dateRow`.
 */
export function placeSignature(
  wb: Workbook,
  ws: Worksheet,
  box: SignBox | null,
  at: { row: number; col: number; dateRow: number; widthPx: number; heightPx: number },
): void {
  if (!box) return;
  if (box.image) {
    const id = wb.addImage({
      buffer: box.image as never,
      extension: box.image[0] === 0xff ? 'jpeg' : 'png',
    });
    ws.addImage(id, {
      tl: {
        nativeCol: at.col - 1,
        nativeColOff: 4 * EMU,
        nativeRow: at.row - 1,
        nativeRowOff: 2 * EMU,
      } as never,
      ext: { width: at.widthPx - 8, height: at.heightPx - 4 },
      editAs: 'oneCell',
    });
  }
  const cell = ws.getCell(at.dateRow, at.col);
  cell.value = `${box.name} · ${box.date}`;
  cell.font = { size: 8 };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
}
