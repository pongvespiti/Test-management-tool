'use client';

import { catalogIdCounts, matchCatalogIds, type CatalogMatrixModelDTO } from '@tmt/shared';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { matchLines, PLACE_NAMES, type MatchLine } from './set-text';

/**
 * Which classes of a model have the ID and where, and how many of its classes that is. One line
 * (`compact`): the first match and "+2"; the rest is in the tooltip and for screen readers.
 */
export function FoundCell({
  model,
  ids,
  compact,
}: {
  model: CatalogMatrixModelDTO;
  ids: string;
  compact: boolean;
}) {
  const t = useT();
  const lines = matchLines(model, ids);
  const classesOf = ({ sizes }: MatchLine) =>
    sizes.length === 1
      ? t('Class {size}', { size: sizes[0] })
      : t('Classes {sizes}', { sizes: sizes.join(', ') });
  const textOf = (line: MatchLine) =>
    `${classesOf(line)}: ${t(PLACE_NAMES[line.place])} ${line.id}`;
  const share = t('{n} of {classes}', {
    n: matchCatalogIds(model, ids).length,
    classes: pluralize(catalogIdCounts(model).total, 'class', 'classes'),
  });
  const shown = compact ? lines.slice(0, 1) : lines;
  const more = lines.length - shown.length;
  const all = [...lines.map(textOf), share].join('; ');
  return (
    <div title={all} className="px-3 text-[13px] leading-[18px]">
      <span className="sr-only">{all}</span>
      <div aria-hidden>
        {shown.map((line) => (
          <div key={`${line.place} ${line.id}`} className="flex gap-1.5 whitespace-nowrap">
            {/* The classes give way first: the ID is what the person looked for. */}
            <span className="truncate">{classesOf(line)}</span>
            <span className="flex-none text-muted-foreground">{t(PLACE_NAMES[line.place])}</span>
            <span className="min-w-0 truncate font-mono">{line.id}</span>
            {more > 0 && <span className="flex-none text-muted-foreground">+{more}</span>}
          </div>
        ))}
        {!compact && <div className="text-muted-foreground">{share}</div>}
      </div>
    </div>
  );
}
