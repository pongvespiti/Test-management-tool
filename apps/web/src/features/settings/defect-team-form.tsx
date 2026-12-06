'use client';

import {
  createDefectTeamSchema,
  ROLE_SETS,
  updateDefectTeamSchema,
  type DefectTeamDTO,
} from '@tmt/shared';
import { useForm } from 'react-hook-form';
import { UserSelect } from '@/components/common/user-select';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { FormButtons, TextField } from '@/features/plans/form-fields';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useCreateDefectTeam, useUpdateDefectTeam } from '@/services/defect-teams';
import { ApiError } from '@/services/client';

interface TeamFormValues {
  name: string;
  leadId: number | null;
}

const validate = (v: TeamFormValues, editing: boolean) =>
  schemaErrors(editing ? updateDefectTeamSchema : createDefectTeamSchema, v);

/** New fixing team, or change the name and lead of one. */
export function DefectTeamForm({
  projectId,
  team,
  onDone,
}: {
  projectId: number;
  team: DefectTeamDTO | null;
  onDone: () => void;
}) {
  const t = useT();
  const editing = team !== null;
  const create = useCreateDefectTeam(projectId);
  const update = useUpdateDefectTeam(projectId);
  const form = useForm<TeamFormValues>({
    defaultValues: { name: team?.name ?? '', leadId: team?.lead?.id ?? null },
    resolver: flatResolver<TeamFormValues>((v) => validate(v, editing)),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (editing) await update.mutateAsync({ teamId: team.id, ...values });
      else await create.mutateAsync(values);
      notifySuccess(translateNow('Team “{name}” saved.', { name: values.name }));
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DEFECT_TEAM_NAME_TAKEN')
        form.setError('name', {
          type: 'server',
          message: translateNow('A team with this name already exists'),
        });
      else notifyError(err, 'Could not save the team');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          control={form.control}
          name="name"
          label={t('Team name')}
          placeholder={t('e.g. App, Firmware, Cloud')}
          required
          autoFocus
        />
        <FormField
          control={form.control}
          name="leadId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Team lead')}</FormLabel>
              <FormControl>
                <UserSelect
                  projectId={projectId}
                  roles={ROLE_SETS.writeDefects}
                  placeholder="No lead yet"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormDescription>
                {t('Defects sent to this team are assigned to the lead, who can hand them on.')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormButtons
          onCancel={onDone}
          submitLabel={editing ? t('Save') : t('Add team')}
          loading={create.isPending || update.isPending}
        />
      </form>
    </Form>
  );
}
