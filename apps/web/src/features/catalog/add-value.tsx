'use client';

import { Plus } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formMessageText } from '@/lib/forms';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const ADD_VALUE_ATTRIBUTE = 'data-add-value';

/**
 * For `onEscapeKeyDown` of a dialog that holds an {@link AddValue}: Escape in the open field closes
 * the field, not the dialog with everything typed in it.
 */
export function keepDialogOpenWhileAdding(event: globalThis.KeyboardEvent): void {
  const target = event.target;
  if (target instanceof Element && target.closest(`[${ADD_VALUE_ATTRIBUTE}]`))
    event.preventDefault();
}

/**
 * "+ Add market": a button that opens one small field beside a list of choices. It sits inside
 * another form, so Enter adds the value and never submits that form.
 */
export function AddValue({
  label,
  fieldLabel,
  onAdd,
  hint,
  inputMode,
  buttonClassName,
}: {
  /** English text of the button, e.g. "Add market". */
  label: string;
  /** English name of the field, e.g. "New market". */
  fieldLabel: string;
  /** Adds the value and returns `null`, or what is wrong with it. */
  onAdd: (text: string) => string | null | Promise<string | null>;
  hint?: string;
  inputMode?: 'numeric';
  buttonClassName?: string;
}) {
  const t = useT();
  const messageId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The field takes the place of the button, so the button gets the focus back when it returns.
  const returnFocus = useRef(false);

  const close = () => {
    returnFocus.current = true;
    setOpen(false);
    setText('');
    setError(null);
  };
  const add = async () => {
    if (busy) return;
    setBusy(true);
    const problem = await onAdd(text);
    setBusy(false);
    if (problem === null) close();
    else setError(problem);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void add();
    } else if (e.key === 'Escape') {
      close();
    }
  };

  if (!open) {
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className={cn('text-primary', buttonClassName)}
        ref={(node) => {
          if (node && returnFocus.current) {
            returnFocus.current = false;
            node.focus();
          }
        }}
        onClick={() => setOpen(true)}
      >
        <Plus /> {t(label)}
      </Button>
    );
  }
  const name = t(fieldLabel);
  return (
    <div {...{ [ADD_VALUE_ATTRIBUTE]: '' }} className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <Input
          autoFocus
          aria-label={name}
          aria-invalid={error !== null}
          aria-describedby={messageId}
          placeholder={name}
          inputMode={inputMode}
          className="h-8 w-40"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={busy}
          aria-label={t(label)}
          onClick={() => void add()}
        >
          {t('Add')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('Cancel: {name}', { name })}
          onClick={close}
        >
          {t('Cancel')}
        </Button>
      </div>
      <p id={messageId} className="text-xs text-muted-foreground">
        {error ? (
          <span role="alert" className="text-destructive">
            {formMessageText(error, t)}
          </span>
        ) : (
          hint && t(hint)
        )}
      </p>
    </div>
  );
}
