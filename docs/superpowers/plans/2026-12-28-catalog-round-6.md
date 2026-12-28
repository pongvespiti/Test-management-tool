# Product catalog, round 6: Server features

**Draft, 2026-12-28. Not approved yet.** Contract for round 6 of `2026-12-21-model-catalog.md` (sections 3.4, 3.5, 3.7,
4.3, 5, 6, 9, 11, 12, 13; acceptance 20, 22, 23, 27, 29 to 31; ADR-011). Where this file is more exact, it wins.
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

| Left out                                                                                                                  | Where it is drawn or planned | Comes in |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------- |
| The table `catalog_server_checks`, its routes and `GET /catalog/differences`                                              | plan 3.4, 6                  | 8        |
| The whole column "Seen in a test run" with "No test yet" and "Works, RUN-n". The tab has four columns until then          | 6                            | 8        |
| "Test differs from server": pill, sentence in the panel, quick view, filter, "Differs" in a matrix cell, its words in key | 6, 7, 7b, 7c                 | 8        |
| The warning count on the tab, "Differs from server" in Needs attention and in Work to do                                  | 1, 6                         | 8        |
| "Used in n test runs" in the head of the model, and the menu Model data approvals                                         | 6, 7                         | 7        |
| The switch Spec / Test result, Tested before, the history quick view Result decisions                                     | 8b, 12                       | 8        |
| A suggestion that uses server features                                                                                    | plan 4.5, line 9             | 9        |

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
- **Live** = on in every version, or from a version that is released (`releasedOn`). A start version that is not released
  is never shown as live, whatever its planned date.

### Whole model

Taken over the classes in use and the markets of the model, or those markets of the filter that the model has. The first
line that fits:

| Order | Shown                          | When                                                                                                    |
| ----- | ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 0     | "No classes yet"               | The model has no class in use                                                                           |
| 1     | **Some classes** (n of m)      | On in some market for at least one class, and one class at least is on in no market                     |
| 2     | **Some markets** (their names) | Every class is on somewhere, but not in every market. Named are the markets where **every** class is on |
| 3     | **On**                         | Every class in every market                                                                             |
| 4     | **Off**                        | Every class in every market is Off (with a chosen version: Off or not on yet)                           |
| 5     | **Not recorded**               | Everything else                                                                                         |

- Line 2 with no market where every class is on (class 25 only in TH, class 35 only in TW) reads "Some markets" without
  names; the column "Value of each class" has the detail.
- **Lines 1 and 2 never leave the rest open.** The short pill stays, but the detail column, the full sentence of a cell and
  the effect list say what the others are: "TW: Off" or "TW: Not recorded", "2 classes Off, 1 not recorded". So a missing
  value never looks like an Off.
- Line 5 also covers a mix of Off and nothing. The state stays Not recorded, but never alone: "Not recorded, Off for 1 of
  4 classes". The key says "Not recorded: a value is missing for at least one class". With a chosen version the same is
  said for classes that come later ("on from 1.1.8 for 1 of 4 classes").

### Words and looks

Start versions are those of the classes and markets that are on.

| Case                    | Words (English)                                                               | Look     |
| ----------------------- | ----------------------------------------------------------------------------- | -------- |
| all live, one version   | "From 1.1.7"; every version: "On"                                             | green    |
| none live, one version  | "Will be on in 1.1.8"                                                         | blue     |
| two start versions      | "From 1.1.7, some 1.1.8"; none live: "Will be on in 1.1.8, some 1.1.9"        | as below |
| three or more           | "From 1.1.6 to 1.1.8"; none live: "Will be on in 1.1.8 to 1.1.10"             | as below |
| every version and 1.1.8 | "On, some from 1.1.8"                                                         | as below |
| some classes            | "7 of 8 classes from 1.1.7, some 1.1.8"; none live: "2 of 4 classes in 1.1.8" | as below |
| some markets            | "TH only, from 1.1.7"; none live: "TH only, in 1.1.8"                         | as below |
| Off, Not recorded       | "Off", "Not recorded"                                                         | grey     |

- As below: blue when any start version in it is not released, green when the feature is live in every class and market,
  neutral when it is live only in part. The words always say it; colour never does alone. The hidden text adds "1.1.8 is
  not released yet".
- In a matrix cell a value for a part of the classes is always neutral, as in picture 7; on the tab it is blue when a start
  version is not released, as in picture 6b.
- With a chosen version: "On in 1.1.8" (green when that version is released, else blue), "2 of 4 classes in 1.1.8", "TH
  only, in 1.1.8", "Off", "Off, on from 1.1.8".
- The Thai words are those of pictures 6, 6b, 7 and 14.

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
  models"). Without this the foreign key would answer with a 500.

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

| Route                                                                                                                                                                           | Right              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `GET /catalog/server-features`: in order, retired ones included, each with `modelCount` (models in use with a value), `deletable`, `updatedAt`                                  | read               |
| `GET /catalog/server-support`: the features in use, and for each model in use or not its stored values (`classId`, `featureId`, `market`, `enabled`, version, `updatedAt`, who) | read               |
| `POST /catalog/server-features` (`name`, `nameTh`), `PATCH .../:id` (those, `updatedAt`), `DELETE .../:id`                                                                      | editServerFeatures |
| `POST /catalog/server-features/:id/retire` (`reason`, optional), `.../restore`                                                                                                  | editServerFeatures |
| `PUT /catalog/server-enablements` (`changes`, `reason`, optional)                                                                                                               | editServerFeatures |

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
  also when it was cleared (from the newest history row).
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
  lists ("History of this list").
- On the History tab the rows of one save are one entry "Server features" with the feature names, as in picture 12: "Show 5
  changes", and inside, rows with the same feature, market, before and after are joined and name their sizes ("Classes 25,
  35: Not recorded, now on from 1.1.8"). It never says "all classes", which cannot be proved later. `historySubject` learns
  both types; today it would say "Class".
- **Quick views** of picture 12 come now, because "See all n changes" needs a place to go: All, SW/EEPROM, App support, Server
  features, Spec, Market status. One with no entry is not shown. The view is in the address (`?tab=history&view=server`)
  and works with the class filter. The count of a view, and of the link, is the number of entries on that page.

### Web: tab Server features (pictures 6 and 15)

- `?tab=server`, between Status and History; `routes.catalogModel` learns it.
- **Banner** of picture 6, for people with `editServerFeatures` and without `edit`: "You can edit server features, and your
  changes need no approval. Everything else in Products is read only for you." with See all models.
- **Head:** "The app is now 1.1.7. 1.1.8 is planned for Jan 20, 2027." The first is the newest released version, the second the next version (Rules). A part without its version is left out. A planned date that has
  passed is shown as it is.
- **Show values for:** All markets or one market of the model, only when it has two or more. It is a view, kept in the address
  (`market`), and never changes what the panel edits.
- **Columns:** Feature, Whole model, Value of each class (equal classes joined: "25, 35: from 1.1.8", market exceptions under
  it), and Edit for editors only. No other column.
- **Foot:** the last change with feature, who and when, and "See all n changes". Nothing when there is none.
- States: loading, error with Try again, a model without classes ("Add a class first", no Edit), no feature in use (with
  Manage features for editors), a retired model (values, no Edit).
- Feature names use the component of `function-name.tsx`: English, with Thai beside it in the Thai app.

### Web: edit panel (picture 6b)

- One panel per model and feature, as a sheet. First line: "Off means somebody switched it off. Not recorded means nobody has
  entered a value."
- A line per class in use, for all markets (their names in the heading): On, Off, Not recorded, and with On the select From.
  A changed line says "Not saved yet".
- **Set for one market** adds a line "TW only" with On and Off, and Remove TW value. It offers the markets that have no line
  yet and is not there for a model with one market.
- **Set all n classes** sets the value for all markets of every class in the panel. Exceptions stay; the effect names them.
- **What will change when you save:** each changed value before and after, the whole model before and after, and what differs
  by market ("ACM35R: Off in TW."). It uses the functions of the server, so it cannot differ from the page after the save.
- Reason (optional, `maxReason`), "3 unsaved changes", Discard, Save (off without a change).
- **Draft:** kept in the browser per person, model and feature with the `updatedAt` seen, as `use-spec-edit.ts` does.
  Opening the panel again brings it back and says so. Discard and a save clear it. Closing or leaving with unsaved changes
  asks first (`use-close-guard`, `use-leave-guard`).
- **409:** nothing is lost. The panel names the values somebody else changed, with who and when, shows their value, and offers
  to keep mine or take theirs, as the spec editor does. When a class, feature, version or market went away meanwhile it says
  which and keeps the rest.
- Without the right there is no Edit on the tab.

### Web: Manage lists, tab Server features (picture 14)

- First tab of `manage-lists-dialog.tsx`: English name, Thai name ("No Thai name yet"), "Recorded in n models", Edit names,
  Retire or, when unused, Delete; the closed group Retired with Restore, and Delete for an unused one; Add feature; the history of the list. A feature that only retired models use says "Recorded in retired models only".
- The question before retiring is in the row, with an optional reason: "Retire Air card? 7 models have a value for it. Their
  values and history stay, but the feature leaves the pages and pick lists. You can restore it later."
- **Who sees which tab.** People with `edit` see the three tabs and open the dialog from AC models as today; it opens on Server
  features, and `?lists=functions` still opens Functions. People with only `editServerFeatures` get no button on AC models. For
  everybody with the right, "Manage features" on the tab and "Manage server features" on Function support open the dialog at
  Server features; the server team sees that tab only, also with a typed address.

## 6b. Function support, several models, AC models, Compare

### Function support (pictures 7, 7b, 7c)

- One table, two named column groups. "From server" follows the last function group; its line reads "since which app version",
  for editors "press a value to edit". The key gets one line "Server". Server columns have no App or Remote.
- They do not depend on the function group or the function search. The view menu can hide and pin them like functions. The
  heading menu offers hide and pin, but no value filter and no sort. "No columns" is shown only when neither kind is left.
- **Cell:** a short text with the look above. The full sentence, with the rest as in the rules, is its name.

  | State                                           | Short text                                  |
  | ----------------------------------------------- | ------------------------------------------- |
  | on everywhere: one version, two, three or more  | "1.1.7", "1.1.7, 1.1.8", "1.1.6 to 1.1.8"   |
  | on everywhere: every version, or mixed with one | "On", "On, 1.1.8"                           |
  | some classes                                    | "2/4"                                       |
  | some markets: one, two, more, none complete     | "TH", "TH, VN", "3 markets", "Some markets" |
  | Off, Not recorded (also mixed with Off)         | "Off", "Not recorded"                       |
  | a chosen version: on, not on yet                | "On", "Off until 1.1.8"                     |
  | no class in use                                 | "No classes"                                |

- Pressing a cell opens the panel of 6a for that model and feature, for readers as a read only view. The place, focus and
  scroll come back when it closes.
- **Keys:** columns, focus, open panel and the saved place are numbers of functions today, and a feature may have the same
  number. They become a text with a kind (`f12`, `s3`). A saved place of the old form is dropped. The grid stays one Tab stop.
- **Filters:** Market shows the server values of the picked markets the model has, with the line "The server columns show the
  values for TH and VN." A new filter App version (`app` in the address, versions not retired, none at first) changes only the
  server columns; a chip shows it. An id that does not exist is ignored.
- **Excel export:** the models are the same as on the screen, since no server value filters or sorts them. The file holds unit
  functions only, and the menu says so.

### One feature for several models

- The selection bar gets **Set server feature** for people with `editServerFeatures`; the server team gets no Edit spec there.
  The tick boxes are already there for everybody.
- A dialog: feature, value (On and From, Off, Not recorded), the effect per model (now, new, exceptions that stay), an optional
  reason, Save. It sets the value for all markets of every class in use of the ticked models, in one `PUT`.
- Retired models cannot be ticked. Models without classes are named and left out. Above `maxServerChanges` the button is off and
  says why. One stale value: nothing is saved, the dialog names it and keeps the input.

### AC models (picture 1)

- Column **Server features** before Gen, a count over the features in use. Each feature is in one place:

  | Counted as   | When (over all markets of the model)                                                            |
  | ------------ | ----------------------------------------------------------------------------------------------- |
  | on           | the whole model reads On, Some classes or Some markets, and it is live for at least one of them |
  | from 1.1.8   | the same, but nothing is live yet; the earliest start version is named                          |
  | off          | Off                                                                                             |
  | not recorded | Not recorded                                                                                    |

- Words: "2 of 4 on", "1 of 4 from 1.1.8", "1 of 4 off", "others not recorded"; one line for each that is not zero (one per version for "from"), and only
  "Not recorded" when nothing else is. The hidden text says which features, and that a part of the classes counts as on. No
  column when no feature is in use.
- Filter **Server feature**: one feature and one or more of On, Will be on, Off, Not recorded, by the same table; in the address
  and as a chip, in `filterCatalogModels`. The market filter does not change the counts.
- At 1280 px the table scrolls inside its card as in the picture; the model column stays in view.

### Compare functions (picture 8b)

- A last group **From server** for `?sw=` and `?models=`, with the select **App version**. At first the next version (Rules), else the newest released one; the choice is in the address (`app`). Without any version there is
  no select, and only values "on in every version" count as on.
- A column has one value per feature, a unit over its own markets, a model over its classes too. The first that fits: a
  value is missing for any class or market = Not recorded; on everywhere = On; on nowhere = Off (also not on yet); else
  **In part**. Market names are not compared: a TH unit and a VN unit with the feature on are the
  same.
- `different`: two known values differ. `unknown` ("Cannot be compared"): one is Not recorded, or two are In part. Else `same`. As in round 4, `different` wins over `unknown`.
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
   back.
5. TW Off with all markets On reads "TH only". Removing the TW value makes TW follow all markets again. A TH value alone also reads "TH only", and the detail, cell sentence and effect say "TW: Not recorded", not "TW: Off".
   The same holds for classes. An exception for a market the model does not have is refused; one left from a removed market counts nowhere and can be removed.
6. The roll-up gives the right line for: all on, one class off, one class without a value, classes on in different markets, all
   off, off and nothing mixed (says "Off for n of m classes"), no class in use, a retired class (not counted), one and three
   start versions, every version mixed with 1.1.8.
7. A new class turns On into "n of m classes". Retiring it turns it back; restoring it brings its values back.
8. Set all 8 classes writes 8 values with one operation id and keeps the exceptions. An unchanged value has no history row. The
   effect list equals the page after the save.
9. Two people change one value, also one that was Not recorded or was cleared: the second gets 409, keeps the draft, sees who and
   when, and can keep or take. A save with one stale or refused change of many saves nothing.
10. A version that only a server value uses: Delete gives 409 with the models, never 500; the list and the question before
    retiring say it. A retired one stays on its values and cannot be newly chosen. Retiring or deleting it, or the feature, at the
    same time as a save gives a clear answer.
11. A used feature cannot be deleted, also when only a retired model has a value; it can be retired and restored with its values.
    An unused one can be deleted. A taken name is refused in any letter case and names a retired one.
12. "Edit details" opened before a server save still saves, and an open import preview can still be confirmed.
13. One save is one history entry that names the features and, inside, sizes, market, before, after and reason. A later rename of
    a feature, size or version does not change it. No row reads "Class" by mistake. "See all n changes" opens a view with exactly n
    entries. The quick views keep their address, work with the class filter, and one without entries is not shown.
14. A reload brings the draft back; another person on the same browser does not see it. Close, Esc, link, reload and Back ask
    first.
15. Readers see the tab without Edit, Manage features or banner (picture 15). The banner shows only for the server team. The server
    team cannot reach Functions or Sizes in Manage lists, also with `?lists=functions`.
16. The user form, its Thai text and the help no longer say that the flag gives no rights.
17. "Show values for" changes only what the table shows, never the panel or what is saved. The head is right with no released
    version, with no next version, and with an old version that was never released (1.1.6 is not "planned" after 1.1.7).
18. Tab, panel, dialog and history beside pictures 6, 6b, 12, 14 and 15 in Thai and English at 1440 and 1280 px, with every
    difference listed. Every action works with the keyboard, and repeated buttons name their class or feature.

### 6b

19. The markets TH and VN list the models of either one, and the server columns show those markets only (plan 27).
20. A function and a feature with the same id do not open, focus, hide or pin each other. The grid is one Tab stop. Back returns to
    the cell.
21. A function group or search leaves the server columns. The filter App version changes only the server columns.
22. The Excel file has the models of the screen and no server column, and the menu says so.
23. Set server feature for five models, one with a stale value: nothing is saved. With all fresh: all classes are set, exceptions
    stay and were named before. The server team sees no Edit spec.
24. AC models: "2 of 4 on, 1 of 4 from 1.1.8" and the filter give the same models as the table of rules, for each state.
25. Compare: a TH and a VN unit with the feature on are the same; on from 1.1.8 against Off is the same at 1.1.7 and different at
    1.1.8; a value missing for one market or class cannot be compared; On against In part differs, two In part cannot be compared. A group that differs only in server features shows them. "Same in n of 37" does not change.
26. With 300 models of 4 classes and 4 features, a market, version or quick filter answers within 200 ms on the test machine on
    Function support and AC models, measured and written down.
27. The pages beside pictures 1, 7, 7b, 7c and 8b in Thai and English at 1440 and 1280 px, with every difference listed.

### Both

28. No page, help text, key, empty state or message speaks of a test, run or difference of a server feature.

## Interpreted, tell the owner

1. Nothing about tests of server features is shown until round 8; the tab has no column "Seen in a test run".
2. Off and Not recorded mixed over the classes reads Not recorded, as the plan says, with the number of classes that are Off.
3. A feature that starts later than the chosen version reads "Off, on from 1.1.8", not only "Off" (plan acceptance 20), because
   Off alone means that somebody switched it off.
4. Two start versions read "From 1.1.7, some 1.1.8" as in the pictures; the plan says "from 1.1.7 or 1.1.8".
5. Removing a market value makes the market follow all markets again. The plan's words "goes back to Not recorded" hold only when
   there is no value for all markets.
6. "Some markets" names only markets where every class is on.
7. Set all classes and several models change the value for all markets and keep the market exceptions.
8. The field `note` of the plan is not built. The reason is always optional, also for Off and for retiring a feature.
9. The start version must be chosen; "Every version" is a choice of its own.
10. The server team cannot add an app version; a lead, manager or admin does.
11. The four starting features come with the migration, so real installations have them. They have no history row.
12. Deleting an unused class or model deletes its server values too; the history stays.
13. A used version cannot be deleted because of a server value; it can be retired, renamed or lose its release date.
14. Features have no order buttons; a new one goes to the end.
15. The Thai app shows the English name with the Thai one (plan 9.3); Thai pictures 6 and 6b show only the Thai one.
16. The history quick views of picture 12 come in this round, without Result decisions.
17. The Excel export of Function support stays without server columns.
18. On AC models a feature that is on for a part of the classes counts as on, and Off is always counted; picture 1 leaves out one
    Off.
19. "Set server feature" for several models is not drawn; it is built like the app support of several models.
20. Compare starts with the next version that is not released, as in picture 8b. Two units that are both on in part cannot be
    compared.
21. The server team sees only its own tab of Manage lists and has no button for it on AC models.
22. Server columns have no value filter and no sort, and their counts on AC models are over all markets of a model, also with a
    market filter on.
23. `GET /catalog/server-support` takes no market or version; the shared rules work them out for every page.
24. The key says "a value is missing for at least one class" for Not recorded; picture 7 says that nobody entered it.
25. The pill "TH only" stays short as drawn; what the other markets are (Off or Not recorded) stands beside it or in the full
    text.
