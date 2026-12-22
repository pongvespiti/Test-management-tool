# Product catalog, round 2: SW/EEPROM sets per class

Contract for round 2 of `2026-12-21-model-catalog.md` (sections 2, 3.1, 3.7, 5, 6, 9, 13). Where this file is more
exact, it wins. Pictures: `docs/mockups/approved-queue/product-catalog-v4.1/` 1, 3, 3c, 12, 15. Built on round 1
(`2026-12-22-catalog-round-1.md`); its rules for rights, locking, history and 409 stay.

After this round a lead or manager records which four IDs (SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor) each
class uses, since when, and as Develop or Final. Everybody sees it, and can find models by an ID. Firmware belongs to
the Wi-Fi adapter and is never part of a set.

## Not in round 2 (do not show empty places for it)

- Reference class, workbook source, import (round 3).
- Compare, Change to Final, change points, Back to Develop (round 4). Until then a label cannot be changed.
- The summary strip above the list (round 5), "Needs attention", server features.
- Runs ("Tested in", "Read in"), proposals, Review, the note about testers who propose (round 7).
- Retire, restore and delete of a set: no screen needs it yet. A set nothing uses any more just stays unused.

## Data (one migration `20261223000000_catalog_configurations`)

- `catalog_configurations`: `sw_indoor`, `sw_outdoor`, `eeprom_indoor`, `eeprom_outdoor` (text, `''` = not recorded),
  `label` (`develop`, `final`), `corrected_to_id` (self, `SetNull`), audit columns, timestamps. Unique on the four IDs,
  index `sw_indoor`, check: at least one ID is filled.
- `catalog_class_configurations`: `class_id`, `configuration_id` (both `Restrict`), `valid_from` (date, null = start not
  known), `valid_to` (date, null = current; the first day that no longer counts), `source` (`manual`), audit columns,
  timestamps. Partial unique `class_id` where `valid_to` is null; exclusion constraint on `class_id` and
  `daterange(valid_from, valid_to)` (raw SQL, `CREATE EXTENSION IF NOT EXISTS btree_gist`; it is a trusted extension, the
  owner of the database may create it: say so in `docs/deployment.md`); index `configuration_id`; check
  `valid_from < valid_to`.
- `catalog_action` gets `recorded` (a class got a set) and `corrected` (a wrong ID was put right).

## Rules (pure functions in `packages/shared/src/logic/catalog/`, each with tests)

- One function normalises an ID: trimmed, upper case, white space inside made one space. Allowed: letters, digits,
  space, `-`, `_`, `.`, `/`; the longest length comes from the limits. Empty = not
  recorded. At least one letter or digit, so a lone "-" is refused with its own message.
- `catalogIdState(set | null)`: `complete` (four IDs), `partial`, `none`. Retired classes are never counted. `modelMissesIds(model)`: true when any class in use is not `complete`; a model without a class in use is not missing IDs. One function for the quick view, its count and the "3 of 4".
- `changedIds(older, newer)`: which of the four differ, for the marks on a previous set.
- `matchCatalogIds(model, text)`: the classes in use whose **current** set contains the text in any of the four IDs, and
  the place of each match. Used by the filter and by the line in the row.

## API

A period whose set or start changes becomes a new row, so its id works as a version token (`currentPeriodId`).

| Route                                                                                                               | Right |
| ------------------------------------------------------------------------------------------------------------------- | ----- |
| `GET /catalog/models`: each class also has its current set (four IDs, label) or null                                | read  |
| `GET /catalog/models/:id`: each class also has its periods, newest first, each with the set                         | read  |
| `GET /catalog/configurations/:id`: the set, the classes that use it now and, apart, those that used it, with models | read  |
| `POST /catalog/classes/:id/configurations`: record the first set, or a new one                                      | edit  |
| `POST /catalog/configurations/:id/correct`: put a wrong ID right                                                    | edit  |

**Record.** Body: four IDs, `label`, `validFrom` (date or null), `currentPeriodId` (what the person saw, null = none).

- `currentPeriodId` that is no longer true: 409 `CATALOG_CHANGED`.
- The first set may have an unknown start. A later set needs a date: 422 `CATALOG_START_REQUIRED`.
- The date may not be in the future. The server allows the latest calendar date that exists anywhere on earth, so a
  person ahead of the server clock is not refused.
- Same four IDs as the current set: 422 `CATALOG_SAME_SET`.
- Starts after the current one started: closes the current period on that date and opens the new one. Starts on the same
  day: the set of the current period is replaced. Starts earlier: 409 `CATALOG_PERIOD_OVERLAP` with the start of the
  current period.
- The four IDs already exist: that set is used. When its label is not the one sent: 409 `CATALOG_SET_LABEL` with the
  existing label and up to a few class codes that use it. Nothing is saved; the dialog explains, takes over the label and
  the person presses again. So no one changes a label without seeing it.
- A set that is recorded, or is the target of a correction, loses `corrected_to_id`. So A to B and later B to A leaves no loop.
- A retired class or a class of a retired model cannot get a set: 422 `CATALOG_CLASS_RETIRED`.

**Correct.** Body: four IDs, `classIds` (at least one), `reason` (required), `label` (optional, see below), `period` (optional: `{ id, validFrom }`, puts a wrong start date right for one period of a chosen class that has this set).

- Every period of the chosen classes that has the wrong set moves to the right one; other classes keep the record. A
  chosen class without the wrong set: 409 `CATALOG_CHANGED`.
- Neither an ID nor the start date changes: 422 `CATALOG_NOTHING_TO_CORRECT`.
- The right set is found, or created with the label of the wrong one. The label it has or would get is the only one possible: when the request sends none and it differs from that of the wrong set, or sends another one, the answer is 409 `CATALOG_SET_LABEL` with the possible label. Sending that `label` accepts it.
- A new start date also moves the end of the period before it. It must stay after the start of that period and before the end of its own period, and not in the future: otherwise 409 `CATALOG_PERIOD_OVERLAP`. `null` (start not known) only when no period stands before it.
- When no period uses the wrong set any more, `corrected_to_id` is set. Filling in a missing ID is the same operation.
- Retired classes can be corrected.

**Both** go through one function `setClassConfiguration(tx, ...)` or its helper for moved periods, in one transaction,
after one advisory lock for all set writes (like `lockCodes`), then the models and the classes in the order of their ids. So finding or creating a set and "nothing uses it any more" cannot race. Close or remove the old period before the other one is opened or made longer. After every write, neighbouring periods of a class with the same set become one period. Two people who record the same new IDs for **different** classes both succeed and share one set. Constraint errors that still happen become the same stable 409, never a 500. Dates are plain calendar dates; no time zone may move them.

**In use.** A class with a period, and a model with such a class, cannot be deleted: 409 `CATALOG_IN_USE`. They can be
retired. The check is in `catalog-usage.ts`; the web does not offer Delete then.

**History.** One row per class, `entity_type` class, with `model_id`, `model_code`, `class_id`; `before` and `after` hold
the four IDs, the label and the start date (`before` null for a first set); the reason on a correction. The rows of one
action share the `operation_id`.

Labels and limits come from `GET /options`. Seed: sets for several demo classes: one complete, one with missing IDs, one
with a previous set, one Develop, one without a set, and the same indoor SW in two models. A first run and a second run
of the seed behave as in round 1.

## Web

- **List** as in picture 1, only what this round has: the class column shows each class as a chip, solid with four IDs,
  dashed otherwise, with "3 of 4" and the key below the table. Quick views are **All** and **IDs missing**; Market status
  becomes a filter (several), as in the picture; an old `view=` address quietly shows All. New filter **SW/EEPROM**: typed text, shown as a removable chip, kept in
  the address. Each row then says which classes match and where ("Class 25, 35: SW indoor"), and one line says how many
  classes have no IDs and so cannot be found. The plain search looks at codes and remarks only.
- **Model page**: the tab is "Classes and SW/EEPROM", with the table of picture 3: class (with its own market status when
  it differs), four ID columns under SW ID and EEPROM ID, period with the label under it, source ("Typed by Demo Lead").
  A row opens to its previous sets, with the changed IDs marked, and "Add new set". Below: "3 of 4 classes have all 4 IDs"
  and the key. A class without a set reads "Not recorded" and offers "Record IDs" to those who may edit.
- **Menu of a class**: Record IDs or Add new set, Correct an ID, Change market status, History of this class, Retire or
  Restore, Delete when unused.
- **Record / Add new set dialog**: four fields in the grid of picture 3c (indoor and outdoor as columns), Develop or
  Final (nothing preselected; a note says the label can be changed only later, with Change to Final), start date (first set: or "Start not known"). It says what happens to the current set.
- **Correct dialog**, for the current set and for each previous one: "Recorded now" beside the four fields, changed fields marked and named in words, the start date of this period, reason, and, only
  when other classes use the same record, a list to tick (nothing ticked besides this class).
- **History**: new sets and corrections readable with the four IDs named; the Reason column of picture 12 is now shown;
  `?class=` shows one class with a removable chip.
- Colour is never the only mark. An ID always says indoor or outdoor. Help text, Thai, keyboard and 409 handling as in
  round 1.

## Acceptance

1. ACU35X gets another set from a date: the old period ends on that date, both are listed, ACU25X does not change.
2. The database refuses overlapping periods, a second current period and a second set with the same four IDs, also with
   missing IDs.
3. Two people record a set for one class at once: one wins, the other gets 409, no 500. Two people record the same new IDs for two classes at once: both succeed and share one set.
4. Correcting a set shared by two classes changes only the ticked class; correcting to IDs that exist makes no duplicate.
5. A correction without a reason or without a change is refused. A wrong start date can be put right. Tester, developer and viewer get 403 on both writes, a technician on all.
6. No label changes silently: an existing set with another label asks first.
7. The SW/EEPROM filter finds a model by each of the four IDs of a current set, not by a previous one.
8. Every write has its history row per class; a failed write leaves none.
9. Screens compared with pictures 1, 3, 3c, 12 and 15 in Thai and English at 1440 and 1280 px; keyboard works.
