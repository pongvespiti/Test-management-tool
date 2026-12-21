'use client';

import { createPlanSchema, REPORT_MODES, type PlanDTO, type ReportMode } from '@tmt/shared';
import { REPORT_MODE_LABELS } from '@/lib/labels';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { ReleaseSelect } from '@/components/common/release-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useCreatePlan, useUpdatePlan } from '@/services/plans';
import { useReleases } from '@/services/projects';
import { useTemplates } from '@/services/templates';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { DateField } from './form-fields';
import { templateOptions } from './plan-utils';

export interface PlanFormValues {
  docNo: string;
  title: string;
  releaseId: number | null;
  /** Select value; `'0'` = no specific template (project default at export time). */
  templateId: string;
  purpose: string;
  testMethod: string;
  judgementCriteria: string;
  rawDataPath: string;
  reportMode: ReportMode;
  startDate: string | null;
  dueDate: string | null;
}

export function planFormValues(
  plan: PlanDTO | null,
  defaultReleaseId: number | null = null,
): PlanFormValues {
  return {
    docNo: plan?.docNo ?? '',
    title: plan?.title ?? '',
    releaseId: plan ? (plan.release?.id ?? null) : defaultReleaseId,
    templateId: String(plan?.templateId ?? 0),
    purpose: plan?.purpose ?? '',
    testMethod: plan?.testMethod ?? '',
    judgementCriteria: plan?.judgementCriteria ?? '',
    rawDataPath: plan?.rawDataPath ?? '',
    reportMode: plan?.reportMode ?? 'per_run',
    startDate: plan?.startDate ?? null,
    dueDate: plan?.dueDate ?? null,
  };
}

/**
 * Values of a new plan copied from `source` (Duplicate): the same release, template and texts; a
 * new Doc No. and dates are left to fill in. Runs and results are not copied.
 */
export function planCopyValues(source: PlanDTO): PlanFormValues {
  return { ...planFormValues(source), docNo: '', startDate: null, dueDate: null };
}

/** Request body of the form (the built-in default template, id 0, is stored as "no template"). */
export function planBody(v: PlanFormValues) {
  return {
    docNo: v.docNo,
    title: v.title,
    releaseId: v.releaseId,
    templateId: toId(v.templateId),
    purpose: v.purpose,
    testMethod: v.testMethod,
    judgementCriteria: v.judgementCriteria,
    rawDataPath: v.rawDataPath,
    reportMode: v.reportMode,
    startDate: v.startDate ?? '',
    dueDate: v.dueDate ?? '',
  };
}

const resolver = flatResolver<PlanFormValues>((v) => schemaErrors(createPlanSchema, planBody(v)));

interface PlanFormProps {
  projectId: number;
  /** null = new plan. */
  plan: PlanDTO | null;
  /** Release preselected for a new plan. */
  defaultReleaseId?: number | null;
  /** New plan that starts as a copy of this one (plan must be null). */
  copyFrom?: PlanDTO | null;
  onDone: (saved?: PlanDTO) => void;
}

/** Create or edit a test plan (header fields of the controlled test report). */
export function PlanForm({
  projectId,
  plan,
  defaultReleaseId = null,
  copyFrom = null,
  onDone,
}: PlanFormProps) {
  const t = useT();
  const create = useCreatePlan(projectId);
  const update = useUpdatePlan(projectId);
  const templates = useTemplates(projectId);
  const form = useForm<PlanFormValues>({
    defaultValues:
      !plan && copyFrom ? planCopyValues(copyFrom) : planFormValues(plan, defaultReleaseId),
    resolver,
  });

  const keepTemplateId = (plan ?? copyFrom)?.templateId ?? null;
  const options = useMemo(
    () => templateOptions(templates.data ?? [], keepTemplateId),
    [templates.data, keepTemplateId],
  );

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const body = planBody(values);
      const saved = plan
        ? await update.mutateAsync({ planId: plan.id, ...body })
        : await create.mutateAsync(body);
      notifySuccess(
        plan
          ? translateNow('{docNo} saved.', { docNo: saved.docNo })
          : translateNow('Test plan {docNo} created.', { docNo: saved.docNo }),
      );
      onDone(saved);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DOC_NO_TAKEN')
        form.setError('docNo', { message: 'Another test plan in this project uses this Doc No.' });
      else if (err instanceof ApiError && err.code === 'PLAN_LOCKED')
        notifyError(err, 'The plan is completed');
      else notifyError(err, 'Could not save the test plan');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="docNo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Doc No.')}</FormLabel>
                <FormControl>
                  <Input
                    className="font-mono"
                    required
                    placeholder={t('e.g. 26TR-TEAM-11-01')}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  {t('The number from the company document system')}
                </FormDescription>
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
                    placeholder={t('No release')}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription>
                  {t('Groups plans on the dashboard and in reports')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField control={form.control} name="startDate" label={t('Start date')} />
          <DateField control={form.control} name="dueDate" label={t('Due date')} />
        </div>
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Title')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('e.g. Unit operation test — ACU18BV1S')}
                  required
                  autoFocus
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="purpose"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Purpose')}</FormLabel>
              <FormControl>
                <Textarea placeholder={t('To confirm …')} rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="testMethod"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Test method')}</FormLabel>
              <FormControl>
                <Textarea rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="judgementCriteria"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Judgement criteria')}</FormLabel>
              <FormControl>
                <Textarea rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="rawDataPath"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Raw data path')}</FormLabel>
                <FormControl>
                  <Input className="font-mono" placeholder="\\server\share\raw-data" {...field} />
                </FormControl>
                <FormDescription>{t('Folder with logs, screenshots and videos')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="templateId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Report template')}</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={templates.isPending}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {options.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  {t('Excel form filled when the test report is exported')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="reportMode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Test reports')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full" aria-label={t('Test reports')}>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {REPORT_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {REPORT_MODE_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                {t('How the test reports of this plan are cut when exported')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onDone()}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={create.isPending || update.isPending}>
            {plan ? t('Save') : t('Create test plan')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Dialog around {@link PlanForm}: "New test plan" or "Edit <doc no.>". */
export function PlanFormDialog({
  open,
  formKey,
  plan,
  defaultReleaseId = null,
  copyFrom = null,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Changes on every open so the form starts fresh. */
  formKey: number;
  plan: PlanDTO | null;
  defaultReleaseId?: number | null;
  /** "Duplicate": a new plan prefilled from this one. */
  copyFrom?: PlanDTO | null;
  onClose: () => void;
  onSaved?: (plan: PlanDTO) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        {...(plan || !copyFrom ? { 'aria-describedby': undefined } : {})}
        className="sm:max-w-[780px]"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {plan
              ? `Edit ${plan.docNo}`
              : copyFrom
                ? t('Duplicate {docNo}', { docNo: copyFrom.docNo })
                : t('New test plan')}
          </DialogTitle>
          {!plan && copyFrom && (
            <DialogDescription>
              {t(
                'A new plan with the same release, template and texts. Runs and results are not copied.',
              )}
            </DialogDescription>
          )}
        </DialogHeader>
        <PlanForm
          key={formKey}
          projectId={projectId}
          plan={plan}
          defaultReleaseId={defaultReleaseId}
          copyFrom={copyFrom}
          onDone={(saved) => {
            onClose();
            if (saved) onSaved?.(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** "New test plan" dialog; opens the new plan when it is created. */
export function NewPlanDialog({
  open,
  formKey,
  onClose,
  releaseId,
}: {
  open: boolean;
  formKey: number;
  onClose: () => void;
  /** Release to preselect; default = the active release (if any). */
  releaseId?: number | null;
}) {
  const { projectId } = useProject();
  const router = useRouter();
  const releases = useReleases(projectId);
  const defaultRelease = releaseId ?? releases.data?.find((r) => r.status === 'active')?.id ?? null;
  return (
    <PlanFormDialog
      open={open}
      formKey={formKey}
      plan={null}
      defaultReleaseId={defaultRelease}
      onClose={onClose}
      onSaved={(saved) => router.push(routes.plan(projectId, saved.id))}
    />
  );
}
