'use client';

import { createTimeEntrySchema, type RunDTO, type TimeEntryKind } from '@tmt/shared';
import { useForm } from 'react-hook-form';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { DateInput } from '@/components/common/date-input';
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
import { TIME_ENTRY_LABELS } from '@/lib/labels';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useAuth } from '@/providers/auth-provider';
import { useOptions } from '@/services/options';
import { useLogTime, type LogTimeBody } from '@/services/time-entries';
import { useProjectRuns } from '@/services/runs';

export interface LogTimeValues {
  runId: number | null;
  kind: TimeEntryKind;
  /** Text of the number field. */
  minutes: string;
  date: string | null;
  note: string;
}

/** Request body of the form values (what the shared schema checks). */
export function logTimeBody(v: LogTimeValues): LogTimeBody {
  return {
    kind: v.kind,
    // An empty field is sent as missing so the schema says "required".
    minutes: (v.minutes.trim() === '' ? undefined : Number(v.minutes)) as number,
    note: v.note,
    ...(v.date ? { date: v.date } : {}),
  };
}

const resolver = flatResolver<LogTimeValues>((v) => ({
  ...schemaErrors(createTimeEntrySchema, logTimeBody(v)),
  ...(v.runId === null ? { runId: 'Choose the run this time belongs to' } : {}),
}));

interface Props {
  open: boolean;
  onClose: () => void;
  /** The run to log on; without it the person picks one of their runs. */
  run?: Pick<RunDTO, 'id' | 'code'>;
}

/** Logs time spent outside the cases of a run: set-up, preparing devices, other work. */
export function LogTimeDialog({ open, onClose, run }: Props) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{t('Log time')}</DialogTitle>
          <DialogDescription>
            {t('Time spent on a run outside its cases, such as set-up or preparing devices.')}
          </DialogDescription>
        </DialogHeader>
        <LogTimeForm run={run} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function LogTimeForm({ run, onDone }: { run?: Props['run']; onDone: () => void }) {
  const t = useT();
  const { projectId } = useProject();
  const { user } = useAuth();
  const options = useOptions().data;
  const log = useLogTime(projectId);
  // The person's own runs of plans that are still open.
  const runs = useProjectRuns(
    projectId,
    { testerId: user ? [user.id] : [], planStatus: ['draft', 'in_progress'] },
    { enabled: !run && user !== null },
  );
  const form = useForm<LogTimeValues>({
    resolver,
    defaultValues: { runId: run?.id ?? null, kind: 'setup', minutes: '', date: null, note: '' },
  });
  const kinds = options?.timer.entryKinds ?? [];
  const maxMinutes = options?.limits.maxTimeEntryMinutes;
  const maxNote = options?.limits.maxTimeEntryNote;

  const onSubmit = form.handleSubmit(async (values) => {
    if (values.runId === null) return;
    try {
      await log.mutateAsync({ runId: values.runId, ...logTimeBody(values) });
      notifySuccess(translateNow('Time logged.'));
      onDone();
    } catch (err) {
      notifyError(err, 'Could not log the time');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {!run && (
          <FormField
            control={form.control}
            name="runId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Run')}</FormLabel>
                <FormControl>
                  <ComboboxSelect
                    options={(runs.data?.items ?? []).map((r) => ({
                      value: String(r.id),
                      label: `${r.code} · ${r.suite.name}`,
                    }))}
                    value={field.value === null ? null : String(field.value)}
                    onChange={(v) => field.onChange(v === null ? null : Number(v))}
                    placeholder={t('Choose a run')}
                    searchPlaceholder={t('Search runs')}
                    emptyText={runs.isPending ? t('Loading…') : t('No open runs of yours')}
                    disabled={options === undefined}
                    aria-label={t('Run')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="kind"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Kind')}</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={options === undefined}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {kinds.map((k) => (
                      <SelectItem key={k} value={k}>
                        {TIME_ENTRY_LABELS[k]}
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
            name="minutes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Minutes')}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={maxMinutes}
                    step={1}
                    autoFocus
                    disabled={options === undefined}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Date')}</FormLabel>
              <FormControl>
                <DateInput value={field.value} onChange={field.onChange} placeholder={t('Today')} />
              </FormControl>
              <FormDescription>{t('Leave empty for today.')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Note')}</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  maxLength={maxNote}
                  placeholder={t('Optional — what was done')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={log.isPending} disabled={options === undefined}>
            {t('Log time')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
