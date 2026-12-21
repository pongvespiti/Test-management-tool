'use client';

import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  type DefectDTO,
  type DefectTeamDTO,
} from '@tmt/shared';
import { DEFECT_PRIORITY_LABELS, DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { Lightbulb, Link2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { BuildSelect } from '@/components/common/build-select';
import { AssigneeSelect } from '@/components/common/assignee-select';
import { FixingTeamSelect } from '@/components/common/fixing-team-select';
import { ReleaseSelect } from '@/components/common/release-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { translateNow, useT } from '@/lib/i18n';
import { useDefectTeams } from '@/services/defect-teams';
import { useCreateDefect, useUpdateDefect } from '@/services/defects';
import { formResolver } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { DefectCopyPicker } from '../runs/defect-copy-picker';
import type { DefectEvidence } from '../runs/use-defect-evidence';
import { DefectStepsField } from './defect-steps-field';
import {
  defectFormSchema,
  defectFormValues,
  type DefectFormValues,
  type DefectPrefill,
} from './defect-model';

/** The NG step a new defect is logged from (its files can be copied into the defect). */
export interface DefectStepSource {
  /** 0-based. */
  index: number;
  rc: { id: number; displayId: string; testCaseId: number | null };
  runCode: string;
}

interface Props {
  projectId: number;
  /** null = new defect. */
  defect: DefectDTO | null;
  prefill?: DefectPrefill;
  /** Link the new defect to this run case. */
  runCaseId?: number;
  /** Shown when the run case link is set (e.g. `MBS-036 in run KR_01`). */
  linkLabel?: string;
  /** Set when the defect is logged from an NG step. */
  fromStep?: DefectStepSource;
  /** The files of that step (owned by the dialog, which needs them when it closes). */
  evidence?: DefectEvidence;
  /** Manual Jira key field (hidden when the Jira integration manages the key). */
  showExternalKey: boolean;
  onDone: (saved?: DefectDTO) => void;
}

const idValue = (value: unknown) => (typeof value === 'number' ? value : null);

/** Create or edit a defect (severity, priority, assignee, release, reproduction details). */
export function DefectForm({
  projectId,
  defect,
  prefill,
  runCaseId,
  linkLabel,
  fromStep,
  evidence,
  showExternalKey,
  onDone,
}: Props) {
  const t = useT();
  const create = useCreateDefect(projectId);
  const update = useUpdateDefect(projectId);
  const form = useForm<DefectFormValues, unknown, ReturnType<typeof defectFormSchema.parse>>({
    resolver: formResolver(defectFormSchema),
    defaultValues: defectFormValues(defect, prefill, showExternalKey),
  });

  const releaseId = useWatch({ control: form.control, name: 'releaseId' });
  const teams = useDefectTeams(projectId);
  const teamId = useWatch({ control: form.control, name: 'fixingTeamId' });
  const chosenTeam = (teams.data ?? []).find((x) => x.id === teamId) ?? null;

  /**
   * Choosing a team puts its lead in Assignee when nobody is chosen yet (or the previous team's
   * lead is); the person can still be changed afterwards.
   */
  const pickTeam = (team: DefectTeamDTO | null, previous: unknown) => {
    form.setValue('fixingTeamId', team?.id ?? null, { shouldDirty: true });
    const assignee = idValue(form.getValues('assigneeId'));
    const previousLead = (teams.data ?? []).find((x) => x.id === previous)?.lead?.id ?? null;
    if (team?.lead && (assignee === null || assignee === previousLead)) {
      form.setValue('assigneeId', team.lead.id, { shouldDirty: true });
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = defect
        ? await update.mutateAsync({ defectId: defect.id, ...values })
        : await create.mutateAsync({
            ...values,
            ...(runCaseId !== undefined && { runCaseId }),
            ...(fromStep && { stepIndex: fromStep.index, copyAttachmentIds: evidence?.ids ?? [] }),
          });
      notifySuccess(
        defect
          ? translateNow('{key} saved.', { key: saved.key })
          : translateNow('{key} reported.', { key: saved.key }),
      );
      onDone(saved);
    } catch (err) {
      // A ticked file that is gone: the dialog reloads the lists, unticks it and keeps the rest.
      if (evidence && (await evidence.recoverFromCopyError(err))) return;
      notifyError(err, defect ? 'Could not save the defect' : 'Could not create the defect');
    }
  });

  const text = (
    name: 'description' | 'steps' | 'expected' | 'actual' | 'environment',
    label: string,
    rows: number,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea rows={rows} {...field} value={field.value ?? ''} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {linkLabel && (
          <Alert variant="info">
            <Link2 />
            <AlertDescription>
              {t('The defect will be linked to {linkLabel}.', { linkLabel })}
            </AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Title')}</FormLabel>
              <FormControl>
                <Input required autoFocus {...field} />
              </FormControl>
              {fromStep && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Lightbulb aria-hidden className="size-3.5 shrink-0" />
                  {t('Tip: make the title say what is wrong, e.g. {example}', {
                    example: `"[${fromStep.rc.displayId}] ${t('Set point shows 25° instead of 25.5°')}"`,
                  })}
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField
            control={form.control}
            name="severity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Severity')}</FormLabel>
                <Select value={field.value ?? 'major'} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DEFECT_SEVERITIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {DEFECT_SEVERITY_LABELS[s]}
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
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Priority')}</FormLabel>
                <Select value={field.value ?? 'medium'} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DEFECT_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {DEFECT_PRIORITY_LABELS[p]}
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
            name="releaseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Release')}</FormLabel>
                <FormControl>
                  <ReleaseSelect
                    projectId={projectId}
                    value={idValue(field.value)}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="fixingTeamId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Fixing team')}</FormLabel>
                <FormControl>
                  <FixingTeamSelect
                    projectId={projectId}
                    value={idValue(field.value)}
                    onChange={(team) => pickTeam(team, field.value)}
                  />
                </FormControl>
                <FormDescription>
                  {t('Sending a defect to a team assigns the team lead.')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="assigneeId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Assignee')}</FormLabel>
                <FormControl>
                  <AssigneeSelect
                    projectId={projectId}
                    team={chosenTeam}
                    value={idValue(field.value)}
                    keep={defect?.assignee ?? null}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['foundInBuildId', 'fixedInBuildId'] as const).map((name) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {name === 'foundInBuildId' ? t('Found in build') : t('Fixed in build')}
                  </FormLabel>
                  <FormControl>
                    <BuildSelect
                      projectId={projectId}
                      releaseId={idValue(releaseId)}
                      value={idValue(field.value)}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormDescription>
                    {name === 'foundInBuildId'
                      ? t('Application build the defect was seen on')
                      : t('Build that contains the fix')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
        {text('description', 'Description', 2)}
        {fromStep ? (
          <DefectStepsField control={form.control} failedStep={fromStep.index} />
        ) : (
          text('steps', 'Steps to reproduce', 3)
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {text('expected', 'Expected result', 2)}
          {text('actual', 'Actual result', 2)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="foundIn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Found in')}</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>{t('Build / firmware / app version')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="fixedIn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Fixed in')}</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>{t('Filled when the fix is delivered')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {text('environment', 'Environment', 2)}
        {fromStep && evidence && (
          <DefectCopyPicker
            rc={fromStep.rc}
            runCode={fromStep.runCode}
            stepIndex={fromStep.index}
            evidence={evidence}
          />
        )}
        {showExternalKey && (
          <FormField
            control={form.control}
            name="externalKey"
            render={({ field }) => (
              <FormItem className="sm:w-80">
                <FormLabel>{t('External key')}</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>
                  {t('Jira or other tracker reference, e.g. TEAM-123')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onDone()}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            loading={create.isPending || update.isPending}
            disabled={Boolean(fromStep) && !evidence?.ready}
          >
            {defect ? t('Save') : t('Create defect')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
