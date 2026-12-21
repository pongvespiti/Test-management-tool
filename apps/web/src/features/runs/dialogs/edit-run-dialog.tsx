'use client';

import { JUDGEMENTS, updateRunSchema, type Judgement, type RunDTO } from '@tmt/shared';
import { JUDGEMENT_LABELS } from '@/lib/labels';
import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { DateInput } from '@/components/common/date-input';
import { IconButton } from '@/components/common/icon-button';
import { UserSelect } from '@/components/common/user-select';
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
import { ApiError } from '@/services/client';
import { useUpdateRun, type UpdateRunBody } from '@/services/runs';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { errorAt, flatResolver, schemaErrors } from '@/lib/form-errors';

export interface EditRunValues {
  code: string;
  scenario: string;
  testerId: number | null;
  testedDate: string | null;
  dueDate: string | null;
  judgement: Judgement | 'none';
  judgementNote: string;
  remark: string;
  environment: { label: string; value: string }[];
}

const NONE = 'none';

/** Request body of the form; environment rows left completely empty are dropped. */
export function editRunBody(v: EditRunValues): UpdateRunBody {
  return {
    code: v.code,
    scenario: v.scenario,
    testerId: v.testerId,
    testedDate: v.testedDate ?? '',
    dueDate: v.dueDate ?? '',
    judgement: v.judgement === NONE ? null : v.judgement,
    judgementNote: v.judgementNote,
    remark: v.remark,
    environment: v.environment.filter((e) => e.label.trim() !== '' || e.value.trim() !== ''),
  };
}

const resolver = flatResolver<EditRunValues>((v) => schemaErrors(updateRunSchema, editRunBody(v)));

function EditRunForm({ run, onDone }: { run: RunDTO; onDone: () => void }) {
  const t = useT();
  const { projectId } = useProject();
  const update = useUpdateRun(projectId);
  const form = useForm<EditRunValues>({
    resolver,
    defaultValues: {
      code: run.code,
      scenario: run.scenario ?? '',
      testerId: run.tester?.id ?? null,
      testedDate: run.testedDate,
      dueDate: run.dueDate,
      judgement: run.judgement ?? NONE,
      judgementNote: run.judgementNote ?? '',
      remark: run.remark ?? '',
      environment: run.environment.map((e) => ({ label: e.label, value: e.value })),
    },
  });
  const env = useFieldArray({ control: form.control, name: 'environment' });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await update.mutateAsync({ runId: run.id, ...editRunBody(values) });
      notifySuccess(translateNow('Run {code} saved.', { code: saved.code }));
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RUN_CODE_TAKEN')
        form.setError('code', { message: 'Another run of this plan uses this Test ID' });
      else notifyError(err, 'Could not save the run');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Test ID')}</FormLabel>
                <FormControl>
                  <Input className="font-mono" required autoFocus {...field} />
                </FormControl>
                <FormDescription>{t('Run code, e.g. AFW_01_KR')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="scenario"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Scenario')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="testerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Tester')}</FormLabel>
                <FormControl>
                  <UserSelect
                    projectId={projectId}
                    placeholder={t('Not set')}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Due date')}</FormLabel>
                <FormControl>
                  <DateInput value={field.value} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="testedDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Tested date')}</FormLabel>
                <FormControl>
                  <DateInput value={field.value} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="judgement"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Judgement')}</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={NONE}>{t('No judgement yet')}</SelectItem>
                    {JUDGEMENTS.map((j) => (
                      <SelectItem key={j} value={j}>
                        {JUDGEMENT_LABELS[j]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  {run.suggestedJudgement
                    ? `Suggested from the results: ${JUDGEMENT_LABELS[run.suggestedJudgement]}`
                    : t('No suggestion yet (untested or blocked cases)')}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="judgementNote"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Judgement note')}</FormLabel>
                <FormControl>
                  <Textarea rows={1} className="min-h-9" {...field} />
                </FormControl>
                <FormDescription>{t('Conditions or reasons for the judgement')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="remark"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Remark')}</FormLabel>
              <FormControl>
                <Textarea rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <fieldset className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-sm font-medium">{t('Environment')}</legend>
            <span className="text-xs text-muted-foreground">
              {t('Unit model, firmware, router, phone…')}
            </span>
          </div>
          {env.fields.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('No values yet.')}</p>
          )}
          {env.fields.map((row, i) => {
            const labelError = errorAt(form.formState.errors, `environment.${i}.label`);
            const valueError = errorAt(form.formState.errors, `environment.${i}.value`);
            return (
              <div key={row.id} className="flex items-start gap-2">
                <div className="flex-[0_1_40%]">
                  <Input
                    aria-label={t('Environment label {number}', { number: i + 1 })}
                    placeholder={t('Label, e.g. FW version')}
                    aria-invalid={Boolean(labelError)}
                    {...form.register(`environment.${i}.label`)}
                  />
                  {labelError && <p className="mt-1 text-xs text-destructive">{labelError}</p>}
                </div>
                <div className="flex-1">
                  <Input
                    aria-label={t('Environment value {number}', { number: i + 1 })}
                    placeholder={t('Value')}
                    aria-invalid={Boolean(valueError)}
                    {...form.register(`environment.${i}.value`)}
                  />
                  {valueError && <p className="mt-1 text-xs text-destructive">{valueError}</p>}
                </div>
                <IconButton
                  type="button"
                  label={t('Remove environment value {number}', { number: i + 1 })}
                  size="icon"
                  onClick={() => env.remove(i)}
                >
                  <Trash2 />
                </IconButton>
              </div>
            );
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-fit"
            onClick={() => env.append({ label: '', value: '' })}
          >
            <Plus />

            {t('Add value')}
          </Button>
        </fieldset>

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

/** Edit the run: Test ID, scenario, tester, tested date, judgement, remark and environment. */
export function EditRunDialog({
  open,
  run,
  onClose,
}: {
  open: boolean;
  run: RunDTO;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[780px]" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t('Edit run {code}', { code: run.code })}</DialogTitle>
        </DialogHeader>
        {open && <EditRunForm run={run} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
