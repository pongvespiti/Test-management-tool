import { describe, expect, it } from '@jest/globals';
import {
  catalogMarketCodeSchema,
  createCatalogClassSchema,
  createCatalogModelSchema,
  createCatalogSizeSchema,
} from '@tmt/shared';
import { schemaErrors } from '@/lib/form-errors';
import { formMessageText } from '@/lib/forms';
import { translate } from '@/lib/i18n';
import { ACTION_TEXTS } from './use-catalog-actions';

const THAI = /[ก-๙]/;
const th = (text: string, values?: Parameters<typeof translate>[2]) =>
  translate('th', text, values);

/** Texts that reach `t()` through a variable, which the scan of `th-coverage.test.ts` misses. */
describe('Thai of the catalog messages', () => {
  it('has Thai for how an action went', () => {
    for (const text of ACTION_TEXTS)
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for every message of the forms', () => {
    const messages = [
      ...Object.values(schemaErrors(createCatalogModelSchema, {})),
      ...Object.values(
        schemaErrors(createCatalogModelSchema, {
          code: 'ACU25X',
          markets: ['TH', 'TH'],
          marketStatus: 'new',
          gen: 'g'.repeat(500),
          remark: 'r'.repeat(5000),
          sizeIds: [1, 1],
        }),
      ),
      ...Object.values(
        schemaErrors(createCatalogModelSchema, {
          code: 'ACU**X',
          markets: [],
          marketStatus: 'new',
          gen: ' ',
        }),
      ),
      ...Object.values(schemaErrors(catalogMarketCodeSchema, '!')),
      ...[undefined, Number('abc'), 0, 1.5, 1e6].flatMap((size) =>
        Object.values(schemaErrors(createCatalogSizeSchema, { size })),
      ),
      ...Object.values(schemaErrors(createCatalogClassSchema, {})),
    ];
    expect(messages.length).toBeGreaterThan(10);
    const english = messages.filter((m) => !THAI.test(formMessageText(m, th)));
    expect(english).toEqual([]);
  });
});
