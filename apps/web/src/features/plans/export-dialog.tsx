'use client';

import type { PlanDTO } from '@tmt/shared';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { ErrorAlert, QueryState } from '@/components/common/error-alert';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { translateNow, useT } from '@/lib/i18n';
import { downloadPlanExport, downloadTestPlan } from '@/services/plans';
import { useRuns } from '@/services/runs';
import { useTemplates } from '@/services/templates';
import { notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { BLUE, GRAY, TEAL } from '@/lib/status';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { planOutline } from './plan-outline';
import { preferredTemplate } from './plan-utils';

/** `plan`, `testplan`, `topic:<name>` or `run:<id>`. */
type Target = string;

interface TargetOption {
  value: Target;
  label: string;
  indent?: boolean;
}

interface Props {
  plan: PlanDTO;
  open: boolean;
  /** Changes on every open so the choice starts fresh. */
  formKey: number;
  onClose: () => void;
  /** What is chosen when the dialog opens (default: by the plan's report mode). */
  initialTarget?: Target;
}

/**
 * Choose what to export — the test report of the whole plan, of one topic / sub-topic (a sheet
 * per run), of one test run, or the test plan form — and the template, then download the file.
 */
export function ExportDialog({ plan, open, formKey, onClose, initialTarget }: Props) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>{t('Export')}</DialogTitle>
        </DialogHeader>
        <ExportBody key={formKey} plan={plan} onClose={onClose} initialTarget={initialTarget} />
      </DialogContent>
    </Dialog>
  );
}

function ExportBody({
  plan,
  onClose,
  initialTarget,
}: Pick<Props, 'plan' | 'onClose' | 'initialTarget'>) {
  const t = useT();
  const { projectId } = useProject();
  const legendId = useId();
  const templates = useTemplates(projectId);
  const runs = useRuns(projectId, plan.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(initialTarget ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const list = templates.data ?? [];
  const preferred = preferredTemplate(plan, list);
  const outline = planOutline(runs.data ?? []);
  const options: TargetOption[] = [
    { value: 'plan', label: 'Test report — whole plan (a sheet per test run)' },
    { value: 'testplan', label: 'Test plan form — topics, devices, results, report numbers' },
  ];
  const topicOptions: TargetOption[] = [];
  for (const value of outline) {
    if (value.topic !== null) {
      topicOptions.push({
        value: `topic:${value.topic}`,
        label: `${value.number}. ${value.topic}`,
      });
    }
    for (const sub of value.suites) {
      // A suite named like its topic is the same report as the topic.
      if (
        value.topic !== null &&
        sub.suite.name.trim().toLowerCase() === value.topic.trim().toLowerCase()
      )
        continue;
      topicOptions.push({
        value: `topic:${sub.suite.name}`,
        label: `${sub.number}${value.topic === null ? '.' : ''} ${sub.suite.name}`,
        indent: value.topic !== null,
      });
    }
  }
  const runOptions: TargetOption[] = (runs.data ?? []).map((r) => ({
    value: `run:${r.id}`,
    label: `${r.code}${r.scenario ? ` · ${r.scenario}` : ''}`,
  }));
  // Mode ก (per_run): one report per test run; mode ข (per_suite): one per sub-topic.
  const defaultTarget =
    plan.reportMode === 'per_suite'
      ? (topicOptions.find((o) => o.indent)?.value ?? topicOptions[0]?.value ?? 'plan')
      : (runOptions[0]?.value ?? 'plan');
  const what = target ?? defaultTarget;
  const isTestPlan = what === 'testplan';
  // The test plan form has its own built-in layout (id 0); a chosen template is used as is.
  const value = picked ?? (isTestPlan ? '0' : preferred ? String(preferred.id) : null);

  const download = async () => {
    if (value === null) return;
    setBusy(true);
    setError(null);
    try {
      // Explicit id (0 = built-in template) so the chosen form is used even if defaults change.
      if (isTestPlan) {
        await downloadTestPlan(projectId, plan, Number(value));
        notifySuccess('Test plan downloaded.');
      } else {
        const scope = what.startsWith('topic:')
          ? { topic: what.slice(6) }
          : what.startsWith('run:')
            ? { runId: Number(what.slice(4)) }
            : {};
        await downloadPlanExport(projectId, plan, Number(value), scope);
        notifySuccess(translateNow('Test report {docNo} downloaded.', { docNo: plan.docNo }));
      }
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t(
          'The file fills your controlled Excel form: the summary sheet, one sheet per run and the result tables. Formatting, merged cells, logos and print setup stay as in the template.',
        )}
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t('What to export')}</p>
        <Select
          value={what}
          onValueChange={(v) => {
            setTarget(v);
            setPicked(null);
          }}
        >
          <SelectTrigger aria-label={t('What to export')} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
            {topicOptions.length > 0 && (
              <SelectItem value="__topics" disabled className="text-xs font-semibold">
                {t('One topic or sub-topic (a sheet per test run)')}
              </SelectItem>
            )}
            {topicOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                <span className={cn(o.indent && 'pl-4')}>{o.label}</span>
              </SelectItem>
            ))}
            {runOptions.length > 0 && (
              <SelectItem value="__runs" disabled className="text-xs font-semibold">
                {t('One test run')}
              </SelectItem>
            )}
            {runOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isTestPlan && (
          <p className="text-xs text-muted-foreground">
            {t('Built-in = a ready test plan layout. Or pick your own test plan form that uses')}{' '}
            <code>{'${table:topics.*}'}</code>.
          </p>
        )}
      </div>
      <QueryState query={templates}>
        <div className="flex flex-col gap-2">
          <p id={legendId} className="text-sm font-medium">
            {t('Report template')}
          </p>
          <RadioGroup
            aria-labelledby={legendId}
            value={value ?? ''}
            onValueChange={setPicked}
            className="gap-2"
          >
            {list.map((item) => {
              const id = `${legendId}-${item.id}`;
              const checked = value === String(item.id);
              return (
                <label
                  key={item.id}
                  htmlFor={id}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/60',
                    checked && 'border-primary bg-accent/40',
                  )}
                >
                  <RadioGroupItem id={id} value={String(item.id)} className="mt-0.5" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold">{item.name}</span>
                      {item.builtIn && (
                        <StatusPill tone={GRAY}>
                          {isTestPlan ? 'Built-in test plan layout' : 'Built-in'}
                        </StatusPill>
                      )}
                      {item.isDefault && (
                        <StatusPill tone={BLUE}>{t('Project default')}</StatusPill>
                      )}
                      {!item.builtIn && item.id === plan.templateId && (
                        <StatusPill tone={TEAL}>{t("This plan's template")}</StatusPill>
                      )}
                    </span>
                    {item.description && (
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    )}
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {item.fileName}
                    </span>
                  </span>
                </label>
              );
            })}
          </RadioGroup>
        </div>
      </QueryState>
      {error !== null && <ErrorAlert error={error} title={t('The report could not be created')} />}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={routes.settingsTemplates(projectId)}
          className="text-sm text-primary hover:underline"
        >
          {t('Manage templates')}
        </Link>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            onClick={() => void download()}
            loading={busy}
            disabled={value === null}
          >
            {!busy && <Download />}
            {t('Download .xlsx')}
          </Button>
        </div>
      </div>
    </div>
  );
}
