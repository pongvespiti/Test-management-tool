'use client';

import { Eraser, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { mySignatureUrl, useSaveSignature } from '@/services/auth';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';

const MAX_BYTES = 200 * 1024;
const W = 480;
const H = 180;

/** Draw or upload the signature used to sign test plans and reports (Make / Check / Approve). */
export function SignatureDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { me } = useAuth();
  const save = useSaveSignature();
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [drawn, setDrawn] = useState(false);
  const [version, setVersion] = useState(0);
  const drawing = useRef(false);

  const clear = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    setDrawn(false);
  };
  useEffect(() => {
    if (open) setTimeout(clear, 0);
  }, [open]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height] as const;
  };

  const store = async (dataUrl: string) => {
    if ((dataUrl.length * 3) / 4 > MAX_BYTES) {
      notifyError(new Error('The picture is larger than 200 KB'), 'Could not save the signature');
      return;
    }
    try {
      await save.mutateAsync(dataUrl);
      setVersion((v) => v + 1);
      notifySuccess('Signature saved.');
      onClose();
    } catch (err) {
      notifyError(err, 'Could not save the signature');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{t('My signature')}</DialogTitle>
          <DialogDescription>
            {t(
              'Used in the Make / Check / Approve boxes of test plans and reports, with the date. Only you can sign with it.',
            )}
          </DialogDescription>
        </DialogHeader>
        {me?.hasSignature && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{t('Current:')}</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
            <img
              src={mySignatureUrl(version)}
              alt={t('Current signature')}
              className="h-14 rounded border bg-white object-contain px-2"
            />
          </div>
        )}
        <canvas
          ref={canvas}
          width={W}
          height={H}
          aria-label={t('Signature pad')}
          className="w-full touch-none rounded-md border bg-white"
          onPointerDown={(e) => {
            drawing.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            const ctx = e.currentTarget.getContext('2d')!;
            const [x, y] = pos(e);
            ctx.beginPath();
            ctx.moveTo(x, y);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const ctx = e.currentTarget.getContext('2d')!;
            const [x, y] = pos(e);
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#1c3a8a';
            ctx.lineTo(x, y);
            ctx.stroke();
            setDrawn(true);
          }}
          onPointerUp={() => {
            drawing.current = false;
          }}
        />
        <input
          ref={picker}
          type="file"
          accept="image/png,image/jpeg"
          hidden
          aria-label={t('Signature picture')}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => void store(String(reader.result));
            reader.readAsDataURL(file);
          }}
        />
        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" onClick={clear}>
              <Eraser />

              {t('Clear')}
            </Button>
            <Button variant="outline" onClick={() => picker.current?.click()}>
              <Upload />

              {t('Upload picture')}
            </Button>
          </div>
          <div className="flex gap-2">
            {me?.hasSignature && (
              <Button
                variant="ghost"
                onClick={async () => {
                  try {
                    await save.mutateAsync(null);
                    notifySuccess('Signature removed.');
                    onClose();
                  } catch (err) {
                    notifyError(err, 'Could not remove the signature');
                  }
                }}
              >
                {t('Remove')}
              </Button>
            )}
            <Button
              disabled={!drawn}
              loading={save.isPending}
              onClick={() => void store(canvas.current!.toDataURL('image/png'))}
            >
              {t('Save drawing')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
