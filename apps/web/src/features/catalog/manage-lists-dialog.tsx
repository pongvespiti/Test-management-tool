'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useT } from '@/lib/i18n';
import { useCatalogSizes } from '@/services/catalog';
import { useCatalogFunctions } from '@/services/catalog-functions';
import { useServerFeatures } from '@/services/catalog-server';
import { FunctionsListTab } from './functions-list-tab';
import { ServerFeaturesTab } from './server/server-features-tab';
import { SizesTab } from './sizes-tab';
import { useCanEditCatalog } from './use-catalog-rights';

const TAB =
  'h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:shadow-none';

export type CatalogListTab = 'server' | 'functions' | 'sizes';

/**
 * The lists every model uses (pictures 14 and 14b): the server features, the unit functions and the
 * class sizes. The server team may edit only the first, so it sees only that one.
 */
export function ManageListsDialog({
  tab = 'server',
  onClose,
}: {
  /** The list to open with. */
  tab?: CatalogListTab;
  onClose: () => void;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const server = useServerFeatures().data?.filter((f) => !f.retiredAt).length;
  const functions = useCatalogFunctions().data?.filter((f) => !f.retiredAt).length;
  const sizes = useCatalogSizes().data?.filter((s) => !s.retiredAt).length;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-card sm:max-w-[60rem]">
        <DialogHeader>
          <DialogTitle>{t('Manage lists')}</DialogTitle>
          <DialogDescription>
            {t(
              'All models in all projects use these lists. The order here is the order in every table.',
            )}
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={canEdit ? tab : 'server'} className="min-w-0 gap-4">
          <TabsList className="h-auto w-full justify-start rounded-none border-b bg-transparent p-0">
            <TabsTrigger value="server" className={TAB}>
              {t('Server features')} {server}
            </TabsTrigger>
            {canEdit && (
              <>
                <TabsTrigger value="functions" className={TAB}>
                  {t('Functions')} {functions}
                </TabsTrigger>
                <TabsTrigger value="sizes" className={TAB}>
                  {t('Classes (sizes)')} {sizes}
                </TabsTrigger>
              </>
            )}
          </TabsList>
          <TabsContent value="server">
            <ServerFeaturesTab />
          </TabsContent>
          <TabsContent value="functions">
            <FunctionsListTab />
          </TabsContent>
          <TabsContent value="sizes">
            <SizesTab />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
