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
import { FunctionsListTab } from './functions-list-tab';
import { SizesTab } from './sizes-tab';

const TAB =
  'h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:shadow-none';

export type CatalogListTab = 'functions' | 'sizes';

/** The lists every model uses (pictures 14 and 14b): the unit functions and the class sizes. */
export function ManageListsDialog({
  tab = 'functions',
  onClose,
}: {
  /** The list to open with. */
  tab?: CatalogListTab;
  onClose: () => void;
}) {
  const t = useT();
  const functions = useCatalogFunctions().data?.filter((f) => !f.retiredAt).length;
  const sizes = useCatalogSizes().data?.filter((s) => !s.retiredAt).length;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[60rem]">
        <DialogHeader>
          <DialogTitle>{t('Manage lists')}</DialogTitle>
          <DialogDescription>
            {t(
              'All models in all projects use these lists. The order here is the order in every table.',
            )}
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={tab} className="min-w-0 gap-4">
          <TabsList className="h-auto w-full justify-start rounded-none border-b bg-transparent p-0">
            <TabsTrigger value="functions" className={TAB}>
              {t('Functions')} {functions}
            </TabsTrigger>
            <TabsTrigger value="sizes" className={TAB}>
              {t('Classes (sizes)')} {sizes}
            </TabsTrigger>
          </TabsList>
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
