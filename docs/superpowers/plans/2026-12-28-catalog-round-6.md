# Product catalog, round 6: Server features

**Reviewed 2026-12-28.** It is built with the defaults under "Interpreted, tell the owner" unless he
says otherwise. Contract for round 6 of `2026-12-21-model-catalog.md` (sections 3.4, 3.5, 3.7, 4.3, 5, 6, 9, 11, 12, 13; acceptance 20, 22, 23, 27, 29 to 31; ADR-011). Where this file is more exact, it wins.
Pictures: `docs/mockups/approved-queue/product-catalog-v4.1/` 1, 6, 6b, 7, 7b, 7c, 8b, 12, 14, 15. Built on rounds 1 to
5; their rules for rights, locking, history, retire and 409 stay.

After this round everybody who reads the catalog sees for which classes and markets a server feature is on, and from
which app version. The server team keeps these values itself and can change nothing else in the catalog.

The round ships in two pushed slices:

- **6a**: the right of the server team, the tables, the list of features, the values, the tab Server features with its
  edit panel, history, and the use of an app version by a value.
- **6b**: the server columns of Function support, one feature for several models, the column and filter of AC models,
  and "From server" in Compare functions.

## Not in round 6 (do not show empty places for it)

A server check is made in a run. Runs are linked to a unit in round 7, and checks are recorded in round 8. So nothing in
this round says or implies that a server value was tested, was not tested, or agrees with a test. These stay out:

| Left out                                                                                                                  | Where it is drawn or planned | Comes in    |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| The table `catalog_server_checks`, its routes and `GET /catalog/differences`                                              | plan 3.4, 6                  | 8           |
| The whole column "Seen in a test run" with "No test yet" and "Works, RUN-n". The tab has four columns until then          | 6                            | 8           |
| "Test differs from server": pill, sentence in the panel, quick view, filter, "Differs" in a matrix cell, its words in key | 6, 7, 7b, 7c                 | 8           |
| The warning count on the tab, "Differs from server" in Needs attention and in Work to do                                  | 1, 6                         | 8           |
| "Used in n test runs" in the head of the model, and the menu Model data approvals                                         | 6, 7                         | 7           |
| The switch Spec / Test result, Tested before, the history quick view Result decisions                                     | 8b, 12                       | 8           |
| A suggestion that uses server features                                                                                    | plan 4.5, line 9             | 9           |
| The link "Compare the 4 units with SW-4121" under the matrix. Compare SW/EEPROM finds them by the same number             | 7c                           | not planned |

Help and the key are written without these words too. Also not in this round: the filter Function and path of AC models,
values per SW/EEPROM set, server values in the Excel import (it never sets them) and server columns in the Excel export.

## Data (two migrations after `20261228000000`: enum values first, then tables)

- `20261229000000_catalog_server_feature_values`: `CatalogEntityType` gets `server_feature` and `server_value`. The
  actions of today are enough.
- `20261229010000_catalog_server_features`:
  - `catalog_server_features`: `name`, `name_th` (null), `name_key` (unique, retired ones included), `sort_order`,
    `retired_at`, audit columns.
  - `catalog_server_enablements`: `class_id` (`Cascade`), `feature_id` (`Restrict`), `market` (`''` = all markets),
    `enabled`, `from_version_id` (`Restrict`, null = every version), audit columns. Unique (`class_id`, `feature_id`,
    `market`); indexes `feature_id` and `from_version_id`. Check: a row that is off has no version.
  - The four starting features of the plan are inserted here, so a real installation has them: Energy monitoring
    (ดูการใช้พลังงาน), Air card (แอร์การ์ด), GPS Interlock (no Thai name), Service linkage (เชื่อมต่อบริการ). They have no author and no history row; the SQL sets `updated_at` itself, as Prisma gives it no default. `name_key` is what the shared function gives (tested).
- The `note` of plan 3.4 is not created: no picture has a field for it, and the reason of a change is in the history.
- Both tables go into `ALL_TABLES` and the schema test. The e2e tests empty all tables, so they add the features they
  need.
- **Demo seed:** `seed-catalog-server.ts` beside `seed-catalog-app-support.ts`, called by `seedCatalog`. It finds the four
  features by `name_key` and adds what is missing. They do not count as "the catalog holds data", or nothing would be
  seeded. Values show every state of the table below. A demo account `demo.server` ("Demo Server") has only the flag and
  no project.

## Rules (pure functions in `packages/shared/src/logic/catalog/server-support.ts`, each with tests)

API, tab, matrix, AC models and Compare use these functions; no screen works out a value itself.

### One class, one market

- The row of the market wins over the row for all markets, also when it is Off. No row at all is **Not recorded**, never
  Off.
- **Without a chosen app version** a value is On with its start version (or every version), Off, or Not recorded.
- **With a chosen version** it is on when the start version is that one or earlier (`compareAppVersions`), or when it is on
  in every version. On from a later version is not on yet; it reads "Off, on from 1.1.8", so that it is not taken for an
  Off that somebody chose.
- **Live** = on in every version, or from a version that is not later than the newest released one (retired ones
  included). So a start version that was skipped is live: 1.1.6 was never released, 1.1.7 is. A later start version is
  never shown as live, whatever its planned date. Every look and count below uses this one rule; a chosen version is live
  by the same test.

### Whole model

Taken over the classes in use and the markets of the model, or those markets of the filter that the model has. The first
line that fits:

| Order | Shown                     | When                                                                                |
| ----- | ------------------------- | ----------------------------------------------------------------------------------- |
| 0     | "No classes yet"          | The model has no class in use                                                       |
| 1     | **Some classes** (n of m) | On in some market for at least one class, and one class at least is on in no market |
| 2     | **Some markets**          | Every class is on somewhere, but not in every market                                |
| 3     | **On**                    | Every class in every market                                                         |
| 4     | **Off**                   | Every class in every market is Off (with a chosen version: Off or not on yet)       |
| 5     | **Not recorded**          | Everything else                                                                     |

- **A model without markets** (an import can create one) is worked out as if it had one market, which has the value for all
  markets. Without that value it is Not recorded. No exception can be set for it.
- **"Only" is used only when it is true.** Line 2 reads "TH only" or "TH, VN only" when every class is on in the named markets
  and no class is on in the others. In every other case it reads "Some markets": class 25 only in TH and class 35 only in
  TW, or all classes on in TH and one of two in TW. With a market filter, the full sentence names the markets that were
  looked at.
- **The rest is always said.** The short text stays, but the detail column, the full sentence of a cell and the effect list
  say what the other classes and markets are: "TW: Off", "TW: Not recorded", "TW: on for 1 of 2 classes", "2 classes Off, 1
  not recorded", and with a chosen version also "1 class on from 1.1.8". So a missing value never looks like an Off.
- Line 5 also covers a mix of Off and nothing. The state stays Not recorded, but never alone: "Not recorded, Off for 1 of
  4 classes", or "Not recorded, Off in TW" when the mix is only between markets. With a chosen version the same is said for
  what comes later ("on from 1.1.8 for 1 of 4 classes"). The key says "a value is missing for at least one class".

### Words and looks

A text has a **state part** and a **version part**. The start versions are those of the classes and markets that are on.

| State             | State part                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| On                | none; the text is the version part: "From 1.1.7", "Will be on in 1.1.8", and "On" for every version |
| Some classes      | "2 of 4 classes"                                                                                    |
| Some markets      | "TH only", "TH, VN only", "Some markets"                                                            |
| Off, Not recorded | "Off", "Not recorded"; no version part                                                              |

| Start versions              | Version part, at least one live                                            | None live              |
| --------------------------- | -------------------------------------------------------------------------- | ---------------------- |
| every version, nothing else | none ("On", "2 of 4 classes", "TH only")                                   |                        |
| one                         | "from 1.1.7"                                                               | "in 1.1.8"             |
| two                         | "from 1.1.7, some 1.1.8"                                                   | "in 1.1.8, some 1.1.9" |
| three or more               | "from 1.1.6 to 1.1.8"                                                      | "in 1.1.8 to 1.1.10"   |
| every version and others    | "some from 1.1.8", with the earliest of the others ("On, some from 1.1.8") |                        |

- Together: "7 of 8 classes from 1.1.7, some 1.1.8", "2 of 4 classes in 1.1.8", "TH only, in 1.1.8", "Some markets, from 1.1.7".
- **Look on the tab and in the panel:** blue when any start version in it is not live, green when the feature is live in every
  class and market, neutral when it is live only in part, grey for Off and Not recorded. The words always say it; colour
  never does alone. The hidden text adds "1.1.8 is not released yet" for a start version that is not live.
- **Look in a matrix cell:** the same, but a value for a part of the classes or of the markets is always neutral, as in
  pictures 7 and 7c.
- **With a chosen version** the version part is "in" and that version:

  | Case                               | Words                                                                                                    |
  | ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
  | on everywhere                      | "On in 1.1.8": green when 1.1.8 is live, else blue                                                       |
  | on in part                         | "2 of 4 classes in 1.1.8", "TH only, in 1.1.8", "Some markets, in 1.1.8"                                 |
  | all switched off                   | "Off"                                                                                                    |
  | all on later                       | "Off, on from 1.1.8"; two versions "Off, on from 1.1.8, some 1.1.9"; more "Off, on from 1.1.8 to 1.1.10" |
  | some switched off, others on later | "Off, on from 1.1.8 for 1 of 2 classes", or "in TW" when it is only between markets                      |

- **Thai words.** Those of pictures 1, 6, 6b, 7, 7b, 7c, 8b, 12 and 14. Lines marked * are in no picture and are proposed here.
  Some English texts have a key with another meaning already (`From`, `Not saved yet`, `Not recorded`, `App version`); the
  new ones get a context, as `Not recorded|catalog` has.

  | English                                                     | Thai                                                                                   |
  | ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
  | From 1.1.7 *                                                | เปิดตั้งแต่ 1.1.7                                                                      |
  | From 1.1.6 to 1.1.8 *                                       | เริ่มเปิดระหว่าง 1.1.6 ถึง 1.1.8                                                       |
  | Will be on in 1.1.8                                         | จะเปิดใน 1.1.8                                                                         |
  | Will be on in 1.1.8, some 1.1.9                             | จะเปิดใน 1.1.8 บางคลาส 1.1.9 (* บางตลาด when the versions differ only between markets) |
  | On, some from 1.1.8 *                                       | เปิด บางคลาสตั้งแต่ 1.1.8                                                              |
  | 7 of 8 classes from 1.1.7, some 1.1.8                       | บางคลาส 7 จาก 8 ตั้งแต่ 1.1.7 บางคลาส 1.1.8                                            |
  | 2 of 4 classes in 1.1.8                                     | บางคลาส 2 จาก 4 ใน 1.1.8                                                               |
  | TH only, in 1.1.8                                           | เฉพาะ TH ใน 1.1.8                                                                      |
  | Some markets; 3 markets *                                   | บางตลาด; 3 ตลาด                                                                        |
  | On; Off; Not recorded                                       | เปิด; ปิด; ยังไม่มีข้อมูล                                                              |
  | On in 1.1.8 *                                               | เปิดใน 1.1.8                                                                           |
  | Off, on from 1.1.8 *                                        | ปิด จะเปิดตั้งแต่ 1.1.8                                                                |
  | Off until 1.1.8 *                                           | ปิดก่อน 1.1.8                                                                          |
  | Not recorded, Off for 1 of 4 classes *                      | ยังไม่มีข้อมูล ปิด 1 จาก 4 คลาส                                                        |
  | In part *                                                   | เปิดบางส่วน                                                                            |
  | No classes yet                                              | ยังไม่มีคลาส (existing key)                                                            |
  | Every version *                                             | ทุกเวอร์ชัน                                                                            |
  | From (select); App version                                  | ตั้งแต่; แอปเวอร์ชัน                                                                   |
  | Not saved yet                                               | ยังไม่ได้กดบันทึก                                                                      |
  | 2 of 4 on; 1 of 4 from 1.1.8; 1 of 4 off                    | เปิด 2 จาก 4; จะเปิด 1 จาก 4 ใน 1.1.8; ปิด 1 จาก 4                                     |
  | others not recorded                                         | ที่เหลือยังไม่มีข้อมูล                                                                 |
  | From server; since which app version; press a value to edit | จากเซิร์ฟเวอร์; เริ่มที่แอปเวอร์ชันใด; กดที่ค่าเพื่อแก้ไข                              |
  | Set server feature *                                        | ตั้งฟีเจอร์ฝั่งเซิร์ฟเวอร์                                                             |
  | Off, on from 1.1.8 for 1 of 2 classes *                     | ปิด จะเปิดตั้งแต่ 1.1.8 1 จาก 2 คลาส                                                   |
  | TW: on for 1 of 2 classes *                                 | TW: เปิด 1 จาก 2 คลาส                                                                  |
  | Air card not on in 1.1.7 *                                  | Air card ยังไม่เปิดใน 1.1.7                                                            |
  | Go to server columns *                                      | ไปที่คอลัมน์เซิร์ฟเวอร์                                                                |

### Start versions

- **The next version** (shared, used by the tab and by Compare) is the earliest one that is not released, not retired and
  later than the newest released version. Without a released one it is the earliest that is not released and not retired.
- **Choices for From:** Every version, and all versions that are not retired, released or not. Nothing is preselected; On
  without a choice cannot be saved. A value that has a retired version keeps it and shows "Retired"; it cannot be newly
  chosen.
- The server team cannot add a version. When one is missing, the panel says that a lead, manager or admin adds it under
  App versions; people who may edit get the button of round 5 instead.
- A version may get or lose its release date, be renamed or be retired; the values follow, because the look is worked out
  on reading.
- **Delete of a version** is refused while a value names it, also one of a retired model, class or feature.
  `appVersionInUseDetails` gets `serverModels` (`id`, `code`, `retired`), `AppVersionDTO` gets `serverModels` (models in
  use), and `used` counts it. App versions and the question before retiring say it ("Server features start in it in 3
  models"). The message of `versionInUse` names the server models too, and `count` counts a model that is in both lists
  once. Without this the foreign key would answer with a 500.

### Markets

- An exception can be set only for a market the model has (422 `CATALOG_SERVER_MARKET`). It may stand without a value for
  all markets.
- **Remove the value for this market** deletes the row, and the market follows the value for all markets again. It is Not
  recorded only when there is none.
- When a market is taken from a model, its exceptions stay stored but count nowhere. The panel shows them as "TW, not a
  market of this model" with only Remove. When the market comes back they count again.

### Models, classes and features that change

- A new class starts Not recorded, so a model that was On reads "4 of 5 classes".
- A retired model, class or feature is not changed (422 `CATALOG_MODEL_RETIRED`, `CATALOG_CLASS_RETIRED`,
  `CATALOG_SERVER_FEATURE_RETIRED`); its values stay and come back when it is restored.
- A class or model that may be deleted by the rules of today takes its server values with it; only the history stays. This
  is as with its spec and app support.
- **Feature:** the name key is `normalizeCatalogName` in lower case. A taken name is 409 `CATALOG_SERVER_FEATURE_TAKEN`;
  when the other one is retired the message says to restore it instead. A new feature goes to the end. A retired one is
  not renamed; restore it first. It is **used** when any value names it, also of retired models or classes: then `DELETE`
  is 409 `CATALOG_IN_USE` and the list offers Retire. An unused one can be deleted, also when it is retired.

## 6a. The right, the list, the values, the tab

### Rights

- `catalogRights()` returns `read`, `edit` and the new `editServerFeatures` = admin, server team, or lead or manager of
  any project. `isServerTeam` is added to its input and to `AuthUser`, and filled in `session.service.ts` and
  `api-token.service.ts`, so it works for API tokens as well. `MeDTO.catalog` carries the new right.
- `@CatalogPermission('editServerFeatures')` guards the new write routes, with its own text in `REFUSED` of
  `catalog-access.guard.ts`. All other catalog writes stay on `edit`.
- The flag is given and taken as since round 1 (admin only, not together with technician). It counts from the next request.
- Texts that become false are changed in this slice: `SERVER_TEAM_TEXT` in `features/admin/user-forms.tsx`, its Thai in
  `lib/i18n/th/admin.ts`, the help of Users, the comment on `UserDTO.isServerTeam`, and the round 1 test that says the flag
  adds no right.

### API

| Route                                                                                                                                                                                                                | Right              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `GET /catalog/server-features`: in order, retired ones included, each with `modelCount` (models in use with any value, also one of a retired class or of a market the model no longer has), `deletable`, `updatedAt` | read               |
| `GET /catalog/server-support`: the features in use, and for each model in use or not its stored values (`classId`, `featureId`, `market`, `enabled`, version, `updatedAt`, who)                                      | read               |
| `POST /catalog/server-features` (`name`, `nameTh`), `PATCH .../:id` (those, `updatedAt`), `DELETE .../:id`                                                                                                           | editServerFeatures |
| `POST /catalog/server-features/:id/retire` (`reason`, optional), `.../restore`                                                                                                                                       | editServerFeatures |
| `PUT /catalog/server-enablements` (`changes`, `reason`, optional)                                                                                                                                                    | editServerFeatures |

- `GET /catalog/server-support` takes no market or version (the plan had both): one answer with the stored values serves
  every screen, and the shared functions do the rest. Models and classes come from the routes that exist.
- **A change** is `classId`, `featureId`, `market` (`''` = all), `updatedAt` (of the value the person saw, null = Not
  recorded) and `value`: `on` with `fromVersionId` (null = every version, must be sent), `off`, or `clear`. Each class,
  feature and market once. At most `maxServerChanges` (`MAX_CATALOG_SERVER_CHANGES`, 5,000), sent by `GET /options`.
- **All or nothing**, one transaction, one `operation_id`. A value that is already the wanted one is checked for
  `updatedAt` and left alone: no write, no history row. The answer has the values of the named classes.
- **Order of checks**, under the locks: unknown class or feature (404), unknown version (422 `BAD_APP_VERSION`), stale
  values (409 `CATALOG_CHANGED`), then only for changes that would write: retired model, class or feature, a market the model
  does not have (not for `clear`), a retired version newly chosen (422 `CATALOG_VERSION_RETIRED`).
- `CatalogChangedDetails` gets `serverValues`: each stale one with class, feature, market, the value now, who and when,
  also when it was cleared. Who and when come from the newest `server_value` row of that feature, class and market (the
  market is in `after`, or in `before` when it was cleared), not from the newest row of the feature.
- The 404 and 422 answers of this route carry the details `classIds`, `featureIds`, `versionIds` or `markets` of all changes
  they refuse for that reason, so that the panel can name them. `notFound` learns details for this.
- **Locks.** A new advisory lock `lockServerFeatures` stands after functions and before app versions in the documented order
  of `catalog.queries.ts`. Every write of a feature takes it. A save of values takes it, then `lockAppVersions`, then the
  models and classes by id. So nothing is retired or deleted while somebody saves a value for it.
- A save does not touch `updatedAt` of the model or class, so an open "Edit details" gets no 409 from it.
- **Import:** `IMPORT_RELEVANT` in `catalog-import.queries.ts` leaves out both new entity types, so an open import preview
  can still be confirmed.
- New module files follow `catalog-functions.service.ts` and `app-support.service.ts`; error codes the web acts on go into
  `CATALOG_ERRORS`.

### History

- One row per changed value: `server_value`, `entity_id` = the feature, with model, class and the copied model code.
  `before` and `after` hold copies of the feature name, the size, the market, the value and the version (`id`, `name`,
  `sortKey`), so a later rename changes nothing. Keys that have a meaning already (`name`, `markets`, `marketStatus`) are not
  used. Actions: `created` (from Not recorded), `updated`, `deleted` (cleared).
- Rows of a feature: `server_feature`, model null, actions created, updated, retired, restored, deleted. They show in Manage
  lists ("History of this list"): `ListHistory` takes `server_feature`, shows its reason, and says "Service request renamed to
  Service linkage" and "Thai name of Air card changed".
- On the History tab the rows of one save are one entry "Server features" with its feature and reason. Picture 12 draws several
  features in one entry; a save from the web always has one, and one through the API may have more. Inside, rows with the
  same feature, market, before and after are joined into one line that names their sizes ("Classes 25, 35: Not recorded, now
  on from 1.1.8"). The history never says "all classes", which cannot be proved later. `historySubject` learns both types;
  today it would say "Class".
- **Quick views** of picture 12 come now, because "See all n changes" needs a place to go. A change is in the view of its own
  row:

  | View            | Rows                                                                   |
  | --------------- | ---------------------------------------------------------------------- |
  | All             | every row                                                              |
  | SW/EEPROM       | sets and their periods recorded or corrected, labels and change points |
  | App support     | `app_support`                                                          |
  | Server features | `server_value`                                                         |
  | Spec            | `spec`                                                                 |
  | Market status   | a changed market status of a model or class, not the first one         |

  Everything else (a class added, names, retire and restore) is only under All, so the views need not add up to All. A save
  with rows of several views stands in each of them, with only its rows of that view.

- The view is in the address (`?tab=history&view=server`) and works with the class filter. One without a change is not shown;
  an unknown or empty view in the address shows All.
- **Every number is a count of changes, not of saves:** in the views, in "See all n changes", in "Show n changes" and in the
  foot. Joined server rows count as one change, and a reviewed set counts as one, as today. The numbers follow the class
  filter; the foot has the number of the chosen view.

### Web: tab Server features (pictures 6 and 15)

- `?tab=server`, between Status and History; `routes.catalogModel` learns it.
- **Banner** of picture 6, for people with `editServerFeatures` and without `edit`: "You can edit server features, and your
  changes need no approval. Everything else in Products is read only for you." with See all models.
- **Head:** "The app is now 1.1.7. 1.1.8 is planned for Jan 20, 2027." The first is the newest released version, the second the next version (Rules). A part without its version is left out. A planned date that has
  passed is shown as it is.
- **Show values for:** All markets or one market of the model, only when it has two or more. It is a view, kept in the address
  (`market`), and never changes what the panel edits.
- **Columns:** Feature, Whole model, Value of each class (equal classes joined: "25, 35: from 1.1.8", or "all classes" as in picture 6; market
  exceptions under it), and Edit for editors only. No other column.
- **Foot:** the last change with feature, sizes, who and when, and "See all n changes". Nothing when there is none.
- States: loading, error with Try again, a model without classes ("Add a class first", no Edit), no feature in use (with
  Manage features for editors), a retired model (values, no Edit).
- Feature names use the component of `function-name.tsx`: English, with Thai beside it in the Thai app.

### Web: edit panel (picture 6b)

- One panel per model and feature, as a sheet. First line: "Off means somebody switched it off. Not recorded means nobody has
  entered a value."
- A line per class in use, for all markets (their names in the heading): On, Off, Not recorded, and with On the select From.
  A changed line says "Not saved yet".
- **Set for one market** adds a line "TW only" with On and Off, with On the same select From, and Remove TW value. It offers the
  markets that have no line yet and is not there for a model with one market or none.
- **Set all n classes** opens a line with On and From, Off, Not recorded and Apply. Apply fills in the value for all markets of
  every class in the panel as unsaved changes; nothing is saved yet. Exceptions stay; the effect names them.
- **What will change when you save:** each changed value before and after, the whole model before and after, and what differs
  by market ("ACM35R: Off in TW."). It uses the functions of the server, so it differs from the page after
  the save only when somebody else changed another value meanwhile.
- Reason (optional, `maxReason`), "3 unsaved changes", Discard, Save (off without a change).
- **Draft:** kept in the browser per person, model and feature with the `updatedAt` seen, as `use-spec-edit.ts` does.
  Opening the panel again brings it back and says so. Discard and a save clear it. Closing or leaving with unsaved changes
  asks first (`use-close-guard`, `use-leave-guard`).
- **409:** nothing is lost. The panel names the values somebody else changed, with who and when, shows their value, and offers
  to keep mine or take theirs, as the spec editor does. When a class, feature, version or market went away meanwhile it says
  which and keeps the rest.
- Without the right there is no Edit on the tab.

### Web: Manage lists, tab Server features (picture 14)

- First tab of `manage-lists-dialog.tsx`: English name, Thai name ("No Thai name"), "Recorded in n models", Edit names,
  Retire or, when unused, Delete; the closed group Retired with Restore, and Delete for an unused one; Add feature; the history of the list. A feature that only retired models use says "Recorded in retired models only".
- The question before retiring is in the row, with an optional reason: "Retire Air card? 7 models have a value for it. Their
  values and history stay, but the feature leaves the pages and pick lists. You can restore it later."
- **Who sees which tab.** People with `edit` see the three tabs and open the dialog from AC models as today; it opens on Server
  features, and `?lists=functions` still opens Functions. People with only `editServerFeatures` get no button on AC models. For
  everybody with the right, "Manage features" on the tab and "Manage server features" on Function support open the dialog at
  Server features; the server team sees that tab only, and `?lists=` opens nothing on AC models for it.

## 6b. Function support, several models, AC models, Compare

### Function support (pictures 7, 7b, 7c)

- One table, two named column groups. "From server" follows the last function group; its line reads "since which app version",
  for people with `editServerFeatures` "press a value to edit". Server columns have no App or Remote.
- They do not depend on the function group or the function search. The view menu can hide and pin them like functions, and has
  "Go to server columns", because they stand far to the right when all functions are shown. The heading menu offers hide and
  pin, but no value filter and no sort. "No columns" is shown only when neither kind is left.
- **Without functions** the page and Compare functions still show the server part (the four features come with the migration, so
  this is normal in a new installation). When the search matches no function, a line over the table says "No functions match"
  with Clear filters.
- A server heading has no count line. Server columns have their own width: the longest short text stands with its icon and
  pencil on one line, in both row heights, in Thai and English.
- **Cell:** a short text with the look above, and for people with `editServerFeatures` a pencil beside it (7b). The full
  sentence, with the rest as in the rules, is its name.

  | State                                              | Short text                                     |
  | -------------------------------------------------- | ---------------------------------------------- |
  | on everywhere: one version, two, three or more     | "1.1.7", "1.1.7, 1.1.8", "1.1.6 to 1.1.8"      |
  | on everywhere: every version, or mixed with others | "On", "On, 1.1.8" (the earliest of the others) |
  | some classes                                       | "2/4"                                          |
  | "only" one market, two, more                       | "TH", "TH, VN", "3 markets"                    |
  | "Some markets"                                     | "Some markets"                                 |
  | Off, Not recorded (also mixed with Off)            | "Off", "Not recorded"                          |
  | a chosen version: on everywhere                    | "On"                                           |
  | a chosen version: all on later, from one version   | "Off until 1.1.8"                              |
  | a chosen version: any other Off                    | "Off"; the full sentence has the rest          |
  | no class in use                                    | "No classes yet"                               |

- The key gets one line "Server": 1.1.7 on since that app; 1.1.8 app not released yet; 2/4 some classes; TH only that market;
  Some markets not the same in each class; Off switched off; Not recorded. With a chosen version: On; 2/4; TH; Some markets; Off; Off until 1.1.8 starts in a later version; Not recorded.
- Pressing a cell opens the panel of 6a for that model and feature, for readers as a read only view: each class and market
  value in words, without switches, effect, reason or Save, and with "Open on the ACU\*\*X page" to its tab Server features. The place, focus and
  scroll come back when it closes.
- **Keys:** columns, focus, open panel and the saved place are known by the number of a function today, and a feature may have the
  same number. Functions keep their ids, so hidden and pinned columns stored in the browser stay as they are; features get ids
  with a prefix (`s3`). A saved place without a kind is read as a function. The grid stays one Tab stop.
- **Filters:** Market shows the server values of the picked markets the model has, with the line "The server columns show the
  values for TH and VN." A new filter App version (`version` in the address, as `app` means app support
  on AC models; versions not retired, none at first) changes only the
  server columns; a chip shows it. Clear all removes it too. An unknown or retired id is
  ignored.
- **Excel export:** the models are the same as on the screen, since no server value filters or sorts them. The file holds unit
  functions only, and the menu says so.

### One feature for several models

- The selection bar gets **Set server feature** for people with `editServerFeatures`; the server team gets no Edit spec there.
  The tick boxes are already there for everybody.
- A side panel like "Set app support": it reads the values fresh when it opens, and leaving with typed values asks first. It has the feature, value (On and From, Off, Not recorded), the effect per model (now, new, exceptions that stay), an optional
  reason, Save. It sets the value for all markets of every class in use of the ticked models, in one `PUT`.
- Retired models cannot be ticked. Models without classes are named and left out. Above `maxServerChanges` the button is off and
  says why. One stale value: nothing is saved, the panel names it and keeps the input.

### AC models (picture 1)

- Column **Server features** before Gen, a count over the features in use. Each feature is in one place:

  | Counted as   | When (over all markets of the model)                                                            |
  | ------------ | ----------------------------------------------------------------------------------------------- |
  | on           | the whole model reads On, Some classes or Some markets, and it is live for at least one of them |
  | from 1.1.8   | the same, but nothing is live yet; the earliest start version is named                          |
  | off          | Off                                                                                             |
  | not recorded | Not recorded                                                                                    |

- A model without a class in use shows "No classes yet" here and fits no value of the filter.
- Words: "2 of 4 on", "1 of 4 from 1.1.8", "1 of 4 off", "others not recorded"; one line for each that is not zero (one per version for "from"), and only
  "Not recorded" when nothing else is. The hidden text says which features, and that a part of the classes counts as on. No
  column when no feature is in use.
- Filter **Server feature**: one feature and one or more of On, Will be on, Off, Not recorded, by the same table; in the
  address as `server` and as a chip, in `filterCatalogModels`. The market filter does not change the counts.
- At 1280 px the table scrolls inside its card, as in the 1280 picture. The model column becomes a fixed column (plan 9.2), which
  it is not today.

### Compare functions (picture 8b)

- A last group **From server** for `?sw=` and `?models=`, with the select **App version**. At first the next version (Rules), else the newest released one; the choice is in the address (`version`). "Compare functions" on Function support
  takes the version chosen there along; an unknown or retired id is ignored. Without any version there is
  no select, and only values "on in every version" count as on.
- A column has one value per feature, a unit over its own markets, a model over its classes too. The first that fits: no class
  in use, or a value missing for any class or market = Not recorded; on everywhere = On; on nowhere = Off (also not on yet);
  else **In part**, shown with its words ("TH only"). Market names are not compared: a TH unit and a VN unit with the feature on
  are the same. A model without markets counts as one market, as in the rules.
- **Two In part values** can be compared when both columns have the same markets and, in every market, all their classes have one
  and the same value. Then every market is compared: all equal = the same, any unequal = different. Any other two In part
  values cannot be compared.
- `different`: two values are known to differ (On, Off and In part differ from each other). `unknown` ("Cannot be compared"): one
  is Not recorded, or two In part values cannot be compared. Else `same`. As in round 4, `different` wins over `unknown`.
- When a column is only not on yet, its cell says "Off, on from 1.1.8" and the line of equal features says "Air card not on in
  1.1.7", so that it is not taken for an Off that somebody chose.
- Only differences shows features that differ or cannot be compared, and one line "No difference in 4 features: ..." for the
  rest. All functions shows every feature.
- "Same in n of 37", the numbers of the switches and the line of a group on Compare SW/EEPROM stay counts of unit functions; the
  page says "Server features are not in this count." When only server features differ, the empty table of functions still shows
  this group.

## Options, help, docs

- `GET /options`: `limits.catalog.maxServerChanges`, and the lengths of a feature name (`maxFunctionName` is reused).
- Help (ⓘ) in English and Thai: the model page (tab Server features; Off and Not recorded; market values), Function support,
  AC models, Compare functions, Manage lists, Users (what the flag gives). No help text speaks of tests of a server feature.
- `docs/architecture.md` (tables, lock order, right), `packages/database/CLAUDE.md` (migrations), root `CLAUDE.md` (round done,
  migrations to deploy, test counts), `docs/CHECKPOINT.md`, `PENDING.md`.
- OpenAPI texts for the new routes. Services in `apps/web/src/services/`, query keys under `qk.catalog`. A save refreshes server
  support, features, app versions and history.

## Rights

| Action                                                            | Admin | Lead or manager of any project | Server team | Tester, developer, viewer | Technician |
| ----------------------------------------------------------------- | ----- | ------------------------------ | ----------- | ------------------------- | ---------- |
| Read features, values and their history                           | yes   | yes                            | yes         | yes                       | no (403)   |
| Add, rename, retire, restore a feature; delete an unused one      | yes   | yes                            | yes         | no (403)                  | no (403)   |
| Delete a used feature                                             | 409   | 409                            | 409         | no (403)                  | no (403)   |
| Set, change, clear values, for one or several models              | yes   | yes                            | yes         | no (403)                  | no (403)   |
| Everything else of the catalog, app versions, app support, import | yes   | yes                            | no (403)    | no (403)                  | no (403)   |
| Give the server team flag                                         | yes   | no                             | no          | no                        | no         |

The column Server team is an account with only the flag. Project roles add their own rights to it.

## Acceptance

### 6a

1. The rights table on the API for every new route, with a session and with an API token. A server team account without a
   project reads the catalog, edits server features and gets 403 on every other write of models, classes, sizes, sets, change
   points, spec, functions, app versions, app support and import. Taking the flag away counts from the next request.
2. A new database has the four features, with keys equal to the shared function. The demo seed runs on it and shows every state.
3. No row reads Not recorded, never Off, on the API, tab, panel and history. A row that is off with a version is refused by the
   database, and so is a second row for the same class, feature and market.
4. On from 1.1.8: at 1.1.7 it is not on and reads "Off, on from 1.1.8"; at 1.1.8 and 1.1.10 it is on. While 1.1.8 is not
   released it reads "Will be on in 1.1.8" and never looks live; filling in the release date changes that, clearing it changes it
   back. On from 1.1.6, which was never released, is live once 1.1.7 is released. At 1.1.7, one class Off and one on from
   1.1.8 reads "Off, on from 1.1.8 for 1 of 2 classes".
5. TW Off with all markets On reads "TH only". Removing the TW value makes TW follow all markets again. A TH value alone also reads "TH only", and the detail, cell sentence and effect say "TW: Not recorded", not "TW: Off".
   The same holds for classes. An exception for a market the model does not have is refused; one left from a removed market counts nowhere and can be removed.
6. The roll-up gives the right line for: all on, one class off, one class without a value, classes on in different markets, all
   off, off and nothing mixed (says "Off for n of m classes"), no class in use, a retired class (not counted), one and three
   start versions, every version mixed with 1.1.8, a part of the classes on in every version, a model without markets with no
   value (Not recorded) and with a value for all markets. All classes on in TH and one of two in TW reads "Some markets",
   never "TH only", and the detail says "TW: on for 1 of 2 classes".
7. A new class turns On into "n of m classes". Retiring it turns it back; restoring it brings its values back.
8. Set all 8 classes writes 8 values with one operation id and keeps the exceptions. An unchanged value has no history row. The
   effect list equals the page after the save when nobody else saved meanwhile.
9. Two people change one value, also one that was Not recorded or was cleared: the second gets 409, keeps the draft, sees who and
   when, and can keep or take, also while another class of the same feature was changed later by a third person. A class
   deleted meanwhile is named and the other changes stay in the draft. A save with one stale or refused change of many saves nothing.
10. A version that only a server value uses: Delete gives 409 with the models and a message that counts them, never 500; the list and the question before
    retiring say it. A retired one stays on its values and cannot be newly chosen. Retiring or deleting it, or the feature, at the
    same time as a save gives a clear answer.
11. A used feature cannot be deleted, also when only a retired model has a value; it can be retired and restored with its values.
    An unused one can be deleted. A taken name is refused in any letter case and names a retired one.
12. "Edit details" opened before a server save still saves, and an open import preview can still be confirmed.
13. One save is one history entry that names the feature and, inside, sizes, market, before, after and reason. A later rename of
    a feature, size or version does not change it. No row reads "Class" by mistake. "See all n changes" opens a view whose foot says
    n changes; Set all 8 classes counts as one change there. The quick views keep their address, work with the class filter, and
    one without a change is not shown. In Manage lists a rename shows both names and a retired feature its reason.
14. A reload brings the draft back; another person on the same browser does not see it. Close, Esc, link, reload and Back ask
    first.
15. Readers see the tab without Edit, Manage features or banner (picture 15). The banner shows only for the server team. The server
    team cannot reach Functions or Sizes in Manage lists, also with `?lists=functions`. `demo.server`, without a
    project, lands on AC models after sign-in, sees Products first and no case search, finds no edit, add or import button on AC
    models, App support plan and Compare, and reaches its own work from a model (6a) and from Function support (6b).
16. The user form, its Thai text and the help no longer say that the flag gives no rights.
17. "Show values for" changes only what the table shows, never the panel or what is saved. The head is right with no released
    version, with no next version, and with an old version that was never released (1.1.6 is not "planned" after 1.1.7).
18. Tab, panel, dialog and history beside pictures 6, 6b, 12, 14 and 15 in Thai and English at 1440 and 1280 px, with every
    difference listed. Every action works with the keyboard, and repeated buttons name their class or feature.

### 6b

19. The markets TH and VN list the models of either one, and the server columns show those markets only (plan 27).
20. A function and a feature with the same id do not open, focus, hide or pin each other. Columns hidden and pinned before this
    round stay so. The grid is one Tab stop. Back returns to
    the cell.
21. A function group or search leaves the server columns. The filter App version changes only the server columns, and Clear all
    removes it. Without any function the server columns are still shown. The longest short text fits its column in both row
    heights in Thai and English.
22. The Excel file has the models of the screen and no server column, and the menu says so.
23. Set server feature for five models, one with a stale value: nothing is saved. With all fresh: all classes are set, exceptions
    stay and were named before. The server team sees no Edit spec.
24. AC models: "2 of 4 on, 1 of 4 from 1.1.8" and the filter give the same models as the table of rules, for each state.
    A model without a class in use shows "No classes yet" and fits no value.
25. Compare: a TH and a VN unit with the feature on are the same; on from 1.1.8 against Off is the same at 1.1.7 and different at
    1.1.8; a value missing for one market or class cannot be compared, nor can a model without a class in use; On against
    In part differs. Two units sold in TH and TW and on only in TH are the same; on only in TH against on only in TW is different;
    In part with different markets cannot be compared. A group that differs only in server features shows them. "Same in n of 37" does not change.
26. With 300 models of 4 classes and 4 features, a market, version or quick filter answers within 200 ms on the test machine on
    Function support and AC models, measured and written down.
    Measured 2026-12-28, production build, 308 models. Function support: market 78 to 114 ms, version 94 to 121 ms.
    AC models draws the first 40 rows, then the rest; "first" is when those are on screen, "last" is the whole list.
    (Measured this way since drawing everything at once took up to 374 ms.) Quick filters: first 96 to 110, last 101 to
    166 ms. Server feature: first 30 to 152, last up to 297 ms. Market, on a list already cut to about 104 rows: 28 to
    67 ms. Market cleared, 300 rows back at once: first 52 to 59, last 314 to 355 ms, so the whole list is over 200 ms.
    Measured again on the final code, 2026-12-28, production build, 308 models, 4,854 values, English 1280 and Thai 1440 px.
    Function support: market set or cleared, last 80 to 121 ms; version, first 40 to 64, last 174 to 181 ms. AC models:
    quick filters, last 73 to 166 ms; market set, last 85 to 128, cleared, first 111 to 140, last 205 to 276 ms; server
    feature, first 28 to 151, last 31 to 347 ms. The first rows are always within 200 ms; the last of 300 rows is not.
27. The pages beside pictures 1, 7, 7b, 7c and 8b in Thai and English at 1440 and 1280 px, with every difference listed.

### Both

28. No page, help text, key, empty state or message speaks of a test or run of a server feature, or of a difference between
    a test and the server. (Compare functions does compare the server values of units with each other.)

## Interpreted, tell the owner

1. Nothing about tests of server features is shown until round 8; the tab has no column "Seen in a test run".
2. Off and Not recorded mixed over the classes reads Not recorded, as the plan says, with the number of classes that are Off.
3. A feature that starts later than the chosen version reads "Off, on from 1.1.8", not only "Off" (plan acceptance 20), because
   Off alone means that somebody switched it off. A mix says for how many classes; Compare says it too.
4. Two start versions read "From 1.1.7, some 1.1.8" as in the pictures; the plan says "from 1.1.7 or 1.1.8".
5. Removing a market value makes the market follow all markets again. The plan's words "goes back to Not recorded" hold only when
   there is no value for all markets.
6. "TH only" is used only when no class is on in the other markets; else the text is "Some markets" and the detail has the rest.
7. Set all classes and several models change the value for all markets and keep the market exceptions.
8. The field `note` of the plan is not built. The reason is always optional, also for Off and for retiring a feature.
9. The start version must be chosen; "Every version" is a choice of its own.
10. The server team cannot add an app version; a lead, manager or admin does.
11. The four starting features come with the migration, so real installations have them. They have no history row.
12. Deleting an unused class or model deletes its server values too; the history stays.
13. A used version cannot be deleted because of a server value; it can be retired, renamed or lose its release date.
14. Features have no order buttons; a new one goes to the end.
15. The Thai app shows the English name with the Thai one (plan 9.3), and in the column headings of Function support, where there
    is room for one name, the English one, as for functions. Thai pictures 6, 6b, 7, 7b, 7c and 8b show only the Thai one.
16. The history quick views of picture 12 come in this round, without Result decisions. They count changes, not saves, and need not
    add up to All.
17. The Excel export of Function support stays without server columns.
18. On AC models a feature that is on for a part of the classes counts as on, and Off is always counted; picture 1 leaves out one
    Off.
19. "Set server feature" for several models is not drawn; it is built like the panel "Set app support".
20. Compare starts with the next version that is not released, as in picture 8b. Two units that are both on in part are compared
    market by market when they have the same markets; else they cannot be compared.
21. The server team sees only its own tab of Manage lists and has no button for it on AC models.
22. Server columns have no value filter and no sort, and their counts on AC models are over all markets of a model, also with a
    market filter on.
23. `GET /catalog/server-support` takes no market or version; the shared rules work them out for every page.
24. The key says "a value is missing for at least one class" for Not recorded; picture 7 says that nobody entered it.
25. The pill "TH only" stays short as drawn; what the other markets are (Off or Not recorded) stands beside it or in the full
    text.
26. A start version that was skipped counts as live when a later version is released.
27. The link "Compare the 4 units with SW-4121" of picture 7c is not built.
28. Leads, managers and admins see the same pencils and head line on Function support as the server team; picture 7 shows a lead
    without them.
29. The page opens at the first functions, also for the server team; the view menu has "Go to server columns".
30. The history and the foot of the tab name the sizes, not "all classes" as in picture 6 and plan 3.7, because a later class would
    make it untrue.
31. A save from the web has one feature and one reason; picture 12 draws several features in one entry.
32. The Thai words marked * are proposed; no picture has them.
33. The App version filter of Function support and the read only panel have no picture. At most 5,000 changes in one save is a
    proposal. A model without markets is worked out as if it had one market.
