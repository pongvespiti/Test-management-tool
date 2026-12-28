'use client';

import type { CatalogModelDetailDTO } from '@tmt/shared';
import { RichText } from '@/components/common/rich-text';
import { Button } from '@/components/ui/button';
import { useDisclosure } from '@/hooks/use-disclosure';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ModelRunsSheet } from './model-runs-sheet';

/** "Used in 7 runs", which opens the list of them; nothing when there is none. */
export function ModelRunsButton({ model }: { model: CatalogModelDetailDTO }) {
  const t = useT();
  const count = model.runCount;
  const [opened, sheet] = useDisclosure();
  if (count === 0) return null;
  const counted = pluralize(count, 'run');
  const runs = (
    <Button
      variant="link"
      className="h-auto p-0 align-baseline font-normal"
      // Alone, "7 runs" does not say what the button is about.
      aria-label={t('Used in {runs}|model', { runs: counted })}
      onClick={sheet.open}
    >
      {counted}
    </Button>
  );
  return (
    <>
      <span>
        <RichText text="Used in {runs}|model" values={{ runs }} />
      </span>
      {opened && <ModelRunsSheet model={model} onClose={sheet.close} />}
    </>
  );
}
