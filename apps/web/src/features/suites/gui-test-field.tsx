'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { FormControl, FormDescription, FormItem, FormLabel } from '@/components/ui/form';
import { useT } from '@/lib/i18n';

/**
 * "GUI test" switch of a suite: a GUI-test suite keeps the older case panel on the Test run page,
 * every other suite gets the normal view. Use inside a `FormField` render.
 */
export function GuiTestField({
  value,
  onChange,
  readOnly = false,
}: {
  value: boolean;
  onChange: (isGuiTest: boolean) => void;
  readOnly?: boolean;
}) {
  const t = useT();
  return (
    <FormItem>
      <div className="flex items-center gap-2">
        <FormControl>
          <Checkbox
            checked={value}
            onCheckedChange={(v) => onChange(v === true)}
            disabled={readOnly}
          />
        </FormControl>
        <FormLabel className="font-normal">{t('GUI test suite')}</FormLabel>
      </div>
      <FormDescription>
        {t('The Test run page keeps the older case panel for a GUI test suite.')}
      </FormDescription>
    </FormItem>
  );
}
