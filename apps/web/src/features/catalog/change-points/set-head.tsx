'use client';

import type {
  CatalogIdPlace,
  CatalogIds,
  CatalogSetClassDTO,
  CatalogSetDetailDTO,
} from '@tmt/shared';
import { MonoId } from '@/components/common/mono-id';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { PLACE_NAMES } from '../set-text';

const SIDES: readonly { name: string; places: readonly CatalogIdPlace[] }[] = [
  { name: 'Indoor', places: ['swIndoor', 'eepromIndoor'] },
  { name: 'Outdoor', places: ['swOutdoor', 'eepromOutdoor'] },
];

/** The four IDs of a set in one line: "Indoor SW-4120 EE-2214  Outdoor SW-5120 EE-3310". */
export function SetIdsLine({ set }: { set: CatalogIds }) {
  const t = useT();
  return SIDES.map(({ name, places }) => (
    <span key={name} className="flex flex-wrap items-baseline gap-x-2">
      <span aria-hidden className="text-[13px] text-muted-foreground">
        {t(name)}
      </span>
      {places.map((place) => (
        <span key={place}>
          <span className="sr-only">{t(PLACE_NAMES[place])}: </span>
          {set[place] ? (
            <MonoId className="font-semibold whitespace-normal [overflow-wrap:anywhere]">
              {set[place]}
            </MonoId>
          ) : (
            <span className="text-[13px] text-muted-foreground">{t('Not recorded|catalog')}</span>
          )}
        </span>
      ))}
    </span>
  ));
}

function byModel(classes: readonly CatalogSetClassDTO[]) {
  const models = new Map<number, { code: string; classes: CatalogSetClassDTO[] }>();
  for (const cls of classes) {
    const model = models.get(cls.modelId);
    if (model) model.classes.push(cls);
    else models.set(cls.modelId, { code: cls.modelCode, classes: [cls] });
  }
  return [...models.values()];
}

/** Who uses the set: what is decided here is for all of them. */
export function SetUsers({ set }: { set: CatalogSetDetailDTO }) {
  const t = useT();
  const { currentClasses: users, pastClasses } = set;
  if (users.length === 0)
    return (
      <p>
        {t('No class uses this set now.')}
        {pastClasses.length > 0 && (
          <> {t('Used before by {codes}.', { codes: pastClasses.map((c) => c.code).join(', ') })}</>
        )}
      </p>
    );
  if (users.length === 1)
    return <p>{t('This set is used by {code} only.', { code: users[0]!.code })}</p>;
  const models = byModel(users);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <p>
        {t('This set is used by {classes}. The change is for all of them.', {
          classes: pluralize(users.length, 'class', 'classes'),
        })}
      </p>
      <dl
        tabIndex={0}
        aria-label={t('Classes that use this set')}
        className="grid max-h-32 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 overflow-y-auto rounded-md border px-3 py-2 text-[13px]"
      >
        {models.map((model) => (
          <div key={model.code} className="contents">
            <dt>
              <MonoId>{model.code}</MonoId>
            </dt>
            <dd className="text-foreground [overflow-wrap:anywhere]">
              {model.classes.map((cls, i) => (
                <span key={cls.id}>
                  {i > 0 && ', '}
                  <MonoId className="font-semibold">{cls.code}</MonoId>
                  {cls.retired && ` (${t('Retired')})`}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
