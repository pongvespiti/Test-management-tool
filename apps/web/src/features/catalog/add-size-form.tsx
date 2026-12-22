'use client';

import type { CatalogSizeDTO } from '@tmt/shared';
import { useId, useState, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formMessageText } from '@/lib/forms';
import { useT } from '@/lib/i18n';
import { useAddSize } from './use-add-size';

/** One field for a new size of the shared list; `children` are the buttons (one submits). */
export function AddSizeForm({
  onAdded,
  hint,
  autoFocus,
  className,
  children,
}: {
  onAdded: (size: CatalogSizeDTO) => void;
  hint?: string;
  autoFocus?: boolean;
  className?: string;
  children: (busy: boolean) => ReactNode;
}) {
  const t = useT();
  const id = useId();
  const { add, busy } = useAddSize();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    const result = await add(text);
    if ('error' in result) return setError(result.error);
    setText('');
    onAdded(result.size);
  };

  return (
    <form
      noValidate
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-1 flex-col gap-2">
        <Label htmlFor={id} className="gap-1">
          {t('Class (size)')}
          <span aria-hidden className="text-destructive">
            *
          </span>
        </Label>
        <Input
          id={id}
          autoFocus={autoFocus}
          autoComplete="off"
          inputMode="numeric"
          aria-invalid={error !== null}
          aria-describedby={`${id}-message`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <p id={`${id}-message`} className="text-xs text-muted-foreground">
          {error ? (
            <span role="alert" className="text-destructive">
              {formMessageText(error, t)}
            </span>
          ) : (
            hint
          )}
        </p>
      </div>
      {children(busy)}
    </form>
  );
}
