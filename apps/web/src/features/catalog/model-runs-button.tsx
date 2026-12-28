'use client';

import type { CatalogModelDetailDTO } from '@tmt/shared';
import { Button } from '@/components/ui/button';
import { useDisclosure } from '@/hooks/use-disclosure';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ModelRunsSheet } from './model-runs-sheet';

/** "Used in 7 runs", which opens the list of them; nothing when there is none. */
export function ModelRunsButton({ model }: { model: CatalogModelDetailDTO }) {
  const t = useT();
  const count = model.runCount;
  const [opened, sheet] = useDisclosure();
  if (count === 0) return null;
  return (
    <>
      <Button variant="link" className="h-auto p-0 font-normal" onClick={sheet.open}>
        {count === 1 ? t('Used in 1 run') : t('Used in {n} runs', { n: formatNumber(count) })}
      </Button>
      {opened && <ModelRunsSheet model={model} onClose={sheet.close} />}
    </>
  );
}
