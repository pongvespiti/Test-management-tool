'use client';

import { Info } from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { HELP, type HelpKey } from '@/components/common/page-help-content';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLocale, useT } from '@/lib/i18n';

const ManualUrlContext = createContext<string | null>(null);

/** Makes the user manual link (MANUAL_URL) available to every page help. */
export function ManualUrlProvider({ url, children }: { url: string | null; children: ReactNode }) {
  return <ManualUrlContext.Provider value={url}>{children}</ManualUrlContext.Provider>;
}

/** The ⓘ next to a page title: what the page is for and how it is usually used. */
export function PageHelp({ helpKey }: { helpKey: HelpKey }) {
  const t = useT();
  const { locale } = useLocale();
  const manualUrl = useContext(ManualUrlContext);
  const text = HELP[helpKey][locale];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton label={t('Help for this page')} className="no-print size-7 shrink-0">
          <Info className="size-4" />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-3 text-sm">
        <p>{text.about}</p>
        <div className="flex flex-col gap-1.5">
          <p className="font-medium">{t('How to use it')}</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            {text.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
        {text.note && (
          <p className="rounded-md bg-muted px-3 py-2 text-muted-foreground">{text.note}</p>
        )}
        {manualUrl && (
          <a
            href={manualUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            {t('Open the user manual')}
          </a>
        )}
      </PopoverContent>
    </Popover>
  );
}
