'use client';

import { QrStickerSheet, type QrSticker } from '@/components/common/qr-sticker-sheet';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { usePublicUrl } from '@/hooks/use-public-url';
import { routes } from '@/lib/routes';
import { useStandBoard } from '@/services/stands';
import { useStandsT } from './stand-i18n';

/**
 * Route `/stands/stickers`: QR stickers to print — one for the whole lab (opens the stand list)
 * and one per stand (opens that stand's page), grouped by zone in the order of the board.
 */
export function StandStickersPage() {
  const board = useStandBoard();
  const url = usePublicUrl();
  const t = useStandsT();
  const stickers: QrSticker[] = [
    {
      id: 'lab',
      title: t('Test stands'),
      subtitle: t('Scan to see every stand'),
      url: url(routes.stands()),
    },
    ...(board.data?.zones ?? []).flatMap((z) =>
      z.stands.map((s) => ({
        id: s.id,
        title: s.code,
        subtitle: z.name,
        url: url(routes.standPage(s.code)),
      })),
    ),
  ];

  return (
    <>
      <PageHeader
        help="stand-stickers"
        eyebrow={t('Lab')}
        title={t('QR stickers for the stands')}
        subtitle={t('Stick one on each stand; the first one is for the lab entrance or a wall.')}
      />
      <QueryState query={board}>
        <QrStickerSheet
          stickers={stickers}
          printLabel={t('Print stickers')}
          intro={t('Phones open the address on the sticker and sign in to the tool.')}
        />
      </QueryState>
    </>
  );
}
