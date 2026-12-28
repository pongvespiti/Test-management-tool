import { serverStartChoices, type AppVersionDTO, type ServerVersion } from '@tmt/shared';
import type { FilterField } from '@/components/common/filter-bar';
import { ValueMenu } from '@/components/common/value-menu';

/** The filter App version: which one the server columns look at. It hides no model. */
export const versionFilterField = ({
  versions,
  version,
  onChange,
}: {
  versions: readonly AppVersionDTO[];
  /** The one in use; an unknown or retired one of the address is null. */
  version: ServerVersion | null;
  onChange: (versionId: number | null) => void;
}): FilterField => ({
  id: 'version',
  label: 'App version|server',
  chip: version?.name ?? null,
  onRemove: () => onChange(null),
  menu: (close) => (
    <ValueMenu
      name="App version|server"
      single
      options={serverStartChoices(versions).map((v) => ({ value: String(v.id), label: v.name }))}
      selected={version ? [String(version.id)] : []}
      onChange={([next]) => {
        onChange(next === undefined ? null : Number(next));
        close();
      }}
    />
  ),
});
