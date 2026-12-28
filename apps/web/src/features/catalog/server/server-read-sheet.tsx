'use client';

import {
  serverClasses,
  serverClassLines,
  serverContext,
  serverSummary,
  type AppVersionDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerValueDTO,
} from '@tmt/shared';
import type { ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useT } from '@/lib/i18n';
import { FunctionName } from '../function-name';
import { ClassValueLines } from './class-value-lines';
import { ServerSummaryPill } from './server-pill';
import { serverRestTexts } from './server-texts';
import type { ServerEditModel } from './use-server-edit';

/** The values of one feature of one model, all classes and markets, for people who only read. */
export function ServerReadSheet({
  model,
  feature,
  values,
  versions,
  pageLink,
  onClose,
}: {
  model: ServerEditModel;
  feature: CatalogServerFeatureRefDTO;
  /** Of this model. */
  values: readonly CatalogServerValueDTO[];
  versions: readonly AppVersionDTO[];
  pageLink: ReactNode;
  onClose: () => void;
}) {
  const t = useT();
  const context = serverContext(versions);
  const summary = serverSummary(model, feature.id, values, context);
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[32rem]">
        <div className="px-6 pt-5 pr-12">
          <SheetTitle className="text-lg">
            <FunctionName fn={feature} />, <span className="font-mono">{model.code}</span>
          </SheetTitle>
          <SheetDescription>
            {t(
              'Off means somebody switched it off. Not recorded means nobody has entered a value.',
            )}
          </SheetDescription>
          <div className="pt-1">{pageLink}</div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4 text-sm">
          {serverClasses(model).length === 0 ? (
            <p>{t('No classes yet')}</p>
          ) : (
            <>
              <section className="flex flex-col items-start gap-2">
                <h3 className="font-semibold">{t('Whole model')}</h3>
                <ServerSummaryPill summary={summary} />
                {serverRestTexts(summary, t).map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </section>
              <section className="flex flex-col gap-2">
                <h3 className="font-semibold">{t('Value of each class')}</h3>
                <ClassValueLines
                  lines={serverClassLines(model, feature.id, values, context)}
                  context={context}
                />
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
