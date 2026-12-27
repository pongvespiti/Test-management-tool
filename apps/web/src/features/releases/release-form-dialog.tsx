'use client';

import { RELEASE_STATUSES, releaseSchema, type ReleaseDTO } from '@tmt/shared';
import { RELEASE_STATUS_LABELS } from '@/lib/labels';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { DateInput } from '@/components/common/date-input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCloseGuard, useFormClose, type CloseRef } from '@/hooks/use-close-guard';
import { translateNow, useT } from '@/lib/i18n';
import { versionRefusalText } from '@/features/catalog/app-support/app-support-texts';
import { AppVersionsDialog } from '@/features/catalog/app-support/app-versions-dialog';
import { useCanEditCatalog } from '@/features/catalog/use-catalog-rights';
import { useAppVersions } from '@/services/app-versions';
import { useCreateRelease, useUpdateRelease } from '@/services/projects';
import { ReleaseAppVersionField } from './release-app-version-field';
import { formResolver } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';

/** Release fields plus the date-order rule of the form. */
export const releaseFormSchema = releaseSchema.superRefine((v, ctx) => {
  if (v.startDate && v.endDate && v.endDate < v.startDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'The end date is before the start date',
    });
  }
});

function defaults(release: ReleaseDTO | null) {
  return {
    name: release?.name ?? '',
    description: release?.description ?? '',
    startDate: release?.startDate ?? null,
    endDate: release?.endDate ?? null,
    status: release?.status ?? 'planned',
    appVersionId: release?.appVersionId ?? null,
  };
}

function ReleaseForm({
  projectId,
  release,
  open,
  closeRef,
  onDone,
}: {
  projectId: number;
  release: ReleaseDTO | null;
  /** False while the closed dialog fades out: nothing is left to ask about. */
  open: boolean;
  closeRef: CloseRef;
  onDone: () => void;
}) {
  const t = useT();
  const create = useCreateRelease(projectId);
  const update = useUpdateRelease(projectId);
  const form = useForm({
    resolver: formResolver(releaseFormSchema),
    defaultValues: defaults(release),
  });
  const requestClose = useCloseGuard({
    changed: open && form.formState.isDirty,
    saving: create.isPending || update.isPending,
    onClose: onDone,
    closeRef,
  });
  const versions = useAppVersions();
  const canEditCatalog = useCanEditCatalog();
  const [versionsOpen, setVersionsOpen] = useState(false);
  const versionField = useRef<HTMLButtonElement>(null);
  const name = useWatch({ control: form.control, name: 'name' });
  const [linkedVersion] = useState(() => release?.appVersionId ?? null);

  const onSubmit = form.handleSubmit(async ({ appVersionId, ...rest }) => {
    // Releases have no `updatedAt`: the version is sent only when it was changed here, so that
    // saving something else never undoes what another person set meanwhile.
    const values = appVersionId === linkedVersion ? rest : { ...rest, appVersionId };
    try {
      if (release) await update.mutateAsync({ releaseId: release.id, ...values });
      else await create.mutateAsync(values);
      notifySuccess(
        release
          ? translateNow('Release {name} saved.', { name: values.name })
          : translateNow('Release {name} created.', { name: values.name }),
      );
      onDone();
    } catch (err) {
      const refused = versionRefusalText(err, translateNow);
      if (!refused) return notifyError(err, 'Could not save the release');
      // The refused version may leave the list: it must not stay chosen where nobody sees it.
      form.setValue('appVersionId', linkedVersion);
      form.setError('appVersionId', { message: refused });
      void versions.refetch();
    }
  });

  return (
    <>
      <Form {...form}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Name')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('e.g. FW 2.4.0')} required autoFocus {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Description')}</FormLabel>
                <FormControl>
                  <Textarea rows={2} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="startDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Start date')}</FormLabel>
                  <FormControl>
                    <DateInput value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('End date')}</FormLabel>
                  <FormControl>
                    <DateInput value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Status')}</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {RELEASE_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {RELEASE_STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="appVersionId"
              render={({ field }) => (
                <ReleaseAppVersionField
                  // The schema takes anything it can read as an id; this field sets numbers only.
                  value={typeof field.value === 'number' ? field.value : null}
                  onChange={field.onChange}
                  releaseName={name}
                  linkedId={linkedVersion}
                  versions={versions}
                  onOpenVersions={canEditCatalog ? () => setVersionsOpen(true) : undefined}
                  triggerRef={versionField}
                />
              )}
            />
          </div>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={requestClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={create.isPending || update.isPending}>
              {release ? t('Save') : t('Create release')}
            </Button>
          </DialogFooter>
        </form>
      </Form>
      {/* Outside the form: a submit in the dialog would save the release too. */}
      {versionsOpen && (
        <AppVersionsDialog focusAfter={versionField} onClose={() => setVersionsOpen(false)} />
      )}
    </>
  );
}

/** Create (`release` = null) or edit a release. */
export function ReleaseFormDialog({
  open,
  projectId,
  release,
  formKey,
  onClose,
}: {
  open: boolean;
  projectId: number;
  release: ReleaseDTO | null;
  /** Changes on every open so the form starts fresh. */
  formKey: number;
  onClose: () => void;
}) {
  const t = useT();
  const { closeRef, requestClose } = useFormClose(onClose);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{release ? t('Edit release') : t('New release')}</DialogTitle>
        </DialogHeader>
        <ReleaseForm
          key={formKey}
          projectId={projectId}
          release={release}
          open={open}
          closeRef={closeRef}
          onDone={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
