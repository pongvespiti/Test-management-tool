'use client';

import type { CatalogModelDTO } from '@tmt/shared';
import { CalendarClock, CalendarPlus, Check } from 'lucide-react';
import Link from 'next/link';
import { memo } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { RowMenu } from '@/components/common/row-menu';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { MarketStatusPill } from '../../market-status-pill';
import { AppSupportPill } from '../app-support-pill';

/** What an editor can do on the board; the same object on every draw, so cards are not redrawn. */
export interface BoardActions {
  change: (model: CatalogModelDTO) => void;
  confirm: (models: readonly CatalogModelDTO[]) => void;
  tick: (modelIds: readonly number[], on: boolean) => void;
}

const BUTTON = 'w-full';

/** One model of the board (pictures 4 and 4b); it stays as drawn until its own values change. */
export const AppBoardCard = memo(function AppBoardCard({
  model,
  out,
  ticked,
  active,
  actions,
}: {
  model: CatalogModelDTO;
  /** Its planned version is released: support can be confirmed. */
  out: boolean;
  ticked: boolean;
  /** Its change panel is open. */
  active: boolean;
  /** Null for people who may only read. */
  actions: BoardActions | null;
}) {
  const t = useT();
  const { code, appSupport: support } = model;
  const supported = support?.status === 'supported';
  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-lg bg-card p-3 text-[13px] shadow-xs',
        active && 'ring-2 ring-primary',
      )}
    >
      <div className="flex min-h-6 items-center gap-2">
        {actions && (
          <Checkbox
            aria-label={t('Select {code}', { code })}
            checked={ticked}
            onCheckedChange={(on) => actions.tick([model.id], on === true)}
            // A target of 24 px around the box.
            className="relative after:absolute after:-inset-1"
          />
        )}
        <Link
          href={routes.catalogModel(model.id, 'status')}
          className="mr-auto min-w-0 rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MonoId className="font-semibold whitespace-normal [overflow-wrap:anywhere]">
            {code}
          </MonoId>
        </Link>
        {actions && supported && (
          <span className="-my-1 -mr-1">
            <RowMenu
              name={code}
              items={[{ label: 'Change plan', onSelect: () => actions.change(model) }]}
            />
          </span>
        )}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
        <MarketStatusPill status={model.marketStatus} />
        {model.markets.join(', ')}
      </p>
      {supported && (
        <div>
          <AppSupportPill support={support} short />
        </div>
      )}
      {actions && out && (
        <Button
          size="sm"
          variant="outline"
          className={BUTTON}
          aria-label={t('Confirm support of {code}', { code })}
          onClick={() => actions.confirm([model])}
        >
          <Check /> {t('Confirm support')}
        </Button>
      )}
      {actions && !supported && (
        <Button
          size="sm"
          variant="outline"
          className={BUTTON}
          aria-label={
            support
              ? t('Change plan of {code}', { code })
              : t('Choose version for {code}', { code })
          }
          onClick={() => actions.change(model)}
        >
          {support ? <CalendarClock /> : <CalendarPlus />}
          {support ? t('Change plan') : t('Choose version')}
        </Button>
      )}
    </li>
  );
});
