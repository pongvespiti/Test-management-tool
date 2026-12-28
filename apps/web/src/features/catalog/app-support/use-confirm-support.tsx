import type { CatalogModelDTO, CatalogStaleAppSupportDTO } from '@tmt/shared';
import { useCallback, useEffect, useRef } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { formatDateTime, pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useLoadCatalogModels, useSetAppSupport } from '@/services/catalog';
import { changedDetails } from '../catalog-errors';
import { appSupportRefusalText, isModelGone, staleSupportText } from './app-support-texts';

type ConfirmModel = Pick<CatalogModelDTO, 'id' | 'code' | 'appSupport'>;

/**
 * "Support confirmed" for one model or several whose planned version is out; they all have the same
 * one. The question names the models and sends exactly those with what the person saw, so a change
 * made meanwhile is refused and listed, never overwritten.
 */
export function useConfirmSupport() {
  const t = useT();
  const { mutateAsync: save } = useSetAppSupport();
  const loadModels = useLoadCatalogModels();
  // Back can take the page away under the question; it must not confirm anything from the next one.
  const takeAway = useRef<(() => void) | null>(null);
  useEffect(() => () => takeAway.current?.(), []);
  return useCallback(
    (models: readonly ConfirmModel[]) => {
      const [first] = models;
      const version = first?.appSupport?.version;
      if (!first || !version) return;
      const one = models.length === 1;
      const { code } = first;
      const what = one ? code : pluralize(models.length, 'model');
      takeAway.current = confirmAction({
        title: t('Confirm support for {code}?', { code: what }),
        message: one ? (
          t('The app supports {code} since {version}.', { code, version: version.name })
        ) : (
          <>
            <p>{t('The app supports these models since {version}:', { version: version.name })}</p>
            <ul className="mt-2 flex max-h-60 flex-wrap gap-x-4 gap-y-1 overflow-y-auto font-mono text-foreground">
              {models.map((m) => (
                <li key={m.id}>{m.code}</li>
              ))}
            </ul>
          </>
        ),
        confirmLabel: t('Confirm support'),
        onConfirm: async () => {
          try {
            await save({
              models: models.map((m) => ({
                modelId: m.id,
                updatedAt: m.appSupport?.updatedAt ?? null,
              })),
              status: 'supported',
              versionId: version.id,
            });
            notifySuccess(
              one
                ? t('{code} saved.', { code })
                : t('Support of {models} confirmed.', { models: what }),
            );
          } catch (error) {
            const changed = changedDetails(error);
            if (changed?.appSupports?.length)
              return tellChanged(changed.appSupports, await loadModels().catch(() => null), t);
            const why = changed
              ? t('{name} changed this model on {date}.', {
                  name: changed.changedBy?.displayName ?? t('Unknown'),
                  date: formatDateTime(changed.changedAt),
                })
              : !one && isModelGone(error)
                ? t('One of these models was retired or deleted meanwhile.')
                : appSupportRefusalText(error, t);
            notifyError(why ? new Error(why) : error, 'Nothing was saved|yet');
          }
        },
      });
    },
    [t, save, loadModels],
  );
}

/** Takes the place of the question after a 409: which models changed, what they are now, by whom. */
function tellChanged(
  stale: readonly CatalogStaleAppSupportDTO[],
  models: readonly CatalogModelDTO[] | null,
  t: TFunction,
): void {
  const now = models && new Map(models.map((m) => [m.id, m.appSupport]));
  confirmAction({
    title: t('Nothing was saved|yet'),
    notice: true,
    message: (
      <>
        <p>{t('Somebody changed this meanwhile. Look at it, then confirm again.')}</p>
        <dl className="mt-2 grid max-h-60 grid-cols-[auto_1fr] gap-x-4 gap-y-1 overflow-y-auto">
          {stale.map((change) => (
            <div key={change.modelId} className="contents">
              <dt className="font-mono text-foreground">{change.code}</dt>
              <dd className="break-words">
                {now
                  ? staleSupportText(change, now.get(change.modelId) ?? null, t)
                  : t('{name}, {date}', {
                      name: change.changedBy?.displayName ?? t('Unknown'),
                      date: formatDateTime(change.changedAt),
                    })}
              </dd>
            </div>
          ))}
        </dl>
      </>
    ),
  });
}
