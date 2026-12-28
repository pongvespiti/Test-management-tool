'use client';

import type { ServerContext, ServerLine } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { serverCellText } from './server-texts';

/** "Will be on in 1.1.8  25 35", a line for each value; market exceptions name their market. */
export function ClassValueLines({
  lines,
  context,
}: {
  lines: readonly ServerLine[];
  context: ServerContext;
}) {
  const t = useT();
  return (
    <ul className="grid w-fit grid-cols-[auto_auto] gap-x-4 gap-y-1.5">
      {lines.map(({ market, cell, classes, allClasses }) => {
        const value = serverCellText(cell, context, t);
        return (
          <li
            key={`${market}:${cell.state}:${cell.version?.id}`}
            className="col-span-2 grid grid-cols-subgrid items-baseline"
          >
            <span>{market ? t('{market}: {value}|server', { market, value }) : value}</span>
            {allClasses ? (
              <span>{t('all classes')}</span>
            ) : (
              <span className="flex flex-wrap gap-1">
                <span className="sr-only">{t('Classes')}</span>
                {classes.map((cls) => (
                  <span
                    key={cls.id}
                    className="inline-flex h-6 min-w-7 items-center justify-center rounded-md bg-secondary px-1.5 text-xs font-semibold tabular-nums"
                  >
                    {cls.size}
                  </span>
                ))}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
