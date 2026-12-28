'use client';

import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  type CreateUserInput,
  type ResetPasswordInput,
  type UpdateUserInput,
  type UserDTO,
} from '@tmt/shared';
import { CircleCheck, RefreshCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form';
import { CopyButton } from '@/components/common/copy-button';
import { PasswordInput } from '@/components/common/password-input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import {
  useCreateUser,
  useResetPassword,
  useUpdateUser,
  type CreateUserBody,
  type ResetPasswordBody,
  type UpdateUserBody,
} from '@/services/users';
import { formResolver, generatePassword } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';

const SERVER_TEAM_TEXT =
  'Can edit the server features in Products, also without a project. A technician cannot be in it.';

/** Password field with a "Generate" button next to it. */
function GeneratedPasswordField<V extends FieldValues>({
  form,
  name,
  label,
  description,
}: {
  form: UseFormReturn<V>;
  name: Path<V>;
  label: string;
  description?: string;
}) {
  const t = useT();
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  required
                  {...field}
                  value={(field.value as string | undefined) ?? ''}
                />
              </FormControl>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                form.setValue(name, generatePassword() as V[typeof name], {
                  shouldDirty: true,
                  shouldValidate: form.formState.isSubmitted,
                })
              }
            >
              <RefreshCw />

              {t('Generate')}
            </Button>
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function CredentialRow({
  label,
  value,
  copyLabel,
}: {
  label: string;
  value: string;
  copyLabel: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-sm text-muted-foreground">{label}</span>
      <code className="rounded-sm bg-card px-1.5 py-0.5 font-mono text-sm text-foreground">
        {value}
      </code>
      <CopyButton value={value} label={copyLabel} />
    </div>
  );
}

/** Shows sign-in details once so the admin can hand them over. */
export function CredentialsNotice({
  title,
  displayName,
  username,
  password,
}: {
  title: string;
  displayName: string;
  username: string;
  password: string;
}) {
  const t = useT();
  return (
    <Alert variant="success">
      <CircleCheck />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="gap-2">
        <p className="text-foreground">
          {t(
            'Give these sign-in details to {displayName}. They must choose a new password when they first sign in. The password is not shown again.',
            { displayName },
          )}
        </p>
        <CredentialRow label={t('Username')} value={username} copyLabel={t('Copy username')} />
        <CredentialRow label={t('Password')} value={password} copyLabel={t('Copy password')} />
      </AlertDescription>
    </Alert>
  );
}

function Done({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      {children}
      <DialogFooter>
        <Button onClick={onDone}>{t('Done')}</Button>
      </DialogFooter>
    </div>
  );
}

/** Body of the "New user" dialog; after success it shows the initial credentials. */
export function CreateUserForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const create = useCreateUser();
  const [initialPassword] = useState(generatePassword);
  const [created, setCreated] = useState<{
    displayName: string;
    username: string;
    password: string;
  } | null>(null);
  const form = useForm<CreateUserBody, unknown, CreateUserInput>({
    resolver: formResolver(createUserSchema),
    defaultValues: {
      username: '',
      displayName: '',
      email: '',
      isAdmin: false,
      isTechnician: false,
      isServerTeam: false,
      password: initialPassword,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const user = await create.mutateAsync(values);
      setCreated({
        displayName: user.displayName,
        username: user.username,
        password: values.password,
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'USERNAME_TAKEN')
        form.setError('username', { message: 'This username is already taken' });
      else if (err instanceof ApiError && err.code === 'ADMIN_TECHNICIAN')
        form.setError('isTechnician', { message: err.message });
      else if (err instanceof ApiError && err.code === 'SERVER_TEAM_TECHNICIAN')
        form.setError('isServerTeam', { message: err.message });
      else notifyError(err, 'Could not create the user');
    }
  });

  if (created)
    return (
      <Done onDone={onDone}>
        <CredentialsNotice title={t('User created')} {...created} />
      </Done>
    );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Username')}</FormLabel>
                <FormControl>
                  <Input required autoComplete="off" autoFocus {...field} />
                </FormControl>
                <FormDescription>{t('Used to sign in')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="displayName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Display name')}</FormLabel>
                <FormControl>
                  <Input required {...field} />
                </FormControl>
                <FormDescription>{t('Shown in results and reports')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Email')}</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="off" {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <GeneratedPasswordField
          form={form}
          name="password"
          label={t('Initial password')}
          description={t('At least 8 characters. The user must change it at first sign-in.')}
        />
        <FormField
          control={form.control}
          name="isAdmin"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Checkbox
                  checked={field.value === true}
                  onCheckedChange={(c) => field.onChange(c === true)}
                  className="mt-0.5"
                />
              </FormControl>
              <div className="grid gap-1">
                <FormLabel>{t('Administrator')}</FormLabel>
                <FormDescription>{t('Can manage users and every project')}</FormDescription>
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="isTechnician"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Checkbox
                  checked={field.value === true}
                  onCheckedChange={(c) => field.onChange(c === true)}
                  className="mt-0.5"
                />
              </FormControl>
              <div className="grid gap-1">
                <FormLabel>{t('Technician')}</FormLabel>
                <FormDescription>
                  {t(
                    'Sees only the test stands and handles install / uninstall requests; no projects or test cases',
                  )}
                </FormDescription>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="isServerTeam"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Checkbox
                  checked={field.value === true}
                  onCheckedChange={(c) => field.onChange(c === true)}
                  className="mt-0.5"
                />
              </FormControl>
              <div className="grid gap-1">
                <FormLabel>{t('Server team')}</FormLabel>
                <FormDescription>{t(SERVER_TEAM_TEXT)}</FormDescription>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={create.isPending}>
            {t('Create user')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Body of the "Edit user" dialog. Admins cannot demote or deactivate themselves. */
export function EditUserForm({ user, onDone }: { user: UserDTO; onDone: () => void }) {
  const t = useT();
  const { user: me } = useAuth();
  const isSelf = me?.id === user.id;
  const update = useUpdateUser();
  const form = useForm<UpdateUserBody, unknown, UpdateUserInput>({
    resolver: formResolver(updateUserSchema),
    defaultValues: {
      displayName: user.displayName,
      email: user.email ?? '',
      isAdmin: user.isAdmin,
      isTechnician: user.isTechnician,
      isServerTeam: user.isServerTeam,
      isActive: user.isActive,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync({ userId: user.id, ...values });
      notifySuccess(`${values.displayName ?? user.displayName} updated.`);
      onDone();
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.code === 'ADMIN_TECHNICIAN' || err.code === 'USER_HAS_PROJECTS')
      )
        form.setError('isTechnician', { message: err.message });
      else if (err instanceof ApiError && err.code === 'SERVER_TEAM_TECHNICIAN')
        form.setError('isServerTeam', { message: err.message });
      else notifyError(err, 'Could not update the user');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-2">
          <Label htmlFor="edit-user-username">{t('Username')}</Label>
          <Input id="edit-user-username" value={user.username} disabled />
          <p className="text-xs text-muted-foreground">{t('Usernames cannot be changed')}</p>
        </div>
        <FormField
          control={form.control}
          name="displayName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Display name')}</FormLabel>
              <FormControl>
                <Input required autoFocus {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Email')}</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="off" {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {(
          [
            {
              name: 'isAdmin',
              label: 'Administrator',
              description: isSelf
                ? 'You cannot remove your own administrator rights'
                : 'Can manage users and every project',
            },
            {
              name: 'isTechnician',
              label: 'Technician',
              description: isSelf
                ? 'You cannot change this for your own account'
                : 'Sees only the test stands; cannot be in projects',
            },
            { name: 'isServerTeam', label: 'Server team', description: SERVER_TEAM_TEXT },
            {
              name: 'isActive',
              label: 'Active',
              description: isSelf
                ? 'You cannot deactivate your own account'
                : 'Inactive users cannot sign in; their history is kept',
            },
          ] as const
        ).map((s) => (
          <FormField
            key={s.name}
            control={form.control}
            name={s.name}
            render={({ field }) => (
              <FormItem className="flex items-start gap-3">
                <FormControl>
                  <Switch
                    checked={field.value === true}
                    onCheckedChange={field.onChange}
                    disabled={isSelf && s.name !== 'isServerTeam'}
                    className="mt-0.5"
                  />
                </FormControl>
                <div className="grid gap-1">
                  <FormLabel>{t(s.label)}</FormLabel>
                  <FormDescription>{t(s.description)}</FormDescription>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
        ))}
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={update.isPending}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Body of the "Reset password" dialog: signs the user out everywhere and forces a change. */
export function ResetPasswordForm({ user, onDone }: { user: UserDTO; onDone: () => void }) {
  const t = useT();
  const reset = useResetPassword();
  const [initialPassword] = useState(generatePassword);
  const [done, setDone] = useState<string | null>(null);
  const form = useForm<ResetPasswordBody, unknown, ResetPasswordInput>({
    resolver: formResolver(resetPasswordSchema),
    defaultValues: { newPassword: initialPassword },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await reset.mutateAsync({ userId: user.id, newPassword: values.newPassword });
      setDone(values.newPassword);
    } catch (err) {
      notifyError(err, 'Could not reset the password');
    }
  });

  if (done)
    return (
      <Done onDone={onDone}>
        <CredentialsNotice
          title={t('Password reset')}
          displayName={user.displayName}
          username={user.username}
          password={done}
        />
      </Done>
    );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <p className="text-sm">
          {t(
            '{displayName} ({username}) will be signed out on every device and must choose a new password at next sign-in.',
            { displayName: user.displayName, username: user.username },
          )}
        </p>
        <GeneratedPasswordField form={form} name="newPassword" label={t('Temporary password')} />
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            loading={reset.isPending}
            className="bg-warning text-white hover:bg-warning/90"
          >
            {t('Reset password')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
