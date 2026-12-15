'use client';

import type { CaseTemplate } from '@tmt/shared';
import { useId } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Badge } from '@/components/ui/badge';
import { FormControl, FormDescription, FormItem, FormLabel } from '@/components/ui/form';
import { useT } from '@/lib/i18n';
import { CASE_TEMPLATE_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';

/**
 * "Default case template" of a suite (Text | Steps): new cases of the suite start with it. Use
 * inside a `FormField` render. The choices come from GET /options; disabled until they arrive.
 */
export function DefaultTemplateField({
  value,
  onChange,
  readOnly = false,
}: {
  value: CaseTemplate;
  onChange: (template: CaseTemplate) => void;
  readOnly?: boolean;
}) {
  const t = useT();
  const labelId = useId();
  const templates = useOptions().data?.caseTemplates;
  const options = (templates ?? [value]).map((template) => ({
    value: template,
    label: CASE_TEMPLATE_LABELS[template],
  }));
  return (
    <FormItem>
      <div className="flex items-center gap-1.5">
        <FormLabel id={labelId}>{t('Default case template')}</FormLabel>
        <Badge className="rounded-full border-transparent bg-accent px-1.5 text-accent-foreground">
          {t('new|badge')}
        </Badge>
      </div>
      <FormControl>
        <SegmentedControl
          aria-labelledby={labelId}
          size="default"
          className="w-fit"
          options={options}
          value={value}
          onChange={onChange}
          disabled={readOnly || !templates}
        />
      </FormControl>
      <FormDescription>
        {t('New cases in this suite start with this template. Each case can still change it.')}
      </FormDescription>
    </FormItem>
  );
}
