'use client';

import { TriangleAlert } from 'lucide-react';
import type { UserRef } from '@tmt/shared';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import {
  useFormContext,
  useWatch,
  type Control,
  type FieldPath,
  type FieldValues,
  type PathValue,
} from 'react-hook-form';
import { BuildSelect } from '@/components/common/build-select';
import { DateInput } from '@/components/common/date-input';
import { UserSelect } from '@/components/common/user-select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { useTesterChoices } from './use-tester-choices';

interface FieldProps<V extends FieldValues> {
  control: Control<V>;
  name: FieldPath<V>;
  label: string;
  description?: ReactNode;
}

/** Single-line text field (`mono` for codes and paths). */
export function TextField<V extends FieldValues>({
  control,
  name,
  label,
  description,
  mono = false,
  ...input
}: FieldProps<V> & { mono?: boolean } & Pick<
    ComponentProps<'input'>,
    'placeholder' | 'required' | 'autoFocus'
  >) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              className={mono ? 'font-mono' : undefined}
              {...input}
              {...field}
              value={(field.value as string | null | undefined) ?? ''}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Multi-line text field. */
export function TextareaField<V extends FieldValues>({
  control,
  name,
  label,
  description,
  rows = 2,
  placeholder,
}: FieldProps<V> & { rows?: number; placeholder?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea
              rows={rows}
              placeholder={placeholder}
              {...field}
              value={(field.value as string | null | undefined) ?? ''}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * Who tests the run, among the people the server lets be chosen. A value taken over from another
 * run is emptied when the person may not be chosen (`current` keeps it: an unchanged tester stays).
 */
export function TesterField<V extends FieldValues>({
  control,
  name,
  projectId,
  label = 'Tester',
  current,
}: Omit<FieldProps<V>, 'label'> & {
  projectId: number;
  label?: string;
  /** The tester the run has now (Edit). */
  current?: UserRef | null;
}) {
  const t = useT();
  const { people, mayChangeOthers, isReady } = useTesterChoices(projectId);
  const { resetField } = useFormContext<V>();
  const value = useWatch({ control, name }) as number | null;
  const editing = current !== undefined;
  const notAllowed = !editing && isReady && value !== null && !people.some((u) => u.id === value);

  useEffect(() => {
    if (notAllowed) resetField(name, { defaultValue: null as PathValue<V, FieldPath<V>> });
  }, [notAllowed, resetField, name]);

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <UserSelect
              projectId={projectId}
              value={(field.value as number | null) ?? null}
              onChange={field.onChange}
              people={people}
              current={current}
              disabled={!isReady || (editing && !mayChangeOthers)}
            />
          </FormControl>
          {editing && !mayChangeOthers && (
            <FormDescription>{t('Only a lead or manager changes the tester')}</FormDescription>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Application build under test, chosen among the builds of the plan's release. */
export function BuildField<V extends FieldValues>({
  control,
  name,
  projectId,
  releaseId,
  label = 'Build',
  description,
}: Omit<FieldProps<V>, 'label'> & { projectId: number; releaseId: number | null; label?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <BuildSelect
              projectId={projectId}
              releaseId={releaseId}
              value={(field.value as number | null) ?? null}
              onChange={field.onChange}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** `YYYY-MM-DD` date field. */
export function DateField<V extends FieldValues>({ control, name, label }: FieldProps<V>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <DateInput value={field.value as string | null} onChange={field.onChange} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** On/off option with a label and an optional explanation. */
export function SwitchField<V extends FieldValues>({
  control,
  name,
  label,
  description,
}: FieldProps<V>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex items-start gap-3">
          <FormControl>
            <Switch
              checked={field.value === true}
              onCheckedChange={field.onChange}
              className="mt-0.5"
            />
          </FormControl>
          <div className="grid gap-1">
            <FormLabel className="font-normal">{label}</FormLabel>
            {description && <FormDescription>{description}</FormDescription>}
          </div>
        </FormItem>
      )}
    />
  );
}

/** Orange box above a form for errors that belong to no single field. */
export function FormAlert({ message, title }: { message: string | null; title: string }) {
  if (!message) return null;
  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/** Cancel + submit of a dialog form. */
export function FormButtons({
  onCancel,
  submitLabel,
  loading,
  disabled,
  sticky = false,
}: {
  onCancel: () => void;
  submitLabel: string;
  loading: boolean;
  disabled?: boolean;
  /** Stays in view while a long form scrolls inside its dialog. */
  sticky?: boolean;
}) {
  const t = useT();
  return (
    <DialogFooter
      className={
        sticky ? 'sticky -bottom-6 z-10 -mx-6 -mb-6 border-t bg-background px-6 py-3' : 'mt-1'
      }
    >
      <Button type="button" variant="outline" onClick={onCancel}>
        {t('Cancel')}
      </Button>
      <Button type="submit" loading={loading} disabled={disabled}>
        {submitLabel}
      </Button>
    </DialogFooter>
  );
}
