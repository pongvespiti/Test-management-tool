'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { QrCode } from './qr-code';

export interface QrSticker {
  id: string | number;
  /** Big text under the code (stand code, device name). */
  title: string;
  /** Smaller line (zone, model, kind). */
  subtitle?: string | null;
  /** Full address the code opens. */
  url: string;
}

/** Stickers in a grid, ready to print and cut; the toolbar and page chrome stay off the paper. */
export function QrStickerSheet({
  stickers,
  printLabel,
  intro,
}: {
  stickers: QrSticker[];
  printLabel: string;
  intro?: string;
}) {
  const t = useT();
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => window.print()}>
          <Printer /> {printLabel}
        </Button>
        {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
        {stickers.map((s) => (
          <li
            key={s.id}
            className="flex break-inside-avoid flex-col items-center gap-1 rounded-lg border bg-white p-3 text-center text-black"
          >
            <QrCode
              value={s.url}
              label={t('QR code of {title}', { title: s.title })}
              className="size-32"
            />
            <span className="font-mono text-base font-semibold">{s.title}</span>
            {s.subtitle && <span className="text-xs text-neutral-600">{s.subtitle}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
