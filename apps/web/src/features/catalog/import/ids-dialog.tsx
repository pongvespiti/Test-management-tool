'use client';

import type { CatalogImportIdsDTO, CatalogImportPreviewDTO } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { AddValue, keepDialogOpenWhileAdding } from '../add-value';
import { IdsQuestion } from './ids-card';
import { EMPTY_IDS_ANSWER, type IdsAnswer } from './import-answers';
import { chooseClass, idsAnswerOf, idsDecision } from './import-questions';
import { idsEntry } from './ids-view';
import type { CatalogImportWork } from './use-catalog-import';
import type { ImportSizes } from './use-import-sizes';

/**
 * Another class or label for IDs that go to the reference class without a question ("Change class"
 * and "Change" in the list of changes). Saves nothing: the answer joins the other choices.
 */
export function IdsDialog({
  question: q,
  work,
  preview,
  sizes,
  onClose,
}: {
  question: CatalogImportIdsDTO;
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
  sizes: ImportSizes;
  onClose: () => void;
}) {
  const t = useT();
  const [answer, setAnswer] = useState<IdsAnswer>(
    () =>
      idsAnswerOf(work.answers, q) ??
      (q.referenceSize === null ? EMPTY_IDS_ANSWER : chooseClass(q, null, q.referenceSize, false)),
  );
  const complete = idsDecision(q, answer) !== null;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl" onEscapeKeyDown={keepDialogOpenWhileAdding}>
        <DialogHeader>
          <DialogTitle>{t('IDs of {code}', { code: q.code })}</DialogTitle>
          <DialogDescription>
            {t(
              'The class you choose becomes the reference class. Nothing is saved before you confirm the import.',
            )}
          </DialogDescription>
        </DialogHeader>
        <IdsQuestion
          question={q}
          answer={answer}
          preview={preview}
          sizes={sizes}
          onChange={setAnswer}
        />
        <div>
          <AddValue
            label="Class that is not in the list"
            fieldLabel="New class (size)"
            inputMode="numeric"
            hint="The import adds it to the list when you confirm."
            onAdd={sizes.add}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            disabled={!complete}
            onClick={() => {
              work.answer('ids', idsEntry(q, answer));
              onClose();
            }}
          >
            {t('Use this choice')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
