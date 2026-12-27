'use client';

import type { CatalogModelDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT, type TFunction } from '@/lib/i18n';
import { CATALOG_FITMENT_LABELS, CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { keepDialogOpenWhileAdding } from './add-value';
import { ChangedNotice } from './changed-notice';
import { ClassSizesField } from './class-sizes-field';
import { FieldLabel } from '@/components/common/field-label';
import { GenField } from './gen-field';
import { MarketField } from './market-field';
import { ModelExtraFields } from './model-extra-fields';
import { fieldsChangedByOthers, type ModelField } from './model-form-model';
import { useModelForm } from './use-model-form';

/** Name and value of a field, for "Show the new value". */
function newValueOf(field: ModelField, model: CatalogModelDTO, t: TFunction) {
  switch (field) {
    case 'code':
      return { label: t('Model code'), value: model.code };
    case 'gen':
      return { label: t('Gen'), value: model.gen };
    case 'markets':
      return { label: t('Markets'), value: model.markets.join(', ') };
    case 'marketStatus':
      return {
        label: t('Market status'),
        value: CATALOG_MARKET_STATUS_LABELS[model.marketStatus],
      };
    case 'fitment':
      return { label: t('Built in or option'), value: CATALOG_FITMENT_LABELS[model.fitment] };
    case 'remoteCode':
      return { label: t('Remote control code'), value: model.remoteCode ?? '—' };
    case 'manualUrl':
      return { label: t('Manual link'), value: model.manualUrl ?? '—' };
    case 'remark':
      return { label: t('Note'), value: model.remark ?? '—' };
  }
}

/**
 * Adds a model with its first classes, or edits one (picture 1b). `model` is the record as it was
 * when the dialog opened; mount the dialog anew for each opening.
 */
export function ModelFormDialog({
  model,
  onClose,
}: {
  model: CatalogModelDTO | null;
  onClose: () => void;
}) {
  const t = useT();
  const options = useOptions().data;
  const { form, base, conflict, fresh, failure, busy, save, saveMineAgain } = useModelForm(
    model,
    onClose,
  );
  const statuses = options?.values.catalogMarketStatuses ?? [];
  const limits = options?.limits.catalog;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-2xl" onEscapeKeyDown={keepDialogOpenWhileAdding}>
        <DialogHeader>
          <DialogTitle>
            {model ? t('Edit {code}', { code: model.code }) : t('Add model')}
          </DialogTitle>
          <DialogDescription>
            {model
              ? t('All projects see the change.')
              : t('The reference number is given when you save.')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              // While somebody else's change waits for an answer, Enter must not send the old one.
              if (!conflict) void save();
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem className="content-start">
                    <FieldLabel label="Model code" required />
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="off"
                        className="font-mono"
                        maxLength={limits?.maxModelCode}
                      />
                    </FormControl>
                    <FormDescription>
                      {model
                        ? t(
                            '** stands for the size. A new code also changes the codes of the classes.',
                          )
                        : t('** stands for the size.')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <GenField />
              <MarketField />
              <FormField
                control={form.control}
                name="marketStatus"
                render={({ field }) => (
                  <FormItem className="content-start">
                    <FieldLabel label="Market status" required />
                    <FormControl>
                      <SegmentedControl
                        aria-label={t('Market status')}
                        size="default"
                        className="w-fit"
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!options}
                        options={statuses.map((s) => ({
                          value: s,
                          label: CATALOG_MARKET_STATUS_LABELS[s],
                        }))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {!model && <ClassSizesField />}
            <ModelExtraFields />
            <FormField
              control={form.control}
              name="remark"
              render={({ field }) => (
                <FormItem>
                  <FieldLabel label="Note" optional />
                  <FormControl>
                    <Input {...field} maxLength={limits?.maxRemark} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {conflict && base && (
              <ChangedNotice
                details={conflict}
                newValues={
                  fresh && fieldsChangedByOthers(base, fresh).map((f) => newValueOf(f, fresh, t))
                }
                busy={busy}
                onApply={() => void saveMineAgain()}
              />
            )}
            <ErrorAlert title="Could not save the model" error={failure} />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                {t('Cancel')}
              </Button>
              <Button type="submit" loading={busy && !conflict} disabled={conflict !== null}>
                {model ? t('Save') : t('Add model')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
