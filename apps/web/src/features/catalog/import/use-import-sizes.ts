'use client';

import { createCatalogSizeSchema } from '@tmt/shared';
import { useState } from 'react';
import { schemaErrors } from '@/lib/form-errors';
import { translateNow } from '@/lib/i18n';
import { useCatalogSizes } from '@/services/catalog';
import { sizeBody } from '../use-add-size';
import type { ImportAnswers } from './import-answers';

export interface SizeOption {
  size: number;
  /** Not in the list yet; the import adds it. */
  isNew: boolean;
}

/**
 * The sizes a class can have: those of the list, and the ones typed here. A typed size is only
 * added to the list when the import is confirmed.
 */
export function useImportSizes(answers: ImportAnswers) {
  const listed = useCatalogSizes().data ?? [];
  const [typed, setTyped] = useState<number[]>([]);
  const known = new Set(listed.map((s) => s.size));
  const answered = Object.values(answers.ids).flatMap(({ value: a }) =>
    a.size === null ? [] : [a.size],
  );
  const added = [...new Set([...typed, ...answered])].filter((size) => !known.has(size));
  const options: SizeOption[] = [
    ...listed.filter((s) => s.retiredAt === null).map((s) => ({ size: s.size, isNew: false })),
    ...added.map((size) => ({ size, isNew: true })),
  ].sort((a, b) => a.size - b.size);

  /** Gives null, or what is wrong with the text. */
  const add = (text: string): string | null => {
    const body = sizeBody(text);
    if (Number.isNaN(body.size)) return translateNow('Enter a whole number, for example 25.');
    const invalid = schemaErrors(createCatalogSizeSchema, body).size;
    if (invalid) return invalid;
    const size = body.size!;
    const there = listed.find((s) => s.size === size);
    if (there?.retiredAt)
      return translateNow('Class {size} is in the list but retired. Restore it in Manage lists.', {
        size,
      });
    if (there || added.includes(size))
      return translateNow('Class {size} is already in the list', { size });
    setTyped((before) => [...before, size]);
    return null;
  };
  return { options, add, isNew: (size: number) => added.includes(size) };
}

export type ImportSizes = ReturnType<typeof useImportSizes>;
