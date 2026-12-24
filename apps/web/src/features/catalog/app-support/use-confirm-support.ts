import type { CatalogModelDTO } from '@tmt/shared';
import { confirmAction } from '@/components/common/confirm-host';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useSetAppSupport } from '@/services/catalog';
import { changedDetails } from '../catalog-errors';
import { appSupportRefusalText } from './app-support-texts';

/**
 * "Support confirmed" for a model whose planned version is out. The question names the model and
 * sends what the person saw, so a change made meanwhile is refused, never overwritten.
 */
export function useConfirmSupport() {
  const t = useT();
  const save = useSetAppSupport();
  return ({ id, code, appSupport }: Pick<CatalogModelDTO, 'id' | 'code' | 'appSupport'>) => {
    const version = appSupport?.version;
    if (!appSupport || !version) return;
    confirmAction({
      title: t('Confirm support for {code}?', { code }),
      message: t('The app supports {code} since {version}.', { code, version: version.name }),
      confirmLabel: t('Confirm support'),
      onConfirm: async () => {
        try {
          await save.mutateAsync({
            models: [{ modelId: id, updatedAt: appSupport.updatedAt }],
            status: 'supported',
            versionId: version.id,
          });
          notifySuccess(t('{code} saved.', { code }));
        } catch (error) {
          const changed = changedDetails(error);
          const why = changed
            ? t('{name} changed this model on {date}.', {
                name: changed.changedBy?.displayName ?? t('Unknown'),
                date: formatDateTime(changed.changedAt),
              })
            : appSupportRefusalText(error, t);
          notifyError(why ? new Error(why) : error, 'Nothing was saved|yet');
        }
      },
    });
  };
}
