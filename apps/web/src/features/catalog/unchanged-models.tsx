'use client';

import { useState } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/** "3 models stay as they are", folded: a change for several models does nothing to these. */
export function UnchangedModels({ models }: { models: readonly { code: string }[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const text =
    models.length === 1
      ? t('1 model stays as it is')
      : t('{models} stay as they are', { models: pluralize(models.length, 'model') });
  return (
    <div className="text-muted-foreground">
      <p className="flex items-center gap-1">
        <ExpandToggle open={open} label={text} onClick={() => setOpen((v) => !v)} />
        {text}
      </p>
      {open && (
        <p className="pl-7 [overflow-wrap:anywhere]">{models.map((m) => m.code).join(', ')}</p>
      )}
    </div>
  );
}
