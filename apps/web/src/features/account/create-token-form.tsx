'use client';

import { createTokenSchema, type CreatedTokenDTO } from '@tmt/shared';
import { addDays } from 'date-fns';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { CopyButton } from '@/components/common/copy-button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/common/error-alert';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { useCreateToken } from '@/services/tokens';
import { formatDate } from '@/lib/format';
import { notifyError } from '@/lib/notify';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { SegmentedControl } from '@/components/common/list-controls';
import { CodeBlock } from './code-block';
import { junitUploadCommand, whoAmICommand } from './token-examples';

const NEVER = 'never';
const DAYS_PER_YEAR = 365;

/** "30 days", "1 year", "2 years" — whole years read better than 365/730 days. */
export function expiryLabel(days: number): string {
  if (days % DAYS_PER_YEAR === 0) {
    const years = days / DAYS_PER_YEAR;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** The expiry choices the backend offers, then "Never". */
export const expiryChoices = (days: readonly number[]) => [
  ...days.map((d) => ({ value: String(d), label: expiryLabel(d) })),
  { value: NEVER, label: 'Never' },
];

interface Values {
  name: string;
  expiry: string;
}

const toBody = (v: Values) => ({
  name: v.name,
  expiresInDays: v.expiry === NEVER ? null : Number(v.expiry),
});

/** "New API token" dialog: the form, then the token shown once with example commands. */
export function CreateTokenForm(props: {
  onClose: () => void;
  /** Called when the token is shown (the dialog should then not close by accident). */
  onCreated?: () => void;
}) {
  const expiry = useOptions().data?.tokenExpiry;
  if (!expiry) return <TokenFormSkeleton />;
  return <TokenForm {...props} days={expiry.days} defaultDays={expiry.defaultDays} />;
}

function TokenFormSkeleton() {
  return (
    <div className="flex justify-center py-8" aria-busy="true">
      <Spinner className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}

function TokenForm({
  onClose,
  onCreated,
  days,
  defaultDays,
}: {
  onClose: () => void;
  onCreated?: () => void;
  days: number[];
  defaultDays: number;
}) {
  const t = useT();
  const create = useCreateToken();
  const [now] = useState(() => new Date());
  const [created, setCreated] = useState<CreatedTokenDTO | null>(null);
  const form = useForm<Values>({
    defaultValues: { name: '', expiry: String(defaultDays) },
    resolver: flatResolver((v) =>
      schemaErrors(createTokenSchema, toBody(v), (p) => (p === 'expiresInDays' ? 'expiry' : p)),
    ),
  });
  const expiry = useWatch({ control: form.control, name: 'expiry' });

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      setCreated(await create.mutateAsync(toBody(v)));
      onCreated?.();
    } catch (err) {
      notifyError(err, 'Could not create the token');
    }
  });

  if (created) return <TokenCreated token={created} onClose={onClose} />;

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Name')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('Jenkins — ACS nightly JUnit upload')}
                  required
                  autoFocus
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {t('What the token is for, e.g. the CI job or script that uses it')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="expiry"
          render={({ field }) => (
            <div className="grid gap-2">
              <p id="token-expiry-label" className="text-sm font-medium">
                {t('Expires')}
              </p>
              <SegmentedControl
                aria-labelledby="token-expiry-label"
                options={expiryChoices(days)}
                value={field.value}
                onChange={field.onChange}
                size="default"
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                {expiry === NEVER
                  ? t(
                      'The token works until you revoke it. Prefer an expiry for tokens stored in CI systems.',
                    )
                  : `The token stops working on ${formatDate(addDays(now, Number(expiry)).toISOString())}.`}
              </p>
            </div>
          )}
        />
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={create.isPending}>
            {t('Create token')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

function TokenCreated({ token, onClose }: { token: CreatedTokenDTO; onClose: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <Alert variant="warning">
        <TriangleAlert />
        <AlertTitle>{t('Copy the token now')}</AlertTitle>
        <AlertDescription className="block">
          {t(
            'This is the only time it is shown. Store it like a password, e.g. as a secret variable',
          )}{' '}
          <span className="font-mono">{t('TMT_TOKEN')}</span>{' '}
          {t('in your CI system. It acts with your project roles.')}
        </AlertDescription>
      </Alert>
      <div>
        <p id="new-token-label" className="mb-1 text-sm font-medium">
          {token.name}
        </p>
        <div className="flex items-center gap-2">
          <Input
            value={token.token}
            readOnly
            aria-labelledby="new-token-label"
            className="flex-1 font-mono"
            onFocus={(e) => e.currentTarget.select()}
          />
          <CopyButton value={token.token} label={t('Copy token')} />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {token.expiresAt ? `Expires ${formatDate(token.expiresAt)}` : t('Never expires')}{' '}
          {t('· listed as')} <span className="font-mono">{token.prefix}…</span>
        </p>
      </div>
      <CodeBlock
        label={t('Try it — who am I?')}
        code={whoAmICommand(token.token)}
        copyLabel={t('Copy command')}
      />
      <CodeBlock
        label={t('Upload JUnit results from CI')}
        code={junitUploadCommand()}
        copyLabel={t('Copy command')}
      />
      <DialogFooter>
        <Button onClick={onClose}>{t('I have copied the token')}</Button>
      </DialogFooter>
    </div>
  );
}
