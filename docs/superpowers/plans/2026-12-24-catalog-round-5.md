# Product catalog, round 5: App versions and the app support plan

Contract for round 5 of `2026-12-21-model-catalog.md` (sections 3.3, 4.2, 5, 6, 9, 11, 12, 13; acceptance 19, 29;
ADR-011 decisions 5 and 6). Where this file is more exact, it wins. Pictures:
`docs/mockups/approved-queue/product-catalog-v4.1/` 1, 4, 4b, 5, 12, and for the list of versions 4c
(`v41-4c-app-versions`, approved on 2026-12-24). Built on rounds 1 to 4; their rules for rights, locking,
history, retire and 409 stay.

After this round everybody can see which models the app supports and in which version the others are planned, a lead or
manager keeps that plan with a reason for every change, and a release can say which app version it tests.

The round ships in two pushed slices: **5a** (app versions, app support of a model, the tab "Status and app plan",
release link) and **5b** (the board App support plan, confirm after a release, several models at once, app support on AC
models, menu).

**Owner's answers (2026-12-24), worked into the text below:**

1. A changed planned release date of an existing version **needs a reason**, also when the version is released already.
   Adding a version, and a new released date, note or name alone, need none.
2. A **project manager** creates, edits and deletes releases like a lead, all fields. Testers keep the builds, and
   managers may work on them too.
3. The dialog App versions is approved as drawn in picture 4c.
4. When the planned version is out, the App support card shows its release date and no longer the target.

## Not in round 5 (do not show empty places for it)

- Test results (rounds 7 and 8): "25 of 37 functions confirmed", "To review 2" and "Test again 1" on the cards; the text
  **"Not tested yet"**, which would be false while TMT records no results at all; the footer note "Functions confirmed:
  via app, counted for the class with the most results."; the line "Test results" of the App support card; the sentence
  about results under "Now" in the change panel; the warning counts on the tabs of a model.
- Runs and approvals (round 7): "Used in 7 runs", the menu entry Model data approvals and its count, proposals and
  "Waiting for approval", "Correction proposed" and "Difference decided" in the history.
- Server (round 6): the tab Server features, the server column and the filter Server feature of AC models, server rows
  in the history.
- Needs attention: its column and quick view, and the block "Work to do" of the summary strip.
- Not built by rounds 1 to 4 and not added here: the filter "Function and path" of AC models, and the quick views of
  the History tab (picture 12).
- App version on Compare, on a server check and on Choose units to test (rounds 6, 7 and 9). A plan and a run show no
  app version yet.

## Data (two migrations after `20261226010000`: enum values first, then tables)

- `20261227000000_catalog_app_support_values`, only `ADD VALUE`: `catalog_entity_type` gets `app_version`,
  `app_support`; `catalog_action` gets `confirmed`.
- `20261227010000_catalog_app_support`:
  - new type `catalog_app_status` (`supported`, `planned`, `not_planned`);
  - `app_versions`: `name`, `sort_key` (unique), `target_on` (date, required), `released_on` (date, null), `note`,
    `retired_at`, audit columns;
  - `catalog_app_supports`: `model_id` (unique, `Cascade`, like the spec), `status`, `since_version_id` and
    `planned_version_id` (`Restrict`, both indexed), audit columns. One check: `supported` = only since, `planned` =
    only planned, `not_planned` = neither;
  - `releases.app_version_id` (null, `Restrict`, indexed).
- **No row = Not set.** Not set is not a status value and never counts as Not planned.
- The `note` of an app support that section 3.3 lists is **not** created: no picture has a field for it and the reason
  of each change is kept in the history.
- Both tables go into `packages/database/src/tables.ts`. Enums are mirrored in `packages/shared/src/enums.ts`.
- **Seed** (new file beside `seed-catalog-reviews.ts`, dates relative to today): versions 0.9 and 1.0 released, 1.1 and
  1.2 not yet; demo models of every status, two Not set, one still planned for 1.0; demo history with
  reasons. As now, a catalog that holds data already is left alone. `seed.ts` creates the releases before
  `seedCatalog` runs, so the demo release `v1.0` is linked to 1.0 afterwards, and only when 1.0 exists; `v1.1` is left
  unlinked, so the proposal can be seen.

## Rules (pure functions in `packages/shared/src/logic/catalog/`, each with tests)

### Version name, `sort_key`, order

There is no version compare in `packages/shared` today (only `Intl.Collator` with `numeric` for codes and markets), so
`app-versions.ts` is new and is the only place that reads a version name.

- A name is trimmed, one leading `v` or `V` is dropped, and the rest must be 1 to 4 numbers of 1 to 4 digits with dots:
  `1.1.8`. It is stored like that.
- `sort_key` is always four parts of four digits, missing parts zero: `0001.0001.0008.0000`. All keys have one length,
  so text order is version order whatever the collation. Lists are ordered by it, with one shared `compareAppVersions`.
- `1.1.08` and `1.1.8` are the same version, and so are `1.1` and `1.1.0`: the second one is refused with 409
  `CATALOG_VERSION_TAKEN` (details `id`, `name`, `retired`), which names the one that exists; when that one is retired
  the message says to restore it instead. `1.1.10` comes after `1.1.9`.
- `1.1.7(2.0.0)` is the name of a **build**. It is refused; the message says to type the app version, `1.1.7`.
- Anything else (`FW 2.4.0`, `1.2.0-beta`, `next`) is refused with "Use numbers with dots, for example 1.1.8". So no
  stored version lacks a key.
- **Rename** writes the name and the key and so may move the column. Models and releases point at the id, so they
  follow. A key that **another** version has: 409 as above; `1.1` to `1.1.0` on the same version is allowed. History
  rows keep the name of their time.

### Released, retired, deleted

- **Released** = `released_on` is filled. A date later than `latestCalendarDate` (today anywhere on earth) is refused,
  so "released" never depends on the clock; a date to come is `target_on`, the planned release, which every version has.
  Both dates from `minStartDate` on; `target_on` may be past (a late version).
- Filling in `released_on` changes no model. Models planned for the version stay planned until somebody confirms them.
- **Clearing** `released_on` is refused while a model is supported since the version, retired models included: 409
  `CATALOG_VERSION_SUPPORTED` with the model codes. Changing the date is allowed. With only planned models it is allowed
  and the column shows the target again.
- **Choices of a new plan:** Planned for = versions not released and not retired. Supported since = versions released
  and not retired. A value the model has already may stay. One exception: confirming `planned V` to `supported since V`
  also works when V is retired.
- **Retire** is always allowed. Models planned for the version keep their plan: its column stays on the board, marked
  Retired, until they are moved (also a retired model that is restored later). The question before retiring names the
  models in use that are planned for it.
- **A retired version is not edited:** `PATCH` answers 422 `CATALOG_VERSION_RETIRED`; restore it first. So a version
  that was retired before it was released is restored to be marked as released.
- **Delete** only when nothing uses it: no model since or planned (retired models included) and no release. Otherwise
  409 `CATALOG_IN_USE`; releases are given as a count only, because the person may not be a member of those projects. An
  unused retired version can be deleted too. The 409 has `models` (`id`, `code`, `retired`) and `releases` (a number)
  beside the `count` of today's in-use details.
- **A new planned date needs a reason.** `appVersionEditNeedsReason(currentTargetOn, nextTargetOn)` in shared decides it
  for the API and the editor: only a `target_on` that is sent and differs. Without one: 422 `CATALOG_REASON_REQUIRED`,
  "A new planned release date needs a reason", and nothing of the edit is saved.
- The list counts models in use, the refusals above also count retired models. So a refusal names each model and marks
  the retired ones ("ACU\*\*X, retired"). A retired model is restored before its app support can be changed.
- **Deleting a model** is not stopped by app support (as with its spec): `assertModelUnused` stays, the app support row
  goes with the model by the cascade, no `app_support` history row is written, and the earlier ones stay with the copied
  code.

### A change of app support

One function `appSupportChange(before, after)` gives the kind of a change and whether it needs a reason. API, panel and
effect list all use it; the request never says what kind it is.

| Kind         | From, to                                                        | Reason   | Action stored | Words in the history                                         |
| ------------ | --------------------------------------------------------------- | -------- | ------------- | ------------------------------------------------------------ |
| unchanged    | same status and version                                         | none     | no row        |                                                              |
| first set    | Not set to any status                                           | optional | `created`     | First plan or Planned for W; Set to Supported or Not planned |
| confirm      | planned V to supported since V                                  | optional | `confirmed`   | Support confirmed                                            |
| moved        | planned V to planned W                                          | required | `updated`     | Moved earlier or Moved later (by the keys)                   |
| new plan     | Not planned or Supported to planned                             | required | `updated`     | First plan, or Planned for W                                 |
| plan dropped | planned to Not planned, or to supported since another version   | required | `updated`     | Plan changed                                                 |
| correction   | Supported or Not planned to Not planned or to another Supported | required | `updated`     | Status corrected                                             |
| cleared      | any status to Not set                                           | required | `deleted`     | Cleared to Not set                                           |

- **First plan** (pictures 4b and 5) is the oldest row of a model that plans a version, whether it came from Not set or
  from Not planned. Every later row that plans a version and is not a move (from Not set after a clear, from Not planned
  or from Supported) reads "Planned for 1.1.8". The words are read from the model's history; only the reason rule
  depends on the kind.
- **Moved earlier or later** compares the version keys of the row. The panel's "70 days later: Jan 20, 2027 becomes Mar
  31, 2027" compares the planned release dates of the two versions (equal: "Same target date, Mar 31, 2027"). Dates that
  are out of version order are shown as they are.
- Reason at most `maxReason`. Several models in one save share it; if one of them needs it, the save needs it.
- Markets, market status and the classes do not matter: app support is one value per model (section 4.2).
- A retired model cannot be changed (`CATALOG_MODEL_RETIRED`). The Excel import never sets app support.

## 5a. Versions, the app support of a model, the release link

### API

| Route                                                                                                                                                                                                                              | Right            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `GET /app-versions`: by `sort_key`, retired ones included, each with `supportedModels` and `plannedModels` (models in use), `releases` and `used` (anything at all uses it)                                                        | read             |
| `POST /app-versions` (`name`, `targetOn`, `releasedOn`, `note`)                                                                                                                                                                    | edit             |
| `PATCH /app-versions/:id` (those, `updatedAt`, `reason`: required with a new `targetOn`), `DELETE`, `POST .../retire`, `.../restore`                                                                                               | edit             |
| `GET /catalog/models`, `GET /catalog/models/:id`: each model also has `appSupport` (`status`, `updatedAt`, `version` with `id`, `name`, `targetOn`, `releasedOn`, `retired`; no version for Not planned), the whole null = Not set | read             |
| `PUT /catalog/app-support` (`models: [{ modelId, updatedAt }]`, `status` or `not_set`, `versionId`, `reason`); answers with the named models as `GET /catalog/models` gives them                                                   | edit             |
| the release routes take `appVersionId`; `ReleaseDTO` has `appVersionId`                                                                                                                                                            | `manageReleases` |

- The `GET /catalog/app-support` of section 6 is not built: the model list carries the same data.
- **One save, one target**, for one model or many (change, confirm, confirm all, several ticked). At most
  `maxAppSupportModels` (500), each model once. A version note has at most `maxRemark`, a name `maxVersionName` (20).
- `versionId` is required for `supported` and `planned` and refused for the others (the schema).
- **All or nothing.** `updatedAt` is that of the **app support row** the person saw, null when they saw Not set, so two
  people who set the same model for the first time also conflict. One stale model: 409 `CATALOG_CHANGED`, with a detail
  list of each stale model (`modelId`, `code`, who and when, from its newest history row, also after it was cleared),
  and nothing is saved. An app support save does **not** touch the `updatedAt` of the model, so an open "Edit details"
  does not get a 409 from it.
- **Order of checks**, under the locks: a model that is gone (404), an unknown version (422 `BAD_APP_VERSION`), stale
  models (409), a retired model (422 `CATALOG_MODEL_RETIRED`), then, only for the models that would change, the version
  (422 `CATALOG_VERSION_RETIRED`, never for confirming `planned V` to `supported since V`; `CATALOG_VERSION_RELEASED`,
  planned for a released one; `CATALOG_VERSION_NOT_RELEASED`, supported since one that is not) and the reason (422
  `CATALOG_REASON_REQUIRED`).
- The version routes: an unknown id in the path is 404 `CATALOG_VERSION_NOT_FOUND`; `PATCH` with an old `updatedAt` is
  409 `CATALOG_CHANGED`; clearing the release date of a used version is 409 `CATALOG_VERSION_SUPPORTED` (details
  `models`: `id`, `code`, `retired`). Order of checks of a `PATCH`: 404, stale, retired, name taken, clearing the release
  date, and last the missing reason. Codes the web acts on go into `CATALOG_ERRORS` of `@tmt/shared`.
- **Confirm sends the models the person saw.** The server never adds "all models planned for V", so a model that was
  planned for V meanwhile is never confirmed silently; it stays in the column.
- A model already at the target is checked for `updatedAt` and then left alone: no write, no history row.
- **Locks.** A new advisory lock `lockAppVersions`, taken after functions and before models in the documented order, for
  every version write, every app support write and every release write that sends a version. So a version cannot be
  retired, deleted or un-released while somebody picks it. App support then locks the model rows by id.
- **Release:** in `PATCH` a missing `appVersionId` leaves it, null clears it. A version that does not exist: 422
  `BAD_APP_VERSION`. A retired one cannot be newly chosen (422 `CATALOG_VERSION_RETIRED`); one already linked stays. It
  need not be released. The mapper copies the column into `ReleaseDTO`; no join to the version is needed.

### History

- One `operation_id` per save. **Model rows** (`entity_type` app_support, `entity_id` = the model id, with `model_id`
  and the copied code): `before` and `after` hold the status and `appVersion` (`id`, `name`, `sortKey` **at that time**;
  not the keys `name` or `version`), null = Not set. "Moved earlier" or "later" is read from those copies, so a later
  rename rewrites nothing.
- **Version rows** (`app_version`, `model_id` null): created, updated (one row per changed value: name, target date,
  release date, note), retired, restored, deleted, with the reason of the edit when one was given (on each row of that
  edit). Every version row also has the key `versionName` in `before` and `after`, outside the value list of the history
  (`name` there means "English name"), so a row that only changed a date still says which version it was, also after it
  was deleted. A rename is the one row where the two differ (old, new) and reads "Renamed". The other keys are
  `targetOn`, `releasedOn` and `note`. A changed `target_on` is therefore in the history of the version and **not** in
  the history of each model planned for it (section 3.7). The model tab shows the target of today.
- `loadCatalogRevision` and `loadLastCatalogChange` leave out `app_version` and `app_support`: an import never touches
  them, so a change of the plan must not turn an open import preview into a 409.

### Web

- **Words.** The Thai texts are those of the approved pictures. `labels.ts` already has `Planned` (วางแผนไว้) and
  `common.ts` has `Not set` (ยังไม่ตั้ง) for other things, so these keys get a context, as `Status|model` does.

  | English                             | Thai                                |
  | ----------------------------------- | ----------------------------------- |
  | App support / App support plan      | รองรับในแอป / แผนรองรับในแอป        |
  | App versions                        | เวอร์ชันของแอป                      |
  | Supported / Planned (counts, views) | รองรับแล้ว / มีแผน                  |
  | Not planned / Not set               | ไม่อยู่ในแผน / ยังไม่ระบุ           |
  | Planned for 1.1.8                   | มีแผนรองรับใน 1.1.8                 |
  | Supported since 1.1.7 / Since 1.1.7 | รองรับตั้งแต่ 1.1.7 / ตั้งแต่ 1.1.7 |
  | Target / Released                   | กำหนดออก / ออกแล้ว                  |
  | 1.1.8 is out, confirm support       | 1.1.8 ออกแล้ว รอยืนยัน              |
  | Change plan / Choose version        | เปลี่ยนแผน / เลือกเวอร์ชัน          |
  | Confirm support                     | ยืนยันว่ารองรับแล้ว                 |
  | First plan                          | แผนแรก                              |
  | Moved earlier / Moved later         | เลื่อนให้เร็วขึ้น / เลื่อนออกไป     |

- **Dialog "App versions"** (picture 4c; section 9.1 asked for one): newest first; Version, Planned release,
  Released, Models planned, Supported since, Note; Mark as released (opens the editor at Released on), Edit, Retire or
  Restore, and Delete in place of Retire on an unused version; the editor in the row; Add version below (Version and
  Planned release required, Note); History of this list; retired ones in a closed group, with Restore, and Delete when
  unused.
  - A new planned date says what it does before saving ("14 days later than Jan 20, 2027. The new date moves all 4
    models planned for 1.1.8.") and that none becomes Supported by itself. Reason is
    marked required as soon as the planned date differs, and Save stays off without one; for any other change it is
    optional.
  - The question before Retire names the planned models. A refusal names the models, and releases as a count.
  - Viewers see the list and its history without any action. In 5a it opens from the App support card, and for
    people who may add a version also from the Change plan panel and the release form when there is no version to
    choose; in 5b also from the button of the board.
  - With something typed, closing, Esc, Cancel, a link, reload and Back ask first (`hooks/use-close-guard.ts`). The
    editor keeps the `updatedAt` of the version as it was opened.
- **Tab "Status and app plan"** (picture 5) replaces the label "Status"; the address stays `?tab=status`, so links keep
  working. Market status card as now, and:
  - card **App support**: "Planned for 1.1.8", "Supported since 1.1.7", "Not planned" or "Not set"; for a plan the
    target date with "in 30 days", "today" or "30 days ago"; once the version is out, "1.1.8 is out, confirm support"
    with the **release date** in place of the target, so a version released early no longer reads as days ahead;
    Applies to: the whole model, all n classes; for editors Change plan (Choose version when Not set), and Confirm
    support when the planned version is out.
  - **Timeline by app version**: one run of versions, from the oldest to the newest of these: the versions that the
    model's history or plan names, the two newest released ones and the lowest one not released (retired ones are not
    counted for the last two, and stand in the run only when named). Evenly spaced in version order, scrolling inside
    the card; each says Released or Target with the date. Today stands right after the last released version of the run,
    before the first when none is released.
    - Look 1, the colour bar (owner, 2026-12-24; `docs/mockups/drafts/app-timeline/`): names and dates above one bar over
      all versions, the changes below it. Every colour has its words, and an icon when supported or planned:
      - Planned: grey "Not supported in the app yet", then blue with a calendar "Plan: supported from 1.1.8". It stays
        blue when the version is out, until the support is confirmed.
      - Supported: grey "Not supported before 1.1.7", then green with a check "Supported from 1.1.7".
      - Not planned and Not set: one grey bar with those words. With no version at all the card is left out.
      - The line of Today reaches into the bar only where two colours meet, else it ends above it, so it never cuts
        through words. The words stay in sight while a long run is scrolled.
    - A change that set a version has its number, kind and date under that version (several stack), the newest in bold,
      and "The numbers match the table below." A version is found by its id and shown with its name of today. A deleted
      version is not on the timeline; its row keeps its number and old name in the table.
  - **Table of changes**, newest first: what (from, to), reason, date and person. A row that sets a version has a
    number, counted from the oldest. Without a row it says so.
- A retired model shows its app support without Change plan and Confirm support.
- The model header gets the app support pill. One component draws it everywhere, with five faces: Supported since,
  Planned for, "1.1.8 is out, confirm support" (planned and released), Not planned, Not set. Tones in `lib/status.ts`,
  always with icon and words. History rows never use the "is out" face.
- **Change plan panel** (picture 4b, a side sheet, shared with 5b): "Now"; New plan, a select of Planned for each open
  version, Supported since each released one that is not retired (and the model's own planned version once released,
  retired or not), Not planned, and Not set when there is a value; the days line of a move; "This model missed 1.1.8"
  when the planned version is out; Reason, marked required when the rule says so; the last three changes and "See all
  n"; a button that says what it does ("Move to 1.1.9"), off until there is a change and a needed reason.
  - With no version to choose it says so and opens App versions; also when the only one is the version the model has.
  - With something typed, closing, Esc, Cancel, a link, reload and Back ask first (`hooks/use-close-guard.ts`).
  - It keeps the values and `updatedAt` it showed when it opened; a refresh in the background does not replace them, so
    another person's save is met with a 409 and never overwritten.
  - 409: who and when, the typed values stay, "Show the new value" and "Apply mine again". A 422 about the version or
    the model (released, retired meanwhile): the message, the lists are loaded again, the reason stays, the choice stays
    only when it is still offered.
- The Confirm support question names the model and has no reason field.
- **History tab:** app support rows read "App support" with the words of the table above, pills before and after and the
  reason. `historySubject` falls back to "Class" today, so it must learn the two new entity types, and `ListHistory`
  must take `app_version`.
- **Release form:** a select "App version" (None, then the versions not retired, plus the linked one, marked when
  retired), disabled until the list is there; with no version to choose a line says so and,
  for a person who may add one, opens App versions; the typed release stays. With something typed, closing, Esc,
  Cancel, a link, reload and Back ask first (`hooks/use-close-guard.ts`). Releases have
  no `updatedAt`, so the form sends `appVersionId` **only when the select was changed**. When the select is empty and
  the **whole** release name is a version name with the same key as an offered version (`v1.1` = 1.1; no number is taken
  out of a longer text, and `1.1.7(2.0.0)` matches nothing), a line reads "1.1 has this name." with the button **Use
  1.1**. Nothing is preselected: a person presses it and saves.
- New service `services/app-versions.ts`; saves invalidate the catalog models, the history, the versions and the
  releases.

## 5b. Board, confirm, several models, AC models

### The board (`/catalog/app-support`, pictures 4 and 4b)

- Data: `GET /catalog/models` and `GET /app-versions`; grouping is a pure function in shared. Retired models are left
  out of the board and its counts.
- **Columns**, in this order: **Supported** (all released versions folded); one column per version that is not released
  and not retired, empty ones too, and per released or retired version that still has planned models, in version order;
  **Not planned**; **Not set**, pinned at the right so it stays in view. Every model in use stands in exactly one
  column. Which columns there are is decided from all models in use, never from what a search or filter leaves.
- Supported subtitle: "From 1.1.4 to 1.1.7", the lowest and highest since version of all models in the column (those
  behind "Show all" too), "From 1.1.7" when there is one, nothing when it is empty.
- Version column head: "Target Jan 20, 2027", "Released today, Jan 20, 2027" or "Released Jan 20, 2027"; Retired.
- **Card:** model code (link), market status, markets; "Since 1.1.7" in Supported, where Change plan is in the card
  menu; elsewhere the button Change plan, Choose version in Not set. Viewers get no button, menu or tick box.
- Supported shows `boardCardsShown` cards (4), newest version first and then by code, and "Show all 26". The other
  columns show all, by code. Columns have a fixed width and the board scrolls inside itself; the page does not.
- Search (model or class code), quick views All, Supported, Planned, Not planned, Not set with counts, filters Market,
  Market status and Gen, all in the address. Search and filters change the cards and every count, "Show all" included,
  as on AC models; a quick view does not change the other counts. Planned also counts models whose version is out. A
  quick view shows only its columns.
- Loading, error, no models and nothing found as on AC models.

### Confirm after a release (picture 4b)

- A released version with planned models has a card on top: "Version is out. Confirm that the app supports these 2
  models. 2 of 4 are confirmed." 4 = models supported since it plus models still planned for it.
- **Confirm all 2** and **Confirm support** on a card open a question that names the model codes; yes sends exactly
  those models with their `updatedAt`. With a search or filter on, Confirm all covers only the cards shown, and its
  number and "these 2 models" say so; "2 of 4" always counts all. The question has no reason field. Above
  `maxAppSupportModels` it is off and says why; a filter narrows the column.
- A model that missed the version is moved with Change plan, with a reason. When none is left the column goes.
- After a 409 the question lists what changed, nothing is saved, and the board is loaded again.

### Several models at once

- Tick boxes on the cards and in each column head (the cards shown there), for editors. The bar of picture 16d: "3
  models selected, 1 not shown", **Set app support**, Clear selection. A model keeps its tick while a filter hides it,
  and the ticks are kept per user in `sessionStorage` under a key of the board, as on Function support. "Not shown"
  counts ticked cards hidden by a search, filter, quick view or "Show all"; a model that is gone or retired does not
  count.
- **Function support** gets the same button, for editors, in its selection bar (section 9.1). Its matrix has no app
  support: the panel reads `GET /catalog/models` when it opens, and the effect list shows and sends those values and
  their `updatedAt`.
- The panel is the change panel for several: choose one New plan, then **see the effect before saving**: each model with
  Now and New and its kind in words; unchanged ones in a closed line with their count; a line says why a reason is
  needed. The button reads "Save 3 changes" and is off when nothing changes. Above `maxAppSupportModels` the bar button
  is off and says why.

### AC models and menu

- A column **App support** (the pill) after Market status, and a filter **App support** (Supported, Planned, Not
  planned, Not set; several), in the address as `app`. It joins `filterCatalogModels` in shared.
- **Summary strip** of picture 1, promised for this round by rounds 2 and 3, with two blocks: "App support, models"
  (four counts; a press sets the filter) and "SW/EEPROM IDs, n classes" (classes in use: with all 4, with some, with
  none; the last two open the view IDs missing, which lists models). Counts are of all models in use, whatever the
  filters.
- Menu Products: **App support plan** between Function support and Compare SW/EEPROM; the route joins the `except` list
  of AC models in `nav-config.ts`.

## Options, help, docs

- `GET /options`: `values.catalogAppStatuses` (the three statuses; the choice Not set of a filter or of New plan is one
  shared constant, not a status); in `limits.catalog` also `maxVersionName`, `maxAppSupportModels`,
  `boardCardsShown` (all in `CATALOG_LIMITS`). The versions are data and come from `GET /app-versions`.
- Every new route in `modules/openapi/route-docs.ts`, with its error codes on the controller.
- Help: new page `catalog-app-support`; `catalog-model`, `catalog`, `catalog-functions` and `releases` updated. All new
  texts in English and Thai.
- With each slice: `docs/architecture.md`, the manuals (section 13), `packages/database/CLAUDE.md`, the migration list
  in the root `CLAUDE.md`, `PENDING.md`.

## Rights

| Action                                    | Admin | Lead or manager of any project | Tester, developer, viewer, server team | Technician |
| ----------------------------------------- | ----- | ------------------------------ | -------------------------------------- | ---------- |
| See versions, app support, board, history | yes   | yes                            | yes                                    | 403        |
| Add and change versions and app support   | yes   | yes                            | 403                                    | 403        |

Releases and builds belong to a project, so there the role **in that project** counts. All fields of a release follow
one right, its app version included:

| Action                                            | Admin | Lead | Manager | Tester | Developer, viewer | Not a member | Technician |
| ------------------------------------------------- | ----- | ---- | ------- | ------ | ----------------- | ------------ | ---------- |
| Create, edit, delete a release (`manageReleases`) | yes   | yes  | yes     | 403    | 403               | 404          | 403        |
| Create, edit, delete a build (`manageBuilds`)     | yes   | yes  | yes     | yes    | 403               | 404          | 403        |
| Reminder: a release ends soon or is past its end  | no    | yes  | yes     | no     | no                | no           | no         |

- "Not a member" includes the server team, and leads and managers of other projects, who may still edit versions and app
  support. An admin gets the reminder only as a lead or manager of the project.
- A manager ranks below a tester, so both rights are exact role sets (`ROLE_SETS` of `packages/shared`), never a lowest
  role. The guard, `can()` of the web and the receivers of the reminder read that one matrix; messages and the 403 text
  of the API reference name all roles of the set (`requiredRoleText`).

e2e uses the account lists of `catalog.e2e-spec.ts` (with the lead of an archived project, an account with no project
and the server team) on every new route, and every project role on the release and build routes: a lead of another project
changes app support and gets 404 on the release.

## Acceptance

### 5a

1. `1.1.08` after `1.1.8`, and `1.1.0` after `1.1`, are refused and name the existing one, saying so when it is retired;
   `1.1.7(2.0.0)` and `FW 2.4.0` are refused; `1.1.10` sorts after `1.1.9`. A rename keeps every link; `1.1` to `1.1.0`
   on the same version is allowed.
2. A release date in the future is refused. Filling in a release date makes nothing Supported.
3. Supported since a version that is not released, and Planned for a released or retired one, are refused.
4. Clearing the release date of a version with supported models is refused and names them, retired ones marked; without
   them it works.
5. No list offers a retired version for a new plan, and editing it is refused until it is restored. A used version
   cannot be deleted, also when only a release or a retired model uses it; an unused retired one can.
6. A model can be Current and Planned for 1.1 at once. Moving it without a reason is refused; with one the history shows
   who, when, from, to and why. First set and confirm work without a reason; every other change needs one. Not planned
   to Planned for 1.1 needs a reason and reads First plan; Not set to Not planned reads Set to Not planned.
7. Two people change one model, also one that was Not set: the second gets 409, keeps what they typed and can apply it.
   This also holds when the second one's list was refreshed while the panel was open.
8. A save of five models with one stale or one refused changes none of them (API).
9. All rows of one save have one operation id; an unchanged model has no row. A changed target date is one row of the
   version and none of a model. "Edit details" opened before an app support save still saves.
10. An open import preview can still be confirmed after a change of app support or of a version.
11. A version that a model's history names is deleted: the table keeps its old name and number, the timeline leaves it
    out, and the version's own history still says which version each row was.
12. A release named `v1.1` offers Use 1.1 and saves nothing by itself. Saving only its description leaves the version as
    it is, also one that another person set while the form was open. A manager sets it like a lead; a tester gets 403.
13. A version that is released or retired while the panel is open gives a message, keeps the reason and saves nothing.
14. Leaving the panel or the version editor with typed values asks first: close, Esc, Cancel, link, reload and Back.
15. Every row of the rights table, on the API, for every new route; viewers see no edit control.
16. The model tab and history rows beside pictures 5 and 12, the panel beside 4b and the dialog beside 4c, in
    Thai and English at 1440 and 1280 px; every action works with the keyboard.

### 5b

17. A rename moves the column. A retired version with planned models keeps its column; moving the last one removes it.
18. Confirm all with two cards, while a third model was just planned for the version: two are confirmed, the third
    stays.
19. The columns of the board add up to All, and the quick views Supported, Planned, Not planned and Not set too, also
    with a search on. Not set stays in view at 1280 px.
20. The effect list shows each model Now and New before anything is saved, and asks for a reason exactly when one of
    them needs it. Leaving it with typed values asks first.
21. With no search or filter on the board, the filter App support and the strip give the same numbers as its quick
    views.
22. Viewers see no tick box, button or menu on the board.
23. The board and AC models beside pictures 1, 4 and 4b in Thai and English at 1440 and 1280 px; every action works
    with the keyboard and every repeated button names its model; with 300 models a filter or quick view answers within
    200 ms on the test machine, measured and written down.

    **Measured 2026-12-28** (production build, real API, Chromium, 300 models, from the click to the frame that shows the
    new cards or rows, 1280x720 and 1440x900, the slower of the two): board quick view median 73 ms, max 95 ms; board
    filter Gen or Market median 69 ms, max 80 ms; with every card of Supported open (300 cards) quick view median 140 ms,
    max 158 ms, filter median 129 ms, max 146 ms, search median 111 ms, max 128 ms; AC models filter App support median
    121 ms, max 146 ms; strip and Clear all median 129 ms, max 153 ms; quick view median 46 ms, max 52 ms.

### 5a, from the owner's answers

24. A new planned date without a reason, or with blanks only, is refused and saves nothing of that edit, also on a
    released version; with one, every history row of the edit has it. Adding a version, the same planned date sent
    again, and a new name, released date or note alone need none. An edit that is stale, on a retired version, with a
    taken name or that clears a used release date gets that answer first.
25. Every role of the release and build table on create, edit and delete; managers and leads get the release reminders,
    nobody else.
26. App versions opens from the App support card, and from Change plan and the release form when there is no version to
    choose and the person may add one. A planned version that is out shows its release date on the card, not the target.

## Interpreted, tell the owner

The plan did not settle these; work goes on with the default unless he says otherwise.

1. **Answered 2026-12-24:** the list "App versions" is approved (picture 4c). A version must have a planned release date,
   as drawn.
2. A version name is numbers with dots, at most four. `1.1` and `1.1.0` are one version. No "beta" and no build.
3. A release date cannot be in the future.
4. A release date cannot be cleared while models are supported since it.
5. A version with planned models may be retired; its column stays until they are moved. A retired version is not edited:
   it is restored first (the picture offers only Restore).
6. A reason is asked for every change except the first set and the confirm. "A moved app version" in section 3.7 is read
   as a model moved to another version; **answered 2026-12-24:** a new planned date of a version needs a
   reason as well. Read as: also for a version that is released already, and never when a version is added.
7. A status can be cleared back to Not set, with a reason (ADR-011 decision 5).
8. An app support has no note field; the reason is in the history.
9. A new target date is in the version's history only, not in that of each planned model.
10. The release form offers the matching version with a button and never fills it in by itself. **Answered
    2026-12-24:** a manager of the project sets it like a lead, and creates, edits and deletes releases with all their
    fields. Read as: the builds of a release and the release reminders too. It is shown in the release form only.
11. The summary strip shows App support and SW/EEPROM IDs now; "Work to do" comes when its counts exist.
12. Tick boxes are on the board and on Function support, not on AC models.
13. Confirm all covers the cards that are shown.
14. Supported shows four cards, then Show all.
15. A change of app support does not make an open import preview out of date.
16. The tab keeps its address `?tab=status`.
17. The History tab gets no quick views in this round.
18. `GET /catalog/app-support` of section 6 is not built; the model list carries the data.
19. A model planned for a retired version can still be confirmed when that version had been released; one that was
    retired before its release is restored first.
20. The Confirm support question has no reason field; a reason can be typed by choosing Supported since in Change plan.
21. On the board, search and filters change every count; "From 1.1.4 to 1.1.7" is taken from the models in the column.
22. "70 days later" compares planned release dates, "Moved later" compares version numbers.
23. A model can be deleted while it has app support; only its history stays.
