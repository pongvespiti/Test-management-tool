'use client';

import type { AppVersionDTO } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { ChoiceControls } from './choice-controls';
import type { ServerChoice } from './server-draft-model';

/** "Set all 8 classes": one value that Apply fills in for every class, not saved yet. */
export function SetAllLine({
  count,
  versions,
  onApply,
}: {
  count: number;
  versions: readonly AppVersionDTO[];
  onApply: (choice: ServerChoice) => void;
}) {
  const t = useT();
  const [choice, setChoice] = useState<ServerChoice | null>(null);
  const complete = choice !== null && (choice.state !== 'on' || choice.from !== undefined);
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
      <div className="flex flex-wrap items-center gap-3">
        <ChoiceControls
          name={t('all {n} classes|server', { n: count })}
          choice={choice}
          versions={versions}
          onChange={setChoice}
        />
        <Button size="sm" disabled={!complete} onClick={() => choice && onApply(choice)}>
          {t('Apply|server')}
        </Button>
      </div>
      <p className="text-[13px] text-muted-foreground">
        {t(
          'Fills in every class for all markets. Values for one market stay, and nothing is saved yet.',
        )}
      </p>
    </div>
  );
}
