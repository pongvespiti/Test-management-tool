import type { CatalogImportWarningDTO } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { PLACE_NAMES } from '../set-text';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from '../spec-texts';
import { FIELD_TEXTS, fieldValueText } from './field-texts';

/** The model a warning names. */
export const codeOf = (w: CatalogImportWarningDTO): string | null => ('code' in w ? w.code : null);

/** A warning in words; the code of its model stands before it. */
export function warningText(w: CatalogImportWarningDTO, t: TFunction): string {
  switch (w.kind) {
    case 'cell_blank': {
      const values = {
        cell: t(CONTROL_PATH_TEXTS[w.controlPath].cell, { name: w.functionName }),
        value: t(SPEC_VALUE_TEXTS[w.value].label),
      };
      return w.cleared
        ? t('{cell}: blank in the file. You chose to set it to not known.', values)
        : t('{cell}: blank in the file. {value} is kept.', values);
    }
    case 'id_blank':
      return t('{place}: no ID in the file. {value} of {class} is kept.', {
        place: t(PLACE_NAMES[w.place]),
        value: w.value,
        class: w.classCode,
      });
    case 'field_blank':
      return t('{field}: blank in the file. {value} is kept.', {
        field: t(FIELD_TEXTS[w.field]),
        value: fieldValueText(w.field, w.value, t),
      });
    case 'field_kept': {
      const values = {
        field: t(FIELD_TEXTS[w.field]),
        value: fieldValueText(w.field, w.value, t),
        file: fieldValueText(w.field, w.fileValue, t),
      };
      return w.taken
        ? t('{field}: {value} was typed in TMT. You chose {file} of the file.', values)
        : t('{field}: the file has {file}. {value} was typed in TMT and is kept.', values);
    }
    case 'discontinued_kept':
      return t('Market status: the file has {file}. Discontinued is kept.', {
        file: CATALOG_MARKET_STATUS_LABELS[w.fileValue],
      });
    case 'field_missing':
      return w.field === 'marketStatus'
        ? t('Market status is not in the file. The model is added as Current.')
        : t('{field}: not in the file. The model is added without it.', {
            field: t(FIELD_TEXTS[w.field]),
          });
    case 'size_unknown':
      return w.adding
        ? t(
            'class {size} is not in the class list. You chose to add class {size} when you confirm.',
            {
              size: w.size,
            },
          )
        : t(
            'class {size} is not in the class list. The IDs are left out and the next file asks again.',
            { size: w.size },
          );
    case 'reference_retired':
      return t('the reference class {class} is retired. The IDs of the file are skipped.', {
        class: w.classCode,
      });
    case 'model_retired':
      return t('this model is retired. Nothing of it is imported until it is restored.');
    case 'function_retired':
      return t('Column “{name}” ({group}): the function is retired, so the column is not read.', {
        name: w.name,
        group: w.groupName,
      });
    case 'function_twice':
      return t('Column “{name}” ({group}) is not read: “{other}” is the same function.', {
        name: w.name,
        group: w.groupName,
        other: w.readName,
      });
    case 'model_missing':
      return w.since
        ? t('still not in the file. It stays in the list with a flag.')
        : t('not in this file. It stays in the list with a flag.');
    case 'mark_unreadable':
      return t('row {row}, {cell}: “{text}” is not a mark. The cell is not read.', {
        row: w.row,
        cell: t(CONTROL_PATH_TEXTS[w.controlPath].cell, { name: w.name }),
        text: w.text,
      });
    case 'id_unreadable':
      return t('row {row}, {place}: “{text}” is not an ID. It is not read.', {
        row: w.row,
        place: t(PLACE_NAMES[w.place]),
        text: w.text,
      });
    case 'field_unreadable':
      return t('row {row}, {field}: “{text}” cannot be read.', {
        row: w.row,
        field: t(FIELD_TEXTS[w.field]),
        text: w.text,
      });
    case 'path_unreadable':
      return t('row {row}: “{text}” is neither app nor remote. Its marks are not read.', {
        row: w.row,
        text: w.text,
      });
    case 'path_missing':
      return t('there is no row for “{path}”. That spec stays as it is.', {
        path: t(CONTROL_PATH_TEXTS[w.controlPath].toggle),
      });
    case 'code_unreadable':
      // Marks without a code before them.
      if (w.text === '')
        return t('Row {row}: there is no model code. The row is not read.', { row: w.row });
      return t('Row {row}: “{text}” is not a model code. The model is not read.', {
        row: w.row,
        text: w.text,
      });
    case 'duplicate_model':
      return t('the file has this model more than once (rows {rows}). Row {first} counts.', {
        rows: w.rows.join(', '),
        first: w.rows[0],
      });
    case 'duplicate_header':
      return t(
        'Column “{name}” ({group}) is there more than once ({columns}). Column {first} counts.',
        {
          name: w.name,
          group: w.groupName,
          columns: w.columns.join(', '),
          first: w.columns[0],
        },
      );
    case 'header_unreadable':
      if (w.text === '')
        return t('Column {column} has cells but no header. The column is not read.', {
          column: w.column,
        });
      return t('Column {column}: the header “{text}” is too long. The column is not read.', {
        column: w.column,
        text: w.text,
      });
    case 'sheet_cut':
      return t('The sheet is too large. Only the rows up to {row} are read.', { row: w.row });
  }
}
