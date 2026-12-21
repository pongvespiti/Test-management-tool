'use client';

import {
  createDefectTeamSchema,
  ROLE_SETS,
  updateDefectTeamSchema,
  type DefectTeamDTO,
  type ProjectRole,
} from '@tmt/shared';
import { useForm } from 'react-hook-form';
import { MultiSelect } from '@/components/common/multi-select';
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
import { useMembers } from '@/services/projects';
import { useOptions } from '@/services/options';

interface TeamFormValues {
  name: string;
  leadId: number | null;
  memberIds: number[];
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
  const members = useMembers(projectId);
  const limit = useOptions().data?.limits.maxDefectTeamMembers;
  const create = useCreateDefectTeam(projectId);
  const update = useUpdateDefectTeam(projectId);
  const form = useForm<TeamFormValues>({
    defaultValues: {
      name: team?.name ?? '',
      leadId: team?.lead?.id ?? null,
      memberIds: team?.members.map((m) => m.id) ?? [],
    },
    resolver: flatResolver<TeamFormValues>((v) => validate(v, editing)),
  });

  const people = (members.data ?? [])
    .filter((m) => (ROLE_SETS.writeDefects as readonly ProjectRole[]).includes(m.role))
    .map((m) => ({ value: String(m.user.id), label: m.user.displayName }))
    .toSorted((a, b) => a.label.localeCompare(b.label));

  /** Choosing a lead makes him a member as well (the server does the same). */
  const pickLead = (leadId: number | null) => {
    form.setValue('leadId', leadId, { shouldDirty: true });
    const ids = form.getValues('memberIds');
    if (leadId !== null && !ids.includes(leadId)) {
      form.setValue('memberIds', [...ids, leadId], { shouldDirty: true });
    }
  };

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
                  placeholder={t('No lead yet')}
                  value={field.value}
                  onChange={pickLead}
                />
              </FormControl>
              <FormDescription>
                {t('Defects sent to this team are assigned to the lead, who can hand them on.')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="memberIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Members')}</FormLabel>
              <FormControl>
                <MultiSelect
                  options={people}
                  value={field.value.map(String)}
                  onChange={(v) => field.onChange(v.map(Number))}
                  maxValues={limit}
                  placeholder={t('Choose the people of this team')}
                  disabled={limit === undefined}
                />
              </FormControl>
              <FormDescription>
                {t('Members are listed first when a defect is assigned to this team.')}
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
