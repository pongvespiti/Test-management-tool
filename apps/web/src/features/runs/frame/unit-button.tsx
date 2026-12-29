'use client';

import type { RunDTO } from '@tmt/shared';
import { MonitorSmartphone, TriangleAlert } from 'lucide-react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useRunUnit } from '@/services/run-unit';
import { UnitLabelPill } from '../unit/unit-box';
import { UnitPill } from '../unit/unit-pill';
import type { SideTab } from './side-panel';

/** The unit of the run and its state; opens (or closes) the Unit tab. */
export function UnitButton({
  run,
  tab,
  onTab,
}: {
  run: RunDTO;
  tab: SideTab;
  onTab: (tab: SideTab) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const unit = useRunUnit(projectId, run.id).data;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-pressed={tab === 'unit'}
      className="h-auto min-h-8 max-w-full flex-wrap py-1 aria-pressed:bg-accent"
      onClick={() => onTab(tab === 'unit' ? 'cases' : 'unit')}
    >
      <MonitorSmartphone />
      {t('Unit|run')}
      {unit?.class && (
        <>
          <MonoId className="text-sm">{unit.reading?.classCode ?? unit.class.code}</MonoId>
          <UnitLabelPill unit={unit} />
          {unit.differences.length > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-warning">
              <TriangleAlert aria-hidden />
              {t('{count} differences', { count: unit.differences.length })}
            </span>
          )}
          <UnitPill state={unit.state} />
        </>
      )}
    </Button>
  );
}
