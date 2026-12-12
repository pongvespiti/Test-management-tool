'use client';

import { STAND_REQUEST_KIND_LABELS } from '@/lib/labels';
import { CalendarPlus, LayoutGrid, TriangleAlert, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { BLUE, ORANGE } from '@/lib/status';
import { useStandBoard, useStandByCode, useStandEvents } from '@/services/stands';
import { BookingForm, RequestForm } from './stand-forms';
import { useStandsDates, useStandsT } from './stand-i18n';
import { IssueForm, StandIssues } from './stand-issues';
import { StandRequests } from './stand-requests';
import { periodText } from './stand-i18n';

type Dialog = 'book' | 'request' | 'issue' | null;
const RECENT_CHANGES = 5;

/**
 * Route `/stands/code/[code]`: the page a stand's QR sticker opens on a phone. One column with the
 * unit on the stand and the few things people do there: ask for an install / uninstall / replace,
 * book the stand, report a problem; technicians accept and finish the requests and close problems.
 */
export function StandMobilePage({ code }: { code: string }) {
  const stand = useStandByCode(code);
  const board = useStandBoard();
  const events = useStandEvents({ standId: stand.data?.id, limit: RECENT_CHANGES });
  const [dialog, setDialog] = useState<Dialog>(null);
  const t = useStandsT();
  const fmt = useStandsDates();
  const s = stand.data;
  const canManage = board.data?.canManage ?? false;
  const canRequest = board.data?.canRequest ?? false;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <QueryState query={stand}>
        {s && (
          <>
            <header className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground uppercase">
                {t('Test stand')}
              </p>
              <h1 className="font-mono text-2xl font-semibold">{s.code}</h1>
              <p className="text-lg">{s.currentModel ?? t('Empty')}</p>
              {s.inCharge && (
                <p className="text-sm text-muted-foreground">
                  {t('In charge: {name}', { name: s.inCharge })}
                </p>
              )}
              {s.note && <p className="rounded-md bg-muted px-3 py-2 text-sm">{s.note}</p>}
            </header>

            <div className="flex flex-col gap-2">
              {canRequest && (
                <>
                  <Button size="lg" onClick={() => setDialog('request')}>
                    <Wrench /> {t('Request install / uninstall')}
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => setDialog('book')}>
                    <CalendarPlus /> {t('Book this stand')}
                  </Button>
                </>
              )}
              <Button size="lg" variant="outline" onClick={() => setDialog('issue')}>
                <TriangleAlert /> {t('Report a problem')}
              </Button>
              <Button asChild variant="ghost">
                <Link href={routes.stands({ stand: s.id })}>
                  <LayoutGrid /> {t('All stands')}
                </Link>
              </Button>
            </div>

            <section aria-labelledby="stand-now" className="flex flex-col gap-2">
              <h2 id="stand-now" className="text-sm font-semibold">
                {t('Booked for')}
              </h2>
              {s.currentBooking || s.nextBooking ? (
                <ul className="flex flex-col divide-y rounded-lg border bg-card">
                  {[s.currentBooking, s.nextBooking].flatMap((b, i) =>
                    b ? (
                      <li
                        key={b.id}
                        className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
                      >
                        <StatusPill tone={i === 0 ? ORANGE : BLUE}>
                          {i === 0 ? t('Now') : t('Next')}
                        </StatusPill>
                        <span className="font-medium">{b.project.key}</span>
                        <span>{b.model}</span>
                        <span className="w-full text-muted-foreground">
                          {periodText(fmt, b)} ·{' '}
                          {t('Testing: {name}', { name: (b.tester ?? b.createdBy).displayName })}
                        </span>
                      </li>
                    ) : (
                      []
                    ),
                  )}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t('Free — no bookings.')}</p>
              )}
            </section>

            <section aria-labelledby="stand-problems" className="flex flex-col gap-2">
              <h2 id="stand-problems" className="text-sm font-semibold">
                {t('Open problems')}
              </h2>
              <StandIssues standId={s.id} canResolve={canManage} />
            </section>

            <section aria-labelledby="stand-work" className="flex flex-col gap-2">
              <h2 id="stand-work" className="text-sm font-semibold">
                {t('Technician requests')}
              </h2>
              <StandRequests standId={s.id} compact />
            </section>

            <section aria-labelledby="stand-recent" className="flex flex-col gap-2">
              <h2 id="stand-recent" className="text-sm font-semibold">
                {t('Recent changes')}
              </h2>
              {(events.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('Nothing changed yet.')}</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border bg-card">
                  {(events.data ?? []).map((e) => (
                    <li key={e.id} className="px-3 py-2 text-sm">
                      <span className="font-medium">{t(STAND_REQUEST_KIND_LABELS[e.kind])}</span>{' '}
                      {e.modelAfter ?? e.modelBefore ?? ''}
                      <span className="block text-xs text-muted-foreground">
                        {e.actor.displayName} · {fmt.relative(e.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {dialog === 'request' && (
              <RequestForm stands={[s]} standId={s.id} onClose={() => setDialog(null)} />
            )}
            {dialog === 'book' && (
              <BookingForm
                booking={null}
                stands={[s]}
                standId={s.id}
                onClose={() => setDialog(null)}
              />
            )}
            {dialog === 'issue' && (
              <IssueForm standId={s.id} standCode={s.code} onClose={() => setDialog(null)} />
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
