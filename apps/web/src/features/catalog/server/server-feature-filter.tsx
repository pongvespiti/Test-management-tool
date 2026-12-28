'use client';

import {
  CATALOG_SERVER_PLACES,
  type CatalogServerFeatureRefDTO,
  type CatalogServerFilter,
  type CatalogServerPlace,
} from '@tmt/shared';
import { useState } from 'react';
import type { FilterField } from '@/components/common/filter-bar';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT, type TFunction } from '@/lib/i18n';
import { FunctionName } from '../function-name';

/** The words of the places a feature can have in a model. */
export const SERVER_PLACE_LABELS: Record<CatalogServerPlace, string> = {
  on: 'On|server',
  will_be_on: 'Will be on|server',
  off: 'Off|server',
  not_recorded: 'Not recorded|catalog',
};

interface ServerFilterProps {
  features: readonly CatalogServerFeatureRefDTO[];
  filter: CatalogServerFilter | null;
  onChange: (next: CatalogServerFilter | null) => void;
  /** Models a value would show with the other filters as they are. */
  countWith: (server: CatalogServerFilter) => number;
}

/** The filter Server feature of AC models: one feature, and one or more of its places. */
export function serverFilterField(props: ServerFilterProps, t: TFunction): FilterField {
  const { features, filter, onChange } = props;
  const name = features.find((f) => f.id === filter?.featureId)?.name;
  return {
    id: 'server',
    label: 'Server feature',
    chip:
      filter && name
        ? `${name}, ${chipText(filter.places.map((p) => t(SERVER_PLACE_LABELS[p])))}`
        : null,
    onRemove: () => onChange(null),
    menu: <ServerFilterMenu {...props} />,
  };
}

function ServerFilterMenu({ features, filter, onChange, countWith }: ServerFilterProps) {
  const t = useT();
  // Without a place there is no filter yet; the menu remembers the feature by itself.
  const [chosen, setChosen] = useState(filter?.featureId ?? null);
  const places = filter?.places ?? [];
  return (
    <>
      <div className="px-3.5 pt-3 pb-1">
        <Select
          value={chosen === null ? '' : String(chosen)}
          onValueChange={(value) => {
            const featureId = Number(value);
            setChosen(featureId);
            if (places.length > 0) onChange({ featureId, places });
          }}
        >
          <SelectTrigger size="sm" className="w-full" aria-label={t('Server feature')}>
            <SelectValue placeholder={t('Choose a feature')} />
          </SelectTrigger>
          <SelectContent>
            {features.map((f) => (
              <SelectItem key={f.id} value={String(f.id)}>
                <FunctionName fn={f} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {chosen !== null && (
        <ValueMenu
          name="Server feature"
          options={CATALOG_SERVER_PLACES.map((place) => ({
            value: place,
            label: t(SERVER_PLACE_LABELS[place]),
            count: countWith({ featureId: chosen, places: [place] }),
          }))}
          selected={places}
          onChange={(values) => {
            const next = CATALOG_SERVER_PLACES.filter((p) => values.includes(p));
            onChange(next.length > 0 ? { featureId: chosen, places: next } : null);
          }}
        />
      )}
    </>
  );
}
