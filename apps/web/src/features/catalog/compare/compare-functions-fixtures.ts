import type { CatalogControlPath, CatalogMatrixModelDTO, CatalogSpecValue } from '@tmt/shared';
import { makeClass } from '../test-fixtures';

/** Test helper: a model with classes by size and their indoor SW number, and its spec by function id. */
export function compareModel(
  id: number,
  code: string,
  {
    sw = {},
    app = {},
    remote = {},
  }: { sw?: Record<number, string> } & Partial<
    Record<CatalogControlPath, Record<number, CatalogSpecValue>>
  >,
): CatalogMatrixModelDTO {
  const cells = (controlPath: CatalogControlPath, values: Record<number, CatalogSpecValue>) =>
    Object.entries(values).map(([functionId, value]) => ({
      functionId: Number(functionId),
      controlPath,
      value,
    }));
  return {
    id,
    code,
    markets: ['TH'],
    marketStatus: 'current',
    classes: Object.entries(sw).map(([size, swIndoor]) => ({
      ...makeClass({ size: Number(size) }),
      id: id * 1000 + Number(size),
      code: code.replace('**', size),
      currentSet: {
        id: id * 1000 + Number(size),
        swIndoor,
        swOutdoor: '',
        eepromIndoor: 'EE-1',
        eepromOutdoor: 'EE-2',
        label: 'final',
      },
    })),
    specs: [...cells('app', app), ...cells('remote', remote)],
  } as CatalogMatrixModelDTO;
}
