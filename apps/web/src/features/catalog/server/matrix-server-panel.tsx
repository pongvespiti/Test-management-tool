'use client';

import {
  serverClasses,
  type AppVersionDTO,
  type CatalogMatrixModelDTO,
  type CatalogServerSupportDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { routes } from '@/lib/routes';
import type { OpenedServerCell } from '../function-matrix';
import { OpenModelLink } from '../open-model-link';
import { useCanEditServerFeatures } from '../use-catalog-rights';
import { ServerEditSheet } from './server-edit-sheet';
import { ServerReadSheet } from './server-read-sheet';

/** The panel of a server value in Function support. Mounted only while it is open. */
export function MatrixServerPanel({
  cell,
  models,
  support,
  versions,
  onClose,
}: {
  cell: OpenedServerCell;
  /** In use. */
  models: readonly CatalogMatrixModelDTO[];
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  onClose: () => void;
}) {
  const canEdit = useCanEditServerFeatures();
  const now = models.find((m) => m.id === cell.modelId);
  // Both stay when somebody else retires them meanwhile: the panel says so and keeps the draft.
  const [seen, setSeen] = useState(now);
  if (now && now !== seen) setSeen(now);
  const [feature] = useState(() => support.features.find((f) => f.id === cell.featureId));
  // Values are entered for each class: without one there is nothing to edit.
  const [editable] = useState(() => canEdit && now !== undefined && serverClasses(now).length > 0);
  if (!seen || !feature) return null;
  const props = {
    model: seen,
    feature,
    versions,
    pageLink: (
      <OpenModelLink
        href={routes.catalogModel(seen.id, 'server')}
        code={seen.code}
        onLeave={cell.leave}
      />
    ),
    onClose,
  };
  return editable ? (
    <ServerEditSheet {...props} retired={now === undefined} support={support} />
  ) : (
    <ServerReadSheet
      {...props}
      values={support.models.find((m) => m.modelId === seen.id)?.values ?? []}
    />
  );
}
