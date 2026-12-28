'use client';

import type { CatalogStaleServerValueDTO } from '@tmt/shared';
import { History, TriangleAlert, UserRoundPen } from 'lucide-react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { NOTICE_FOCUS } from '../focus-notice';
import type { ServerDraftEntry } from './server-draft-model';
import { storedValueText } from './server-texts';
import type { ServerEdit } from './use-server-edit';

/** The notices above the lines: a draft that is back, what went away, and who was faster. */
export function EditNotices({ edit, blocked }: { edit: ServerEdit; blocked: string | null }) {
  const t = useT();
  const gone = goneTexts(edit, t);
  return (
    <>
      {blocked && <Notice>{blocked}</Notice>}
      {edit.restored && edit.changed && !blocked && (
        <Alert>
          <History />
          <AlertDescription className="text-foreground">
            {t('Your unsaved changes are back. They were kept in this browser.')}
          </AlertDescription>
        </Alert>
      )}
      {gone.length > 0 && !blocked && (
        <Notice>
          {gone.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </Notice>
      )}
      {edit.conflict && (
        <Conflict stale={edit.conflict} onKeep={edit.keepMine} onTake={edit.takeTheirs} />
      )}
      {/* What went away is told above in words of its own. */}
      {gone.length === 0 && !blocked && (
        <ErrorAlert title={t('Could not save the server features')} error={edit.failure} />
      )}
    </>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <TriangleAlert />
      <AlertDescription className="text-foreground">{children}</AlertDescription>
    </Alert>
  );
}

const names = (entries: readonly ServerDraftEntry[], t: TFunction): string =>
  entries
    .map(({ classCode: code, market }) =>
      market ? t('{code}, {market} only|server', { code, market }) : code,
    )
    .join('; ');

function goneTexts({ classGone, marketGone, versionGone }: ServerEdit, t: TFunction): string[] {
  const versions = new Map<string, ServerDraftEntry[]>();
  for (const entry of versionGone) {
    const name = entry.choice.state === 'on' ? (entry.choice.from?.name ?? '') : '';
    versions.set(name, [...(versions.get(name) ?? []), entry]);
  }
  return [
    ...(classGone.length > 0
      ? [
          t('Retired or deleted meanwhile, so your change is left out: {names}.', {
            names: names(classGone, t),
          }),
        ]
      : []),
    ...(marketGone.length > 0
      ? [
          t('The model no longer has this market, so your change is left out: {names}.', {
            names: names(marketGone, t),
          }),
        ]
      : []),
    ...[...versions].map(([version, entries]) =>
      t('Version {version} was retired or deleted meanwhile. Choose another one for: {names}.', {
        version,
        names: names(entries, t),
      }),
    ),
  ];
}

/** Every value that somebody else changed, as it is now, with who and when. */
export function StaleValues({ stale }: { stale: readonly CatalogStaleServerValueDTO[] }) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-1">
      {stale.map((s) => {
        const values = {
          name: s.market
            ? t('{code}, {market} only|server', { code: s.classCode, market: s.market })
            : s.classCode,
          value: storedValueText(s.value, t),
          person: s.changedBy?.displayName ?? t('Unknown'),
          date: formatDateTime(s.changedAt),
        };
        return (
          <li key={`${s.classId}:${s.market}`}>
            {t('{name} is now: {value} ({person}, {date})|server', values)}
          </li>
        );
      })}
    </ul>
  );
}

/** Answer to a 409: every value somebody else changed, with theirs, and what to do about it. */
function Conflict({
  stale,
  onKeep,
  onTake,
}: {
  stale: readonly CatalogStaleServerValueDTO[];
  onKeep: () => void;
  onTake: () => void;
}) {
  const t = useT();
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <UserRoundPen />
      <AlertTitle className="line-clamp-none">
        {t('Nothing was saved. Somebody else changed some of these values.')}
      </AlertTitle>
      <AlertDescription className="gap-2 text-foreground">
        <StaleValues stale={stale} />
        <p>{t('Your changes are still here. With “Keep mine” the next save replaces theirs.')}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onTake}>
            {t('Take theirs')}
          </Button>
          <Button size="sm" onClick={onKeep}>
            {t('Keep mine')}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
