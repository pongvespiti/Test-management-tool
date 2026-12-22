'use client';

import { Fragment, type ReactNode } from 'react';
import { useT } from '@/lib/i18n';

/** A translated sentence whose `{name}` marks are elements, for example an ID in its own font. */
export function RichText({
  text,
  values,
}: {
  /** English text. */
  text: string;
  values: Readonly<Record<string, ReactNode>>;
}) {
  const t = useT();
  return t(text)
    .split(/\{(\w+)\}/)
    .map((part, i) => <Fragment key={i}>{i % 2 === 1 ? values[part] : part}</Fragment>);
}
