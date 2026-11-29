'use client';

import { ArrowUpRight, Highlighter, Pen, Square, Type, Undo2 } from 'lucide-react';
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useT } from '@/lib/i18n';

type Tool = 'rect' | 'arrow' | 'pen' | 'highlight' | 'text';

interface Shape {
  tool: Tool;
  x: number;
  y: number;
  x2: number;
  y2: number;
  points: [number, number][];
  text?: string;
}

const MAX_WIDTH = 1200;
const COLOR = '#E8590C';

function drawShape(ctx: CanvasRenderingContext2D, s: Shape, scale: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.tool === 'highlight' ? 'rgba(255, 212, 59, 0.45)' : COLOR;
  ctx.fillStyle = COLOR;
  ctx.lineWidth = (s.tool === 'highlight' ? 18 : 3) * scale;
  if (s.tool === 'rect') ctx.strokeRect(s.x, s.y, s.x2 - s.x, s.y2 - s.y);
  if (s.tool === 'pen' || s.tool === 'highlight') {
    ctx.beginPath();
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  if (s.tool === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    const a = Math.atan2(s.y2 - s.y, s.x2 - s.x);
    const head = 16 * scale;
    ctx.beginPath();
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(s.x2 - head * Math.cos(a - 0.4), s.y2 - head * Math.sin(a - 0.4));
    ctx.lineTo(s.x2 - head * Math.cos(a + 0.4), s.y2 - head * Math.sin(a + 0.4));
    ctx.closePath();
    ctx.fill();
  }
  if (s.tool === 'text' && s.text) {
    ctx.font = `bold ${16 * scale}px sans-serif`;
    const w = ctx.measureText(s.text).width;
    const h = 24 * scale;
    ctx.fillStyle = '#FFD8A8';
    ctx.fillRect(s.x - 4 * scale, s.y - 18 * scale, w + 8 * scale, h);
    ctx.lineWidth = 1;
    ctx.strokeRect(s.x - 4 * scale, s.y - 18 * scale, w + 8 * scale, h);
    ctx.fillStyle = '#C92A2A';
    ctx.fillText(s.text, s.x, s.y);
  }
  ctx.restore();
}

/**
 * Draw on a picture before it is sent with a comment: box, arrow, pen, highlighter and text
 * callouts. `onDone` receives the drawn picture as PNG.
 */
export function AnnotateDialog({
  image,
  onClose,
  onDone,
}: {
  /** The picture to draw on; null = closed. */
  image: Blob | null;
  onClose: () => void;
  onDone: (png: Blob) => void;
}) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [base, setBase] = useState<HTMLImageElement | null>(null);
  const [tool, setTool] = useState<Tool>('rect');
  const [shapes, setShapes] = useState<Shape[]>([]);
  const current = useRef<Shape | null>(null);

  useEffect(() => {
    setShapes([]);
    setBase(null);
    if (!image) return;
    const url = URL.createObjectURL(image);
    const img = new Image();
    img.onload = () => setBase(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const width = base ? Math.min(MAX_WIDTH, base.naturalWidth) : 0;
  const height = base ? Math.round((base.naturalHeight * width) / base.naturalWidth) : 0;
  const scale = Math.max(1, width / 760);

  const repaint = (extra: Shape | null = null) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !base) return;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(base, 0, 0, width, height);
    for (const s of extra ? [...shapes, extra] : shapes) drawShape(ctx, s, scale);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- repaint reads the latest shapes
  useEffect(() => repaint(), [base, shapes]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * width) / r.width, ((e.clientY - r.top) * height) / r.height];
  };

  return (
    <Dialog open={image !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[920px]">
        <DialogHeader>
          <DialogTitle>{t('Draw on the picture')}</DialogTitle>
          <DialogDescription>
            {t('Point at the spot: a box, an arrow, a highlight or a short note.')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            value={tool}
            onValueChange={(v) => v && setTool(v as Tool)}
            aria-label={t('Drawing tool')}
          >
            <ToggleGroupItem value="rect" aria-label={t('Box')}>
              <Square />
            </ToggleGroupItem>
            <ToggleGroupItem value="arrow" aria-label={t('Arrow')}>
              <ArrowUpRight />
            </ToggleGroupItem>
            <ToggleGroupItem value="pen" aria-label={t('Pen')}>
              <Pen />
            </ToggleGroupItem>
            <ToggleGroupItem value="highlight" aria-label={t('Highlighter')}>
              <Highlighter />
            </ToggleGroupItem>
            <ToggleGroupItem value="text" aria-label={t('Text')}>
              <Type />
            </ToggleGroupItem>
          </ToggleGroup>
          <Button
            variant="outline"
            size="sm"
            disabled={shapes.length === 0}
            onClick={() => setShapes((s) => s.slice(0, -1))}
          >
            <Undo2 />

            {t('Undo')}
          </Button>
        </div>
        <div className="max-h-[60vh] overflow-auto rounded-md border bg-muted/30">
          {base && (
            <canvas
              ref={canvas}
              width={width}
              height={height}
              aria-label={t('Picture to draw on')}
              className="block w-full cursor-crosshair touch-none"
              onPointerDown={(e) => {
                const [x, y] = pos(e);
                if (tool === 'text') {
                  const text = window.prompt('Note');
                  if (text?.trim())
                    setShapes((s) => [
                      ...s,
                      { tool, x, y, x2: x, y2: y, points: [], text: text.trim() },
                    ]);
                  return;
                }
                e.currentTarget.setPointerCapture(e.pointerId);
                current.current = { tool, x, y, x2: x, y2: y, points: [[x, y]] };
              }}
              onPointerMove={(e) => {
                const s = current.current;
                if (!s) return;
                const [x, y] = pos(e);
                s.x2 = x;
                s.y2 = y;
                s.points.push([x, y]);
                repaint(s);
              }}
              onPointerUp={() => {
                const s = current.current;
                current.current = null;
                if (s) setShapes((list) => [...list, s]);
              }}
            />
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={!base}
            onClick={() => canvas.current?.toBlob((b) => b && onDone(b), 'image/png')}
          >
            {t('Use this picture')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
