/** The words of the board: its quick views and the heads of its columns. */
import type { AppBoardColumn, AppBoardView, AppVersionDTO, CatalogModelDTO } from '@tmt/shared';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { todayHere } from '../../set-form-model';

export type BoardColumn = AppBoardColumn<CatalogModelDTO, AppVersionDTO>;

export const APP_BOARD_VIEW_TEXTS: Record<AppBoardView, { label: string }> = {
  all: { label: 'All' },
  supported: { label: 'Supported|app support' },
  planned: { label: 'Planned|app support' },
  not_planned: { label: 'Not planned|app support' },
  not_set: { label: 'Not set|app support' },
};

export const columnTitle = (column: BoardColumn, t: TFunction): string =>
  column.kind === 'version' ? column.version.name : t(APP_BOARD_VIEW_TEXTS[column.kind].label);

/** The line under the title of a column; null = nothing to say. */
export function columnSubtitle(column: BoardColumn, t: TFunction): string | null {
  switch (column.kind) {
    case 'supported': {
      if (!column.since) return null;
      const { from, to } = column.since;
      return from === to
        ? t('From {version}|app support', { version: from })
        : t('From {from} to {to}|app support', { from, to });
    }
    case 'version': {
      const { targetOn, releasedOn } = column.version;
      if (!releasedOn) return t('Target {date}', { date: formatDate(targetOn) });
      const date = formatDate(releasedOn);
      return releasedOn === todayHere()
        ? t('Released today, {date}', { date })
        : t('Released {date}', { date });
    }
    case 'not_set':
      return t('Nobody has decided yet');
    case 'not_planned':
      return null;
  }
}
