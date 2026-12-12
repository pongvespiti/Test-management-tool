import { API_PREFIX, API_TOKEN_PREFIX } from '@tmt/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CopyButton } from '@/components/common/copy-button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';

const C = ({ children }: { children: ReactNode }) => (
  <code className="rounded-sm bg-secondary px-1 font-mono text-[0.92em] text-foreground">
    {children}
  </code>
);

/** Authentication and conventions of the REST API (ADR-004, ADR-007, api.md). */
export function ApiDocsIntro({
  origin,
  commonErrorCodes,
  sessionCookieName,
}: {
  origin: string;
  commonErrorCodes: readonly string[];
  /** Cookie name from the document (configurable on the server); null when it is not documented. */
  sessionCookieName: string | null;
}) {
  const t = useT();
  const base = `${origin}${API_PREFIX}`;
  return (
    <Card className="px-5">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">{t('Authentication')}</h2>
          <div>
            <p className="text-sm font-semibold">{t('API token — scripts and CI')}</p>
            <p className="text-sm text-muted-foreground">
              {t('Send')}{' '}
              <C>{t('Authorization: Bearer {API_TOKEN_PREFIX}…', { API_TOKEN_PREFIX })}</C>
              {t('. Create a token on the')}{' '}
              <Link
                href={routes.apiTokens}
                className="text-primary underline-offset-4 hover:underline"
              >
                {t('API tokens')}
              </Link>{' '}
              {t(
                'page. Token requests need no CSRF header and act with your project roles. Tokens cannot manage tokens, passwords or users (',
              )}
              <C>{t('403 TOKEN_NOT_ALLOWED')}</C>
              {t('); endpoints marked “Session only” refuse them.')}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">{t('Session cookie — the browser app')}</p>
            <p className="text-sm text-muted-foreground">
              <C>{t('POST {API_PREFIX}/auth/login', { API_PREFIX })}</C> {t('sets the')}{' '}
              {sessionCookieName ? <C>{sessionCookieName}</C> : 'session'}{' '}
              {t('cookie. With the cookie, POST, PUT, PATCH and DELETE requests must also send')}{' '}
              <C>{t('X-Requested-With: tmt')}</C>
              {t('(CSRF protection). Not needed with a token.')}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">{t('Conventions')}</h2>
          <div className="flex items-center gap-2">
            <span className="flex-none text-sm text-muted-foreground">{t('Base URL')}</span>
            <code className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-sm [overflow-wrap:anywhere]">
              {base}
            </code>
            <CopyButton value={base} label={t('Copy base URL')} />
          </div>
          <p className="text-sm text-muted-foreground">
            {t('JSON bodies; times are ISO-8601, calendar dates')} <C>{t('YYYY-MM-DD')}</C>
            {t(
              '. Project roles are viewer < tester < lead (administrators act as lead); non-members get 404.',
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('Errors look like')} <C>{'{ "error": { "code", "message", "details"? } }'}</C>
            {t('. Each endpoint lists its codes; any endpoint may also return:')}
          </p>
          {commonErrorCodes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {commonErrorCodes.map((c) => (
                <Badge
                  key={c}
                  variant="outline"
                  className="rounded-sm font-mono text-muted-foreground"
                >
                  {c}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
