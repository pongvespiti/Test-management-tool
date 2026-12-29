'use client';

import { executedOf, formatPercent, passRateOf, totalOf, type RunDTO } from '@tmt/shared';
import { Minimize2, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { statusLabelOf } from '../run-cases';
import { PositionRow, type PositionProps } from './position-row';

/** The head of the focus view: the run, its progress, moving between cases and the way out. */
export function FocusHead({
  run,
  position,
  listHidden,
  onToggleList,
  onLeave,
}: {
  run: RunDTO;
  /** Null while no case is open. */
  position: PositionProps | null;
  listHidden: boolean;
  onToggleList: () => void;
  onLeave: () => void;
}) {
  const t = useT();
  const counts = run.counts;
  return (
    <header
      data-focus-head
      className="flex max-h-[88px] min-w-0 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-card px-3 py-1.5"
    >
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onToggleList}>
          {listHidden ? <PanelLeftOpen /> : <PanelLeftClose />}
          <span className="sr-only xl:not-sr-only">
            {listHidden ? t('Show case list') : t('Hide case list')}
          </span>
        </Button>
        <MonoId className="text-sm">{run.code}</MonoId>
        <h1 className="min-w-0 truncate text-base font-semibold" title={run.scenario || run.code}>
          {run.scenario || run.code}
        </h1>
        {run.build && (
          <Badge variant="outline" className="shrink-0">
            {t('Build')} {run.build.name}
          </Badge>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 text-sm">
        <strong>
          {executedOf(counts)} / {totalOf(counts)}
          <span className="sr-only"> {t('cases tested')}</span>
        </strong>
        <div className="w-24">
          <StackedProgress counts={counts} height={8} />
        </div>
        <span className="text-muted-foreground">
          {counts.ng} {statusLabelOf('ng', RESULT_LABELS)} · {counts.blocked}{' '}
          {statusLabelOf('blocked', RESULT_LABELS)} · {t('Pass rate')}{' '}
          {formatPercent(passRateOf(counts))}
        </span>
      </div>
      {position && <PositionRow {...position} bare />}
      <Button type="button" variant="outline" size="sm" onClick={onLeave}>
        <Minimize2 />
        {t('Leave full screen')}
        <Kbd aria-hidden>Esc</Kbd>
      </Button>
    </header>
  );
}
