'use client';

import { useAuth } from '@/providers/auth-provider';

/** True when the signed-in person may change the catalog; decided by the server (`MeDTO.catalog`). */
export const useCanEditCatalog = (): boolean => useAuth().me?.catalog.edit ?? false;

/** The same for the server features and their values: the server team may change only these. */
export const useCanEditServerFeatures = (): boolean =>
  useAuth().me?.catalog.editServerFeatures ?? false;

/**
 * True for a person who sends requests to change SW/EEPROM IDs. Somebody who may also edit (see
 * `useCanEditCatalog`) changes the record directly and decides on the requests of others.
 */
export const useCanProposeCatalog = (): boolean => useAuth().me?.catalog.propose ?? false;
