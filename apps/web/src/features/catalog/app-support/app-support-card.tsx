'use client';

import { appSupportFace, calendarDaysBetween, type CatalogModelDetailDTO } from '@tmt/shared';
import { CalendarClock, Check, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatDate, pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { CardFact, CardFacts } from '../card-facts';
import { classesInUse } from '../class-status-model';
import { todayHere } from '../set-form-model';
import { AppSupportPill } from './app-support-pill';
import { appSupportText } from './app-support-texts';

/** "Jan 20, 2027, in 30 days": how far away a day is. */
function dayText(day: string, t: TFunction): string {
  const date = formatDate(day);
  const days = calendarDaysBetween(todayHere(), day);
  if (days === 0) return t('{date}, today', { date });
  const count = pluralize(Math.abs(days), 'day');
  return days > 0
    ? t('{date}, in {days}', { date, days: count })
    : t('{date}, {days} ago', { date, days: count });
}

function appliesTo(classes: number, t: TFunction): string {
  if (classes === 0) return t('The whole model');
  if (classes === 1) return t('The whole model, 1 class');
  return t('The whole model, all {n} classes', { n: classes });
}

/** The app support of the model and the ways to change it (picture 5). */
export function AppSupportCard({
  model,
  onChange,
  onConfirm,
  onVersions,
}: {
  model: CatalogModelDetailDTO;
  /** Both left out for people who may only read and for a retired model. */
  onChange?: () => void;
  onConfirm?: () => void;
  /** Opens the list of versions, which everybody may read. */
  onVersions: () => void;
}) {
  const t = useT();
  const support = model.appSupport;
  const face = appSupportFace(support);
  const version = support?.version;
  const out = face === 'out';
  return (
    <Card className="gap-3 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-base font-semibold">{t('App support')}</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={onVersions}>
            <Tag /> {t('App versions')}
          </Button>
          {onChange && (
            <>
              {out && onConfirm && (
                <Button size="sm" onClick={onConfirm}>
                  <Check /> {t('Confirm support')}
                </Button>
              )}
              <Button size="sm" variant={out ? 'outline' : 'default'} onClick={onChange}>
                <CalendarClock /> {support ? t('Change plan') : t('Choose version')}
              </Button>
            </>
          )}
        </div>
      </div>
      <p className="text-xl font-semibold">
        {appSupportText(out ? 'planned' : face, version?.name ?? '', t)}
      </p>
      {out && (
        <div>
          <AppSupportPill support={support} />
        </div>
      )}
      <CardFacts>
        {/* A version that is out has no target any more: it may have come early or late. */}
        {out && version?.releasedOn ? (
          <CardFact name={t('Release date')}>{dayText(version.releasedOn, t)}</CardFact>
        ) : (
          support?.status === 'planned' &&
          version && <CardFact name={t('Target date')}>{dayText(version.targetOn, t)}</CardFact>
        )}
        <CardFact name={t('Applies to')}>
          {appliesTo(classesInUse(model.classes).length, t)}
        </CardFact>
      </CardFacts>
    </Card>
  );
}
