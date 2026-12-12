'use client';

import type { PlanDTO, RunDTO } from '@tmt/shared';
import { useMemo, useState } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { Spinner } from '@/components/common/error-alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { NewRunForm } from '@/features/plans/new-run-form';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { usePlans } from '@/services/plans';
import { useRuns } from '@/services/runs';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The run that was created (the page opens it). */
  onCreated: (run: RunDTO) => void;
}

/**
 * New run from the run list. A run always belongs to a plan, so the plan is chosen first (plans
 * that are not completed), then the same form as on the plan page.
 */
export function NewRunDialog({ open, onClose, onCreated }: Props) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="sm:max-w-[780px]"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t('New test run')}</DialogTitle>
        </DialogHeader>
        {open && <PlanThenForm onClose={onClose} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

function PlanThenForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (run: RunDTO) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const plans = usePlans(projectId);
  const [planId, setPlanId] = useState<number | null>(null);

  const open = useMemo(
    () => (plans.data ?? []).filter((p) => p.status !== 'completed'),
    [plans.data],
  );
  const options = useMemo(
    () => open.map((p) => ({ value: String(p.id), label: `${p.docNo} · ${p.title}` })),
    [open],
  );
  const plan = open.find((p) => p.id === planId) ?? null;

  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="new-run-plan">{t('Test plan')}</Label>
        {plans.isPending ? (
          <Spinner />
        ) : options.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('No plan can take a new run: create a plan first, or reopen a completed one.')}
          </p>
        ) : (
          <ComboboxSelect
            id="new-run-plan"
            aria-label={t('Test plan')}
            placeholder={t('Choose the plan this run belongs to')}
            options={options}
            value={planId === null ? null : String(planId)}
            onChange={(v) => setPlanId(v ? Number(v) : null)}
          />
        )}
      </div>
      {plan && <FormForPlan key={plan.id} plan={plan} onClose={onClose} onCreated={onCreated} />}
    </div>
  );
}

function FormForPlan({
  plan,
  onClose,
  onCreated,
}: {
  plan: PlanDTO;
  onClose: () => void;
  onCreated: (run: RunDTO) => void;
}) {
  const { projectId } = useProject();
  const runs = useRuns(projectId, plan.id);
  if (runs.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  }
  return (
    <NewRunForm
      projectId={projectId}
      planId={plan.id}
      releaseId={plan.release?.id ?? null}
      existingRuns={runs.data ?? []}
      onDone={(run) => {
        onClose();
        if (run) onCreated(run);
      }}
    />
  );
}
