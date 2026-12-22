'use client';

import { useT } from '@/lib/i18n';
import { PLACE_NAMES, type matchLines } from './set-text';

/** Where the SW/EEPROM filter found its ID: "Classes 25, 35: SW indoor SW-4121". */
export function MatchLines({
  lines,
  className,
}: {
  lines: ReturnType<typeof matchLines>;
  className?: string;
}) {
  const t = useT();
  if (lines.length === 0) return null;
  return (
    <ul className={className}>
      {lines.map(({ sizes, place, id }) => (
        <li key={`${place} ${id}`} className="[overflow-wrap:anywhere]">
          {sizes.length === 1
            ? t('Class {size}', { size: sizes[0] })
            : t('Classes {sizes}', { sizes: sizes.join(', ') })}
          : {t(PLACE_NAMES[place])}{' '}
          {/* One box: a narrow column moves the whole ID down instead of breaking it at a hyphen. */}
          <span className="inline-block font-mono">{id}</span>
        </li>
      ))}
    </ul>
  );
}
