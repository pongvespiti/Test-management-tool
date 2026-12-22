'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';

/**
 * Menu of a filter that is typed instead of ticked. The text counts after Enter or the button, so
 * the chip that holds this menu does not come and go while the person types. The field has the focus
 * at once, as there is nothing else to do here; `onApply` should close the menu.
 */
export function TextMenu({
  name,
  help,
  value,
  maxLength,
  onApply,
}: {
  /** Name of the filter (English key), the label of the field. */
  name: string;
  /** Already translated: what the text is looked for in. */
  help: string;
  value: string;
  maxLength?: number;
  onApply: (value: string) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(value);
  return (
    <form
      className="flex flex-col gap-2.5 p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft.trim());
      }}
    >
      <Input
        autoFocus
        aria-label={t(name)}
        autoComplete="off"
        className="h-9 font-mono"
        maxLength={maxLength}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">{help}</p>
      <Button type="submit" size="sm" className="self-end">
        {t('Show matches')}
      </Button>
    </form>
  );
}
