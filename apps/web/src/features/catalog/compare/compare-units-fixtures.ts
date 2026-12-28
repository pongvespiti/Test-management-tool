/** Sample units for the tests of Compare SW/EEPROM (only `*.test.ts(x)` files import this module). */
import type {
  CatalogClassRefDTO,
  CatalogCompareDTO,
  CatalogCompareUnitDTO,
  CatalogFunctionMatrixDTO,
  CatalogIds,
  CatalogMatrixModelDTO,
  CatalogSpecValue,
} from '@tmt/shared';
import { makeFunction } from '../test-fixtures';

/** SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor. */
type Ids = [string, string, string, string];

const setOf = (id: number, [swIndoor, swOutdoor, eepromIndoor, eepromOutdoor]: Ids) => {
  const ids: CatalogIds = { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor };
  return { id, label: 'final' as const, ...ids };
};

function model(
  id: number,
  code: string,
  markets: string[],
  classes: Record<number, Ids | null>,
  specs: [functionId: number, value: CatalogSpecValue][],
): CatalogMatrixModelDTO {
  return {
    id,
    code,
    markets,
    marketStatus: 'current',
    classes: Object.entries(classes).map(([size, ids]): CatalogClassRefDTO => ({
      id: id * 100 + Number(size),
      sizeId: Number(size),
      size: Number(size),
      code: code.replace('**', size),
      marketStatus: null,
      retiredAt: null,
      isReference: false,
      currentSet: ids && setOf(id * 100 + Number(size), ids),
    })),
    specs: specs.flatMap(([functionId, value]) => [
      { functionId, controlPath: 'app' as const, value },
      { functionId, controlPath: 'remote' as const, value: 'read_write' as const },
    ]),
  };
}

/**
 * SW-4121: ACK35D (first, four IDs), ACK25D without an outdoor SW, ACU25X. SW-4200: ACU50X (first,
 * EEPROM outdoor missing) and ACU71X. SW-4300: ACU80X alone. ACU60X has no set, ACK60D no indoor SW.
 */
export const compareMatrix: CatalogFunctionMatrixDTO = {
  functions: [makeFunction(1, 'Eco'), makeFunction(2, 'Sleep'), makeFunction(3, 'Swing')],
  models: [
    model(
      8,
      'ACK**D',
      ['TH'],
      {
        25: ['SW-4121', '', 'EE-2210', 'EE-3310'],
        35: ['SW-4121', 'SW-5120', 'EE-2210', 'EE-3310'],
        60: ['', 'SW-5999', '', ''],
      },
      [
        [1, 'read_write'],
        [2, 'read_only'],
        [3, 'read_write'],
      ],
    ),
    model(
      7,
      'ACU**X',
      ['TH', 'TW'],
      {
        25: ['SW-4121', 'SW-5120', 'EE-2261', 'EE-3310'],
        50: ['SW-4200', 'SW-5124', 'EE-2261', ''],
        60: null,
        71: ['SW-4200', '', 'EE-2262', 'EE-3312'],
        80: ['SW-4300', 'SW-5130', 'EE-2280', 'EE-3380'],
      },
      [
        [1, 'read_write'],
        [2, 'read_write'],
      ],
    ),
  ],
};

/** What is known of the tests of `matrix`: nothing was tested and nothing waits, but for `units`. */
export const compareAnswer = (
  units: Record<string, Partial<CatalogCompareUnitDTO>> = {},
  { models }: CatalogFunctionMatrixDTO = compareMatrix,
): CatalogCompareDTO => ({
  units: models
    .flatMap((m) => m.classes)
    .map(({ id, code, currentSet }) => ({
      classId: id,
      setId: currentSet?.id ?? null,
      tests: [],
      previous: null,
      waiting: [],
      ...units[code],
    })),
});
