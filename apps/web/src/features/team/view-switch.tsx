'use client';

import { ListTree, Users } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useT } from '@/lib/i18n';
import { TOUCH } from './team-grid';

/** By topic / By person. */
export function ViewSwitch({
  byPeople,
  onChange,
}: {
  byPeople: boolean;
  onChange: (byPeople: boolean) => void;
}) {
  const t = useT();
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={byPeople ? 'people' : 'topic'}
      onValueChange={(v) => v && onChange(v === 'people')}
      aria-label={t('Show')}
    >
      <ToggleGroupItem value="topic" className={`gap-1.5 px-3 ${TOUCH}`}>
        <ListTree aria-hidden />
        {t('By topic')}
      </ToggleGroupItem>
      <ToggleGroupItem value="people" className={`gap-1.5 px-3 ${TOUCH}`}>
        <Users aria-hidden />
        {t('By person|view')}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
