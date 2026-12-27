'use client';

import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  type DefectDTO,
  type DefectTeamDTO,
} from '@tmt/shared';
import { DEFECT_PRIORITY_LABELS, DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { Info, Lightbulb, Link2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { BuildSelect } from '@/components/common/build-select';
import { AssigneeSelect } from '@/components/common/assignee-select';
import { FieldLabel } from '@/components/common/field-label';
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
import { useCloseGuard, type CloseRef } from '@/hooks/use-close-guard';
import { translateNow, useT } from '@/lib/i18n';
import { useDefectTeams } from '@/services/defect-teams';
import { useCreateDefect, useUpdateDefect } from '@/services/defects';
import { formResolver } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { DefectCopyPicker } from '../runs/defect-copy-picker';
import type { DefectEvidence } from '../runs/use-defect-evidence';
import { DefectStepsField } from './defect-steps-field';
import { DefectFormBody, formClass, type DefectFormLayout } from './defect-form-layout';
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
  /** `split` = two columns when the form is wide enough (the Log defect dialog). */
  layout?: DefectFormLayout;
  onDone: (saved?: DefectDTO) => void;
  /** False while the dialog around the form closes: nothing is asked then. */
  open?: boolean;
  /** Where the dialog around the form finds out how closing goes. */
  closeRef?: CloseRef;
  /** Set while something besides the text asks for an answer before closing (added files). */
  held?: DefectFormHold;
}

/** The dialog's own question, instead of "Close without saving?". `typed`: text would be lost. */
export interface DefectFormHold {
  ask: (typed: boolean) => void;
  /** Translated: shown before a link of the app. */
  leaveMessage: (typed: boolean) => string;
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
  layout = 'single',
  onDone,
  open = true,
  closeRef,
  held,
}: Props) {
  const t = useT();
  const create = useCreateDefect(projectId);
  const update = useUpdateDefect(projectId);
  const form = useForm<DefectFormValues, unknown, ReturnType<typeof defectFormSchema.parse>>({
    resolver: formResolver(defectFormSchema),
    defaultValues: defectFormValues(defect, prefill, showExternalKey),
  });

  // Read while rendering, so that the form keeps it up to date.
  const typed = form.formState.isDirty;
  const requestClose = useCloseGuard({
    changed: open && (typed || held !== undefined),
    saving: create.isPending || update.isPending,
    message: held?.leaveMessage(typed),
    ask: held && (() => held.ask(typed)),
    onClose: () => onDone(),
    closeRef,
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
  const split = layout === 'split';

  const select = (
    name: 'severity' | 'priority',
    label: string,
    values: readonly string[],
    names: Record<string, string>,
    fallback: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select value={field.value ?? fallback} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {values.map((v) => (
                <SelectItem key={v} value={v}>
                  {names[v]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const build = (name: 'foundInBuildId' | 'fixedInBuildId') => (
    <FormField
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
  );

  const version = (name: 'foundIn' | 'fixedIn') => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{name === 'foundIn' ? t('Found in') : t('Fixed in')}</FormLabel>
          <FormControl>
            <Input {...field} value={field.value ?? ''} />
          </FormControl>
          <FormDescription>
            {name === 'foundIn'
              ? t('Build / firmware / app version')
              : t('Filled when the fix is delivered')}
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className={formClass(layout)}>
        <DefectFormBody
          layout={layout}
          slots={{
            link: linkLabel && (
              <Alert variant="info">
                <Link2 />
                <AlertDescription>
                  {t('The defect will be linked to {linkLabel}.', { linkLabel })}
                </AlertDescription>
              </Alert>
            ),
            title: (
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FieldLabel label="Title" required />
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
            ),
            severity: select(
              'severity',
              t('Severity'),
              DEFECT_SEVERITIES,
              DEFECT_SEVERITY_LABELS,
              'major',
            ),
            priority: select(
              'priority',
              t('Priority'),
              DEFECT_PRIORITIES,
              DEFECT_PRIORITY_LABELS,
              'medium',
            ),
            release: (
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
            ),
            team: (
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
            ),
            assignee: (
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
            ),
            foundBuild: build('foundInBuildId'),
            fixedBuild: build('fixedInBuildId'),
            description: text('description', t('Description'), 2),
            steps: fromStep ? (
              <DefectStepsField control={form.control} failedStep={fromStep.index} />
            ) : (
              text('steps', t('Steps to reproduce'), 3)
            ),
            expected: text('expected', t('Expected result'), 2),
            actual: text('actual', t('Actual result'), 2),
            foundIn: version('foundIn'),
            fixedIn: version('fixedIn'),
            environment: text('environment', t('Environment'), 2),
            attachments: fromStep && evidence && (
              <DefectCopyPicker
                rc={fromStep.rc}
                runCode={fromStep.runCode}
                stepIndex={fromStep.index}
                evidence={evidence}
                columns={split}
              />
            ),
            externalKey: showExternalKey && (
              <FormField
                control={form.control}
                name="externalKey"
                render={({ field }) => (
                  <FormItem className={split ? undefined : 'sm:w-80'}>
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
            ),
            footer: (
              <>
                {split && (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Info aria-hidden className="size-4 shrink-0" />
                    {t('Filled from the run case. Every field can be edited.')}
                  </p>
                )}
                <div className="ml-auto flex gap-2">
                  <Button type="button" variant="outline" onClick={requestClose}>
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
              </>
            ),
          }}
        />
      </form>
    </Form>
  );
}
