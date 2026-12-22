# Product catalog, round 1: models, classes, rights, history, menu

Parent plan: `2026-12-21-model-catalog.md` (sections 3.1, 3.5, 3.7, 5, 6, 9, 10, 13). Pictures:
`docs/mockups/approved-queue/product-catalog-v4.1/` (1, 1b, 3, 3c, 5, 12, 14). This file says what of them
belongs to round 1 and fixes the contract, so that API and web can be built side by side.

**Result:** one shared list of AC models with market status, usable by the team.

## Not in round 1 (do not show empty places for it)

SW/EEPROM sets, functions, import, app support, server features, approvals, results,
"needs attention", the summary strip and the other four menu entries. Columns, tabs, filters and buttons
come with the round that fills them.

## Data (one migration `20261222000000_catalog_models`)

- `catalog_models`: `code`, `code_key` unique, `ref_no` unique, `markets` text[], `market_status`
  (`new`, `current`, `discontinued`; index), `gen`, `remark`, `retired_at`, audit columns, timestamps.
- `catalog_sizes`: `size` (integer) unique, `sort_order`, `retired_at`, audit columns, timestamps.
- `catalog_classes`: `model_id`, `size_id` (both `Restrict`), `code`, `code_key` unique, `market_status` (null = as the
  model), `retired_at`, audit columns, timestamps; unique (`model_id`, `size_id`).
- `catalog_changes`: `operation_id` (uuid), `model_id` and `class_id` (`SetNull`), `model_code` (copied), `entity_type`,
  `entity_id`, `action`, `before`, `after`, `reason`, `source` (`manual` now; the others are added with
  their round), `user_id` (`SetNull`), `at`. Indexes as in the parent plan. Never updated or deleted by code.
- `ref_no` comes from a PostgreSQL sequence, so a number is never used twice: `FAM-01`, `FAM-02`, …, `FAM-100`.
- The columns for the workbook, imports and proposals come with their rounds. That includes the reference class,
  `fitment`, `remote_code` and `manual_url`: only the import (round 3) fills or needs them.
- `users.is_server_team` (boolean, default false), in its own migration `20261222010000_server_team`.

## Rules (pure functions in `packages/shared/src/logic/catalog/`, each with tests)

- Model code: trimmed, upper case, letters, digits, `-`, `/`, and exactly one `**`. Class code = the code with `**`
  replaced by the size. The code rule lives in the shared function only, not in a database check.
- `code_key` = the code in upper case without any white space, `-` or `/`. It decides what counts as the same code;
  `code` is what people see.
- Market code: trimmed, upper case, 2 to 10 letters or digits. At least one market per model, no duplicates.
- Markets and gens are not a fixed list: the choices are the values already used, and the form can add one.
- A deployed database starts without markets, gens and sizes. The Add model dialog can therefore add the first of
  each: "Add market", "Add gen", "Add size".
- Quick views New, Current and Discontinued, their counts and the market status shown on the row use the status of the
  **model**. A class with its own status is only named below it.
- Effective market status of a class = its own, otherwise that of the model.
- `catalogRights({ isAdmin, isTechnician, roles })` returns `{ read, edit }`. Edit: admin, or exactly the role `lead` or
  `manager` in at least one project. Never `roleAtLeast()`. Technicians get neither. Roles in archived projects count, as for stand requests. One
  query gives the roles to both the guard and `MeDTO`.
- Market filter: a model fits when it is sold in one of the chosen markets.

## API (`apps/api/src/modules/catalog/`)

`@CatalogPermission('read' | 'edit')` with its guard; `MeDTO.catalog: { read, edit }` from the same function.

| Route                                                                                        | Right |
| -------------------------------------------------------------------------------------------- | ----- |
| `GET /catalog/models` (all, also retired; the web filters)                                   | read  |
| `GET /catalog/models/:id` (with classes)                                                     | read  |
| `POST /catalog/models` (with `sizeIds`)                                                      | edit  |
| `PATCH`, `DELETE /catalog/models/:id`, `POST …/retire`, `…/restore`                          | edit  |
| `GET /catalog/sizes` (with the number of models that use each)                               | read  |
| `POST /catalog/sizes`, `DELETE …/:id`, `POST …/:id/retire`, `…/restore`                      | edit  |
| `POST /catalog/models/:id/classes`                                                           | edit  |
| `PATCH`, `DELETE /catalog/classes/:id`, `POST …/retire`, `…/restore`                         | edit  |
| `GET /catalog/history?modelId=&entityType=&entityId=` (newest first; each filter also alone) | read  |

- **Server team.** The owner approved it for round 1 (the parent plan had it in round 6). An admin sets `isServerTeam` with
  the existing `POST /users` and `PATCH /users/:id`; `UserDTO` returns it. Not together with `isTechnician`: 422
  `SERVER_TEAM_TECHNICIAN`. In round 1 it gives no right: `catalogRights` does not know it, and the right to edit server
  features comes with those features.
- `PATCH` sends `updatedAt`; an older one gets 409 `CATALOG_CHANGED` with who changed it and when. The row is locked
  or the check is part of the update, so two editors can never both win.
- On a class, `marketStatus: null` means "as the model"; a field that is not sent does not change.
- `ACU**X` with 125 and `ACU1**X` with 25 give the same class code. Add model, add class and a new model code
  answer 409 `CATALOG_CODE_TAKEN` with the code, never a 500.
- Duplicate code or size: 409 with a stable code. A retired size cannot be chosen for a new class.
- Delete: a model without anything but its own unused classes may be deleted, together with them. The history rows
  of the model and its classes stay, with `model_code`. A size used by a class, retired classes included, gets 409 `CATALOG_IN_USE` with the count. The check sits in one place that later rounds extend.
- Changing the model code renames its classes in the same transaction; every changed value is one history row, all with
  one `operation_id`.
- `recordChange(tx, …)` writes history in the transaction of the change and one `ActivityLog` line with `projectId: null`.
- The value list `catalogMarketStatuses` and the limits come from `GET /options`.
- Seed: fictional demo models (ACK\*\*A, ACU\*\*X …), markets TH, VN, TW, sizes 18 to 71.

## Web

- Menu section "Products" with the tag "All projects" and one entry, AC models. In a project it stands after Library;
  without a project it is first. Not for technicians.
- On `/catalog` pages the header, menu and search keep the last opened project while the person is still a member.
  Without a stored project, or when it is gone (404), they quietly show the menu without a project.
  An account that is not admin and has no project starts at `/catalog`.
- `/catalog`: `FilterBar` with search (code, remark), quick views All / New / Current / Discontinued, filters Market
  (several), Gen, Retired; filters in the URL. Columns: model with markets, market status (with "Class 60: New" when a
  class differs), classes, gen, reference. Buttons Manage lists and Add model only with the right.
- Add and edit model: dialog of picture 1b, for both. Manage lists: only the Classes (sizes) tab with its history.
- `/catalog/[modelId]?tab=classes|status|history`: header as in picture 3; Classes (add, status, retire,
  restore, delete), Status (left card of picture 5), History (picture 12: date and time, who, what, before, after,
  reason; rows of one operation together).
- Empty lists as in picture 3c, without the import button. 409: the typed values stay, with "Show the new value" and
  "Apply mine again". ⓘ help and Thai for everything.

- User administration: the switch "Server team" when adding and editing a user, and a mark in the list.

## Acceptance

1. A lead and a manager of any one project can edit; developer, tester and viewer read only and get 403 on every write;
   a technician gets 403 on every catalog route. Only an admin sets the server team, and it adds no edit right yet.
2. Two models with the same code in other letter case are refused, and so are two classes with the same code.
   The first model can be created on a migrated database without seed data.
3. Every write leaves history rows with who, when, before and after; a failed write leaves none.
4. The markets TH and VN together list the models of either one.
5. A size in use cannot be deleted; retired records leave the pick lists, stay readable and can be restored.
6. Screens compared with the pictures in Thai and English at 1440 and 1280 px; keyboard use works.
