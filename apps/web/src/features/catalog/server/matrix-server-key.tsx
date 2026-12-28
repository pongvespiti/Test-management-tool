'use client';

import {
  catalogAppNow,
  compareAppVersions,
  type AppVersionDTO,
  type ServerShortText,
  type ServerTone,
} from '@tmt/shared';
import { useT, type TFunction } from '@/lib/i18n';
import type { MatrixServer } from './matrix-server';
import { ServerChip } from './server-chip';
import { atVersionText } from './server-texts';

interface KeyItem {
  short: ServerShortText;
  tone: ServerTone;
  text: string;
}

/** An example of each look, with the app versions and a market there are. */
function keyItems(
  { context }: MatrixServer,
  versions: readonly AppVersionDTO[],
  market: string | undefined,
  t: TFunction,
): KeyItem[] {
  const { at, released } = context;
  const chosen = at.kind === 'version' ? at.version : null;
  const now = catalogAppNow(versions);
  const later =
    chosen &&
    versions
      .filter((v) => !v.retired && compareAppVersions(v, chosen) > 0)
      .toSorted(compareAppVersions)[0];
  const live = chosen && released && compareAppVersions(chosen, released) <= 0;
  const since = (version: AppVersionDTO, tone: ServerTone, text: string): KeyItem => ({
    short: { kind: 'versions', versions: [version] },
    tone,
    text,
  });
  return [
    ...(chosen
      ? [
          {
            short: { kind: 'on' },
            tone: live ? 'live' : 'planned',
            text: atVersionText(chosen, t),
          } satisfies KeyItem,
        ]
      : [
          ...(now.released ? [since(now.released, 'live', t('on since that app'))] : []),
          ...(now.next ? [since(now.next, 'planned', t('app not released yet'))] : []),
        ]),
    { short: { kind: 'classes', on: 2, total: 4 }, tone: 'part', text: t('some classes') },
    ...(market
      ? [
          {
            short: { kind: 'markets', markets: [market] },
            tone: 'part',
            text: t('only that market'),
          } satisfies KeyItem,
        ]
      : []),
    { short: { kind: 'some_markets' }, tone: 'part', text: t('not the same in each class') },
    { short: { kind: 'off' }, tone: 'none', text: t('switched off') },
    ...(later
      ? [
          {
            short: { kind: 'off_until', version: later },
            tone: 'none',
            text: t('starts in a later version'),
          } satisfies KeyItem,
        ]
      : []),
    {
      short: { kind: 'not_recorded' },
      tone: 'none',
      text: t('a value is missing for at least one class'),
    },
  ];
}

/** The line "Server" of the key under the matrix. */
export function MatrixServerKey({
  server,
  versions,
  market,
}: {
  server: MatrixServer;
  versions: readonly AppVersionDTO[];
  /** One that a model has, as the example. */
  market: string | undefined;
}) {
  const t = useT();
  return (
    <ul
      aria-label={t('Key of the server columns')}
      className="flex flex-wrap items-center gap-x-4 gap-y-1"
    >
      <li className="font-semibold">{t('Server|key')}</li>
      {keyItems(server, versions, market, t).map(({ short, tone, text }) => (
        <li key={text} className="flex items-center gap-1.5">
          <ServerChip short={short} tone={tone} />
          {text}
        </li>
      ))}
    </ul>
  );
}
