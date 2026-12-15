'use client';

import {
  MAX_RELEASE_GATE_COUNT,
  releaseGateSchema,
  type ProjectDTO,
  type ReleaseGate,
} from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useUpdateProject } from '@/services/projects';

const FIELDS: { key: keyof ReleaseGate; label: string; max: number }[] = [
  { key: 'maxOpenCritical', label: 'Most open Critical defects', max: MAX_RELEASE_GATE_COUNT },
  { key: 'maxOpenMajor', label: 'Most open Major defects', max: MAX_RELEASE_GATE_COUNT },
  { key: 'minExecutedPct', label: 'Least cases executed (%)', max: 100 },
  { key: 'minPassRatePct', label: 'Least pass rate (%)', max: 100 },
];

/** Criteria of the release quality gate (Reports › Release summary); leads edit them. */
export function ReleaseGateSettingsCard({
  project,
  readOnly,
}: {
  project: ProjectDTO;
  readOnly: boolean;
}) {
  const t = useT();
  const update = useUpdateProject(project.id);
  const [draft, setDraft] = useState<Record<keyof ReleaseGate, string>>(() =>
    toDraft(project.releaseGate),
  );
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const parsed = releaseGateSchema.safeParse(
      Object.fromEntries(
        Object.entries(draft).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)]),
      ),
    );
    if (!parsed.success) {
      setError(
        t('Use whole numbers: defects from 0 to {max}, percentages from 0 to 100.', {
          max: MAX_RELEASE_GATE_COUNT,
        }),
      );
      return;
    }
    setError(null);
    try {
      const saved = await update.mutateAsync({ releaseGate: parsed.data });
      setDraft(toDraft(saved.releaseGate));
      notifySuccess('Quality gate saved.');
    } catch (err) {
      notifyError(err, 'Could not save the quality gate');
    }
  };

  return (
    <Card
      id="release-gate"
      className="scroll-mt-20 gap-1 px-5"
      aria-labelledby="release-gate-title"
    >
      <h2 id="release-gate-title" className="font-semibold">
        {t('Release quality gate')}
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {t(
          'Reports › Release summary shows READY to release when the release meets all four criteria.',
        )}
      </p>
      <div className="grid max-w-[640px] gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className="grid gap-1.5">
            <Label htmlFor={`gate-${f.key}`}>{t(f.label)}</Label>
            <Input
              id={`gate-${f.key}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={f.max}
              value={draft[f.key]}
              disabled={readOnly}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => ({ ...d, [f.key]: value }));
              }}
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {!readOnly && (
        <div className="mt-3 flex justify-end">
          <Button loading={update.isPending} onClick={() => void save()}>
            {t('Save quality gate')}
          </Button>
        </div>
      )}
    </Card>
  );
}

function toDraft(gate: ReleaseGate): Record<keyof ReleaseGate, string> {
  return {
    maxOpenCritical: String(gate.maxOpenCritical),
    maxOpenMajor: String(gate.maxOpenMajor),
    minExecutedPct: String(gate.minExecutedPct),
    minPassRatePct: String(gate.minPassRatePct),
  };
}
