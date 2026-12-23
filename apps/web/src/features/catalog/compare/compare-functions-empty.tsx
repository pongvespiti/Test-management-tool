'use client';

import type { CatalogControlPath } from '@tmt/shared';
import { CircleHelp, Equal, GitCompareArrows } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { pathTexts } from './compare-functions-texts';

/** Fewer than two units or models are left of what the address names. */
export function TooFewToCompare({ sw, count }: { sw: string; count: number }) {
  const t = useT();
  const [title, description] = sw
    ? [
        count === 0 ? t('No unit uses {sw} now', { sw }) : t('Only one unit uses {sw} now', { sw }),
        t('Two or more units with the same SW indoor are needed to compare.'),
      ]
    : [
        t('Fewer than two models to compare'),
        t(
          'Tick two or more models in Function support. A model that is no longer in use is left out.',
        ),
      ];
  return (
    <Card className="py-0">
      <EmptyState
        icon={<GitCompareArrows className="size-6" strokeWidth={1.6} />}
        title={title}
        description={description}
        action={
          <Button variant="outline" asChild>
            {sw ? (
              <Link href={routes.catalogCompare()}>{t('Back to Compare SW/EEPROM')}</Link>
            ) : (
              <Link href={routes.catalogFunctions}>{t('Back to Function support')}</Link>
            )}
          </Button>
        }
      />
    </Card>
  );
}

/** In place of the rows when no function differs in the chosen control path. */
export function NoDifferences({
  path,
  unknown,
  total,
  other,
  onPath,
  onAll,
}: {
  path: CatalogControlPath;
  /** Functions that cannot be compared: no difference does not mean the same. */
  unknown: number;
  total: number;
  /** The other control path, when that one has differences. */
  other: { path: CatalogControlPath; count: number } | null;
  onPath: (path: CatalogControlPath) => void;
  onAll: () => void;
}) {
  const t = useT();
  const texts = pathTexts(t);
  const Icon = unknown > 0 ? CircleHelp : Equal;
  const lines = [
    unknown > 0 &&
      t('{functions} cannot be compared, because a spec is not known.', {
        functions: pluralize(unknown, 'function'),
      }),
    other && texts[other.path].found(other.count),
  ].filter(Boolean);
  return (
    <div className="border-b">
      <EmptyState
        compact
        icon={<Icon className="size-6" strokeWidth={1.6} />}
        title={texts[path].none}
        description={lines.length > 0 && lines.join(' ')}
        action={
          other ? (
            <Button variant="outline" onClick={() => onPath(other.path)}>
              {texts[other.path].show}
            </Button>
          ) : (
            <Button variant="outline" onClick={onAll}>
              {t('Show all {functions}', { functions: pluralize(total, 'function') })}
            </Button>
          )
        }
      />
    </div>
  );
}
