# Product catalog, round 4: Compare, and Change to Final with change points

Contract for round 4 of `2026-12-21-model-catalog.md` (sections 3.6, 3.7, 4.4, 5, 6, 9, 13; acceptance 13, 14, 17,
28, 31). Where this file is more exact, it wins. Pictures: `docs/mockups/approved-queue/product-catalog-v4.1/` 3, 3b,
8, 8b, 12. Built on rounds 1 to 3; their rules for rights, locking, history and 409 stay.

After this round everybody can see which units share an indoor SW number and how their IDs and specs differ, and a lead
or manager can change a set from Develop to Final, with a decision for everything that changed in the unit.

The round ships in two pushed slices: **4a** (Compare, no database change) and **4b** (Change to Final).

## Not in round 4 (do not show empty places for it)

- Runs and results: Tested before, Tested on, App and suite, "Not tested yet", the Spec / Test result switch, the line
  "same set, different result" (rounds 7 and 8).
- "From server" and the app version (rounds 5 and 6). Waiting for approval (round 7).
- The effect of a change point on results. The dialog says what will have to be tested again, not how many results are
  carried over. Test again as a cell state comes in round 8; the decisions are stored from now on.
- Any suggestion which unit to test or leave out (round 9). No page of this round gives one or seems to. The subtitle of
  picture 8 is therefore not used; it reads "Look up which units share an indoor SW number and how they differ."

## 4a. Compare

### Rules (pure functions in `packages/shared/src/logic/catalog/`, each with tests)

- **Unit** = a class in use of a model in use, with its current set.
- `groupByIndoorSw(models)`: groups of units with the same indoor SW number, units by model code and then size; groups with more units first, then by number. The **first unit**, which the others are compared with, is the one
  with the most recorded IDs, then by model code and size: the workbook fills only the indoor IDs of one class. Units without one (no set, or a set without it) are returned apart.
- `compareIds(first, other)`: for SW outdoor, EEPROM indoor and EEPROM outdoor `same`, `different` or `unknown`.
  Missing on either side or on both is `unknown`, never the same. The words differ: "Not recorded" when this unit lacks
  the ID, "Cannot be compared" when only the first unit lacks it.
- `compareSpecs(specs, path)`: one function for two or more units, used by both pages and later by the suggestion.
  Per function: `different` when two known values differ; else `unknown` when a value is not known; else `same`.
  Counts are of functions in use, and same + different + unknown is always the total.
- For the line of a group a function is taken over App and Remote together: `different` in one path wins, then
  `unknown`.
- The spec belongs to the model. Units of one model therefore never differ; the page says so in its help.

### Data source

No new route. `GET /catalog/function-matrix` already has the models, classes, current sets and specs, open to all who
may read the catalog. The routes of plan section 6 come in round 7, when runs must be hidden per person on the server.

### Web

- **`/catalog/compare`** (menu Products, "Compare SW/EEPROM", picture 8): search (class code, model code or SW number),
  quick views All and Shares its SW number, filters Model, Market and SW/EEPROM, all in the address. Columns: Unit
  (class code as a link, with model and markets), SW outdoor, EEPROM indoor, EEPROM outdoor, Set. A group row with the
  number, count of units, the function line and Compare functions (two units or more). The first unit of a group is the
  one the others are compared with; each ID says Same, Different or Not recorded in words with an icon. Units without
  an indoor SW number stand in one line that opens to their codes.
- A filter hides units, not facts: a group keeps its full count ("2 of 4 units shown"), the first unit and the function
  line are those of the whole group. When the first unit is hidden by a filter, its row stays as "Compared with" and is not in the
  count of units shown.
- **`/catalog/compare/functions`** (picture 8b), opened in two ways:
  - `?sw=SW-4275`: the units of the group; one column per unit with its four IDs, label, model and markets.
  - `?models=3,7`: ticked models of Function support; one column per model with markets and the classes in use. IDs
    differ per class, so they are not shown but linked.
  - Switches: Only differences (first) or all functions, Via app or Via remote, each with its count. The last lines: "Same in 35 of 37", differ, cannot be compared for the chosen path, and below it the same for App and
    Remote together, which is the line of the group. When a path has no difference but the other has, the empty table
    says so ("2 differences via remote") and switches there; without any it offers all functions.
  - Fewer than two that still exist: an empty state with a way back. A number nobody uses any more: the same.
  - Function names stay in place; more columns scroll sideways. At most `CATALOG_LIMITS.maxCompareModels` (20) ticked
    models, sent by `/options`; above it the button is off and says why. A group has no limit.
- **Function support**: tick boxes for everybody who may read. The bar gets Compare functions (two models or more)
  instead of the greyed one; Edit spec only for editors, as now. Today the ticks are
  lost when the page closes; they are kept in `sessionStorage` per user, so Back from Compare and a reload keep them.
- **Menu**: the route joins the `except` list of AC models in `nav-config.ts`, or two entries light up.
- **Speed**: 300 models can be 1,000 units and more. Specs are compared per model, not per unit, and long lists are drawn
  as on Function support.
- **Links**: "Compare" in the menu of a class with an indoor SW number opens Compare filtered to it.

## 4b. Change to Final

### Data (two migrations after `20261225010000`: enum values first, then tables)

- `catalog_configurations` gets `finalised_at`, `finalised_by_id` (`SetNull`): the change points were reviewed. Check:
  only together with label `final`.
- `catalog_change_points`: `configuration_id` (`Restrict`), `text`, `decision` (`test_again`, `no_new_test`), `reason`,
  `sort_order`, `decided_by_id`, `decided_at`, `withdrawn_at`, audit columns; index `configuration_id`.
- `catalog_change_point_functions`: `change_point_id` (`Cascade`), `function_id` (`Restrict`), `control_path`; primary
  key on all three, index `function_id`.
- `catalog_entity_type` gets `configuration`; `catalog_action` gets `finalised`, `points_changed`, `reopened`.
- New tables in `packages/database/src/tables.ts`; seed: one Final set with two points, one that is Final with "nothing
  changed", one Develop set used by classes of two models.

### Rules

- One operation on one set. The IDs, the periods and the declared spec do not change. It is valid for every class that
  uses the set, of all models; the dialog names them.
- A point: text and reason required (at most `maxChangePointText` 500 and `maxReason`), decision required, nothing
  preselected. Test again needs at least one function; No new test may have none. A new function is ticked for App and
  Remote; at least one stays ticked. The same function may stand in several points. At most 50 points.
- "All functions" adds every function in use today as separate rows. A function added later is not part of it.
- No point: "Nothing changed in the unit" must be ticked. With a point it cannot be ticked. The server checks both.
- `changePointEffect(points)`: the functions and paths to test again (Test again beats No new test). One function for
  the box "After you save", the line on the Classes tab and round 8.
- **Edit change points**: only a Final set that was reviewed. The whole list is sent with one reason for the edit, plus
  the reason of each point. Removed points are withdrawn (`withdrawn_at`), not deleted.
- **Back to Develop**: any Final set, also one recorded as Final by mistake. Reason required. Clears `finalised_at` and
  `finalised_by_id`, withdraws the points; the next change starts with an empty list.
- **Correct an ID of a reviewed set.** When the correction makes a new set, the review and copies of the points go with
  it: filling in a missing outdoor ID must not lose the decisions. When the right set exists already, its own state
  stays and the points of the wrong one are not merged; the dialog says so before saving. A right set that was itself
  corrected away (`corrected_to_id`) counts as new and takes over the present review, so undoing a typing mistake brings
  back no old points. This lives in `catalog-set-changes.ts`, so corrections of the import get it too.
- **A corrected-away set recorded again counts as a new record** (owner, 2026-12-24). A set with `corrected_to_id` was
  a typing mistake. When its four IDs are **recorded** again, by hand or by the import:
  - it takes the label of this recording; `CATALOG_SET_LABEL` does not apply to it;
  - `finalised_at` and `finalised_by_id` are cleared and its live change points are withdrawn (kept in the database);
  - when a label or a review is lost, the same operation writes a second history row (`entity_type` configuration,
    action `recorded`, the class that records it): `before` the old label and points, `after` the new label. History
    shows it as "Set recorded again as new", so nothing goes silently;
  - the import treats it as not there: the preview offers Develop or Final as for a new set, and preview, stored summary
    and confirm agree;
  - an import marks a wrong set as corrected away only after all sets of the file are written. A set that gets a class
    back from another row of the file (a swap, a chain, or a record of it) is still in use and keeps its label and
    review.
  - correcting **to** such a set, also undoing a typing mistake, is unchanged: it takes the label, the review and the
    points of the wrong set. When that takes away another label, review or other points of its own (owner, 2026-12-24),
    the same operation writes one more history row for each class that is corrected (`entity_type` configuration, action
    `corrected`, the reason of the correction): `before` the old label and points, `after` the new ones. A mistake that
    is undone at once gives the set back what it had, so there is no such row.
- A Final set without a review shows only its label. "Change points not reviewed" needs results (round 8).
- **No back door**: recording, correcting and importing never change the label of an existing set. Their 409
  `CATALOG_SET_LABEL` stays; its text now names Change to Final. A corrected-away set is not an existing set for this
  (see above).
- A function named by a point is in use: it cannot be deleted. A merge moves the rows to the target; doubles become one.

### API

| Route                                                                                                                | Right |
| -------------------------------------------------------------------------------------------------------------------- | ----- |
| `GET /catalog/configurations/:id`: also `updatedAt`, `finalisedAt`, `finalisedBy`, the points that are not withdrawn | read  |
| `GET /catalog/models/:id`: the set of each period also has `finalisedAt` and the counts of its points by decision    | read  |
| `POST /catalog/configurations/:id/finalise` (`points` or `nothingChanged`, `updatedAt`, `classIds`)                  | edit  |
| `PUT /catalog/configurations/:id/change-points` (`points`, `nothingChanged`, `reason`, `updatedAt`)                  | edit  |
| `POST /catalog/configurations/:id/back-to-develop` (`reason`, `updatedAt`)                                           | edit  |

- `updatedAt` is what the person saw. `classIds` are the classes the dialog named: when others use the set now, the
  answer is 409, because the decision would cover units nobody looked at. Both: 409 `CATALOG_CHANGED` with who and when.
- `CATALOG_NOT_DEVELOP` (422) for a set that is Final already, `CATALOG_NOT_REVIEWED` (422) for editing points of a set
  without a review, `CATALOG_NOT_FINAL` (422) for Back to Develop on a Develop set, `CATALOG_FUNCTION_RETIRED` (existing)
  for a **new** row of a retired function; one that is there already may stay. A function that was deleted or merged in the meantime: 409 `CATALOG_CHANGED`
  with the typed points kept, never a foreign key error.
- A set no class uses now can still be changed to Final (a previous set) with an empty `classIds`.
- One transaction under the advisory lock of set writes, functions locked before the set, in the order the other writes
  use. A failed save leaves label, points and history as they were.
- Every write marks `catalog_configurations.updated_at`, also when only points change.
- **History**: one row per class that uses or used the set (`entity_type` configuration, with `class_id`, `model_id` and
  the copied model code), one `operation_id`, so "History of this class" shows it also after the class moved to another
  set. `before` and `after` hold the four IDs, the label and the points with text, decision, reason and
  function names as they were; the reason of the edit or of Back to Develop in `reason`. A set no class ever used gets one row without a class.

### Web

- **Classes tab** (picture 3), menu of a set: Change to Final (Develop); Edit change points (reviewed) and Back to
  Develop with its explanation (Final). Also for previous sets. An opened row says "Final since Dec 17, 2026, same IDs.
  2 change points: 1 to test again, 1 without a new test", or "Nothing changed in the unit", and opens the points for
  everybody to read.
- **Dialog** (picture 3b): title with the class, or the count of classes when there are several, the four IDs with
  indoor and outdoor, Develop to Final, who uses the set (codes by model). A card per point; Add change point; Nothing
  changed. "After you save" lists the functions to test again by path and says that the IDs, start date and spec stay.
  The function picker is searchable, grouped, with "All functions"; a link opens Manage lists for a new mode and Edit
  spec, both in a new tab. The button stays off until the list is valid and a line says what is missing.
- Typed points are not lost by accident: closing, a link and Back ask first (`useLeaveGuard`). 409: who and when, the
  typed points stay, "Show the new value" and "Apply mine again".
- **Record and correct dialogs**: the note about the label now says where to change it.
- **History** (picture 12): the three actions in words, with the points before and after and the Reason column.
- Function support and Compare show the label as now. Help and Thai texts for every page and dialog.

## Acceptance

1. Two models that share an indoor SW number are one group, also when the other IDs differ; an ID missing on both sides
   is Not recorded, never Same. ACU60X without a set is listed apart.
2. The line of a group equals the line "App and Remote together" of Compare functions, and same + differ + cannot be compared is
   the number of functions in use.
3. A filter never changes a count of the group or the unit the others are compared with.
4. A viewer can tick two models and compare them, and sees no edit button. The address opens the same page again.
5. ACU35X goes to Final with Eco via app = Test again and fan speed = No new test: IDs, period and spec are unchanged,
   the other model on the set shows Final too, every class on it has a history row of one
   operation, also in "History of this class".
6. Refused: no point and no "nothing changed", both together, no reason, Test again without a function, a class more
   than the dialog named. After a refusal the set is still Develop. Tester, developer and viewer get 403.
7. Two people finalise at once: one wins, the other gets 409 with the typed points kept.
8. Editing points and Back to Develop need a reason and are in the history with before and after; the next change starts
   empty.
9. Filling in the outdoor SW of a reviewed set keeps its points; a correction to an existing set does not merge them.
10. A function in a change point cannot be deleted, and a merge keeps the point.
11. No recording, correction or import changes the label of a set in its own state. An import of the same file twice
    asks nothing. A corrected-away set recorded again takes the new label, has no review and no points, and History says
    what was dropped.
12. Screens beside pictures 3, 3b, 8, 8b and 12 in Thai and English at 1440 and 1280 px; keyboard works; with 300 models and 1,200
    units a filter or a switch answers within 200 ms on the test machine, measured and written down.
