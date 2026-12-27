'use client';

import {
  appVersionForReleaseName,
  releaseAppVersionChoices,
  type AppVersionDTO,
} from '@tmt/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { FormControl, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import type { RefObject } from 'react';

const NONE = 'none';

/**
 * The app version a release tests. Nothing is preselected: where the whole release name writes a
 * version, a line offers it and a person presses it.
 */
export function ReleaseAppVersionField({
  value,
  onChange,
  releaseName,
  linkedId,
  versions,
  onOpenVersions,
  triggerRef,
}: {
  value: number | null;
  onChange: (versionId: number | null) => void;
  releaseName: string;
  /** The version the release had when the form opened; it stays offered when retired. */
  linkedId: number | null;
  versions: Pick<UseQueryResult<AppVersionDTO[]>, 'data' | 'error' | 'refetch'>;
  /** Opens the list of versions; left out for people who may not add one. */
  onOpenVersions?: () => void;
  /** The select, for the focus after that list closes. */
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const t = useT();
  const list = versions.data;
  const choices = releaseAppVersionChoices(list ?? [], linkedId);
  const named =
    value === null
      ? appVersionForReleaseName(
          releaseName,
          choices.filter((v) => !v.retired),
        )
      : null;
  return (
    <FormItem>
      <FormLabel>{t('App version')}</FormLabel>
      <Select
        value={value === null ? NONE : String(value)}
        onValueChange={(next) => onChange(next === NONE ? null : Number(next))}
        disabled={!list}
      >
        <FormControl>
          <SelectTrigger ref={triggerRef} className="w-full">
            <SelectValue />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          <SelectItem value={NONE}>{t('None|app version')}</SelectItem>
          {choices.map((version) => (
            <SelectItem key={version.id} value={String(version.id)}>
              {version.retired ? t('{version} (retired)', { version: version.name }) : version.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {list && !choices.some((v) => v.id !== linkedId) && (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          {choices.length > 0
            ? t('There is no other app version to choose yet.')
            : t('There is no app version to choose yet.')}
          {onOpenVersions && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenVersions}>
              {t('App versions')}
            </Button>
          )}
        </div>
      )}
      <ErrorAlert error={versions.error} onRetry={() => void versions.refetch()} />
      {named && (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          {t('{version} has this name.', { version: named.name })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              onChange(named.id);
              // The button goes away with the line: the focus moves to what it changed.
              triggerRef.current?.focus();
            }}
          >
            {t('Use {version}', { version: named.name })}
          </Button>
        </p>
      )}
      <FormMessage />
    </FormItem>
  );
}
