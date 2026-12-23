# Edit the spec of several models at once (PENDING B24)

Approved by the owner on 2026-12-22 from `docs/mockups/approved-queue/bulk-spec-edit/bulk-spec.html`
(6 states: select, functions, values, check, saved, conflict), with the recommended defaults:
a value may be set back to "Spec not known"; the reason is optional; only people who can edit the
catalog see the tick boxes for now (testers and viewers get them with Compare, round 4).

## Contract

- Types (already in `packages/shared`): `updateCatalogBulkSpecsSchema`, `UpdateCatalogBulkSpecsInput`,
  `CatalogBulkSpecResultDTO`, `CatalogStaleModelCellDTO`, `CatalogChangedDetails.modelCells`,
  `MAX_CATALOG_BULK_SPEC_CHANGES`.
- `PUT /api/v1/catalog/specs`, `@CatalogPermission('edit')`, body as the schema, answer
  `CatalogBulkSpecResultDTO`. The limit is in `OptionsDTO.limits.catalog.maxBulkSpecChanges`.
- One transaction, all cells or none. Lock functions, then models in ascending id (same order as
  import and merge). Stale cells are collected over all models before refusing with 409
  `recordChanged`, with `modelCells`. A missing or retired model or function refuses the save with
  a clear error. Unchanged cells write nothing. One `recordChange` with one row per changed model
  (shared operationId) carrying `reason`; reuse the planning and writing of the one-model save.
- Web: tick boxes in the model column (select-all = the shown models; the selection is kept by id
  across filters and says how many are not shown), the bulk bar with "Edit spec" and a greyed
  "Compare" ("comes later"), a two-step side panel (choose values, check and save), the conflict
  view, the saved message. `seen` is taken when the panel opens and renewed only after a conflict.
  Values equal to the stored ones are sent with `seen` too; unticked ones are not sent.
