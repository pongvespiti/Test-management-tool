'use client';

import { useAuth } from '@/providers/auth-provider';

/** True when the signed-in person may change the catalog; decided by the server (`MeDTO.catalog`). */
export const useCanEditCatalog = (): boolean => useAuth().me?.catalog.edit ?? false;
