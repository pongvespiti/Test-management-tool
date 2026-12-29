# packages/database — Prisma schema, migrations, client

- `prisma/schema.prisma` + SQL migrations in `prisma/migrations/<timestamp>_<name>/`. Prisma 7 with
  the pg adapter; `createPrismaClient()` in `src/`. The generated client goes to
  `src/generated` (git-ignored): run `pnpm db:generate`, then `pnpm --filter @tmt/database build`.
- Change the schema → write a migration (`pnpm db:migrate` in dev, or hand-written SQL that matches
  the schema) → `pnpm db:deploy` on the target database. API e2e tests re-create
  `TEST_DATABASE_URL` from the migrations, so a migration that does not apply cleanly fails them.
- A schema test lists the tables; update it when you add one.
- Recent migrations (all still to deploy on the team's server): `20261130000000_device_library`,
  `20261201000000_device_library_link`, `20261202000000_device_table`,
  `20261203000000_device_table_views`, `20261204000000_print_setup`,
  `20261206000000_case_sets` (`case_sets`, `case_set_items`),
  `20261207000000_time_reminders` (notification kinds `booking_soon`, `device_held`),
  `20261208000000_other_work` (request kind `other`, `stand_requests.title`, nullable `stand_id`),
  `20261215000001_release_gate` (`projects.release_gate`, quality gate of Reports › Release summary),
  `20261222000000_catalog_models` (product catalog round 1, no project: `catalog_models` with `ref_no` from its own sequence,
  `catalog_sizes`, `catalog_classes`, `catalog_changes` = history, only ever added to),
  `20261222010000_server_team` (`users.is_server_team`),
  `20261223000000_catalog_configurations` (round 2: `catalog_configurations` = SW/EEPROM sets, one per four IDs;
  `catalog_class_configurations` = periods of a class). It needs the extension `btree_gist`. Prisma does not know the
  exclusion constraint and the two checks: they live in the SQL and are tested in `apps/api/test/catalog-sets-db.e2e-spec.ts`.
  `20261224000000_catalog_functions` (round 3a: `catalog_functions`, `catalog_function_headers`, `catalog_specs` = declared
  spec of a model per function and control path; a missing row means `unknown`),
  `20261225000000_catalog_imports` (round 3b: `catalog_imports` = one row per confirmed Excel import with file name, sha256,
  counts, decisions, changes and `function_ids` (a merge reads it); the file itself is not stored. What the last file said, next to the value of TMT:
  `catalog_models.workbook_sw_id|workbook_eeprom_id|workbook_fields` and `catalog_specs.workbook_value`;
  `catalog_models.missing_since_import_id`; `catalog_classes.is_reference`, at most one per model by the partial unique
  index `catalog_classes_reference_key`; `import_id` on periods and history rows),
  `20261226000000_catalog_change_point_values` (round 4b: only new enum values of the history) and
  `20261226010000_catalog_change_points` (`catalog_configurations.finalised_at|finalised_by_id` = change points reviewed, by a
  check only on a Final set; `catalog_change_points`, withdrawn with `withdrawn_at` and not deleted;
  `catalog_change_point_functions` = function and control path, keeps the function from being deleted),
  `20261227000000_catalog_app_support_values` (round 5: only new enum values of the history) and
  `20261227010000_catalog_app_support` (`app_versions` with the unique `sort_key`; `catalog_app_supports`, at most one per
  model, no row = Not set, a check ties status and version; `releases.app_version_id`). Round 5b added no migration.
  `20261229000000_catalog_server_feature_values` (round 6: only new enum values of the history) and
  `20261229010000_catalog_server_features` (`catalog_server_features` with the unique `name_key`, the first four come with
  the migration; `catalog_server_enablements`, one per class, feature and market, `''` = all markets, no row = Not recorded, a
  check keeps a version off a value that is off; both `Restrict` the feature and the version, a class takes its values with it).
  `20261230000000_catalog_run_unit_values` (round 7: only new enum values) and
  `20261230010000_catalog_run_units` (whole of round 7: `catalog_proposals` with the partial unique
  `catalog_proposals_waiting_key` on class and four IDs, checks per state, copies of the run as evidence; `run_configurations`,
  one row per run, no API before 7b; `proposal_id` on `catalog_changes` and `catalog_class_configurations`). The partial
  unique and the checks are not in `schema.prisma`; `src/tables.ts` lists both tables.
- JSON columns used for presentation data: `projects.device_table_settings`, `projects.release_gate`,
  `users.device_table_view`, `test_plans.print_setup`, `test_plan_rows.device_table`.
- Never put real customer data in seeds or fixtures; connection strings come from `.env`
  (never committed).
- Tests: `pnpm --filter @tmt/database test`.

- `20261231010000_result_undo`: `run_case_results.undone_at` (nullable). A row with it set was taken back with Undo: every reader of results for counts, last result, trend, compare, My work and report times skips it; history shows it.
