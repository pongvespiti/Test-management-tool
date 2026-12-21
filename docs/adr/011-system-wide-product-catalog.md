# ADR-011: System-wide product catalog with configurations, evidence and approval

**Status:** Accepted (direction; no code yet) · **Date:** 2026-12-21 · **Feature:** product catalog · **Author:** Architect · **Plan:** [2026-12-21-model-catalog.md](../superpowers/plans/2026-12-21-model-catalog.md)

## Context

The team keeps its AC models, their functions and one pair of firmware IDs in an Excel workbook. SW and EEPROM IDs read during a test end up as free text in the run environment, with different spellings, so nobody can say which firmware was tested or which units are really the same.

Every project needs the same list, but almost all data in TMT belongs to one project and all roles are per project. The existing exception is the test stands (`apps/api/src/modules/stands`), which belong to the lab and check rights in their service. That exception was never written down.

Facts that shape the decision:

- Classes (sizes) of one model can run different firmware, and one firmware can be used in several models.
- The workbook says what a unit should do. A test says what it did. The server team says what the server switched on. The app team plans which app version supports a model. These four can disagree, and the disagreement is what the testers need to see.
- IDs are read by hand, so some records will be wrong. By then runs, and signed reports, already use them.

## Decision

**1. One system-wide catalog; projects refer to it.** A module `catalog` with top-level routes, like the stands. Catalog tables have no owner project. Runs and test plans point to catalog rows. In the other direction a result or a proposal may name the run it came from, only as evidence: the link is `SET NULL`, and deleting a project never deletes catalog data. A run code is unique only inside one test plan, so the row keeps copies of the run code, the plan document number and the project key. People outside the project see the run code, the test date and an evidence number, not the project, plan, tester, notes or link.

**2. Model > class > configuration, with dated assignments.** A model is the code with `**`; a class is one size; a configuration is one set of four IDs (SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor), unique on the four values and labelled Develop or Final. A class uses a configuration for a period; the database refuses periods that overlap. New firmware closes one period and opens the next. A run stores a link **and** a snapshot of the codes, the four IDs and the label (the idea of ADR-003).

**3. Declared spec and tested results are separate tables.** The spec is per model, control path and function. A result is per configuration, model, control path and function, and keeps its evidence (decision 1). Status such as Confirmed, Not verified or Differs from spec is worked out when read. A test never overwrites the spec; a difference goes to a lead or manager. The review can create the defect in the project of the run, also for a manager of that project, who cannot create defects elsewhere.

**4. Three independent support sources.** Unit functions (3), app support per model, and server features per class with optional market and starting app version. No shared table, status list or label. A missing record reads "Not recorded" or "Not set", never "Off" or "Not planned", because those are decisions somebody made. A server value never changes because of a test.

**5. App versions are a system-level list.** Not `Release`, which belongs to one project and may exist twice with the same name.

**6. Rights that are not tied to one project.** Admins do everything. A lead or manager of **any** project may edit and approve. The server team is a flag on the user, `is_server_team`, set by an admin like `is_technician`; it adds the right to edit server features and nothing else, and does not limit the account the way the technician flag does. One pure function in `packages/shared` works out the rights for the API guard and the web.

**7. Corrections by proposal and approval, with history.** Testers propose; a lead or manager approves or corrects directly. A correction moves the chosen classes, runs and results to the right configuration; the snapshot in the run is not changed. Every changed value writes who, when, before, after and reason to one table, `catalog_changes`. Records in use are retired, never deleted.

**8. The import remembers what the last file said.** Spec cells and IDs keep the last workbook value beside the app value. Only a value that changed in the workbook is compared again, so a choice is made once and the same file twice changes nothing.

## Alternatives Considered

| Alternative                                                      | Pros                          | Cons                                                                              | Why Not                                                                   |
| ---------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Catalog per project, or inside the JSON device library           | Existing roles and screens    | The same list typed several times; no constraints or links on JSON                | The team needs one shared answer                                          |
| SW/EEPROM and functions on the model                             | Simple, matches the workbook  | Wrong as soon as two classes run different firmware                               | The first plan did this; the owner corrected it                           |
| Four ID columns on the class, overwritten when they change       | One table less                | Old firmware and the meaning of old runs are lost                                 | History is required                                                       |
| One function status that a test overwrites                       | One value to show             | The spec disappears; nobody sees that unit and spec differ                        | The difference is the finding                                             |
| Results keyed by configuration only                              | Fewer rows                    | Two models on the same firmware can behave differently                            | The owner wants both kept, with a warning                                 |
| Edit the four IDs of a configuration in place                    | One update                    | Changes other classes that really have those IDs; clashes with an existing record | Moving the chosen uses handles both cases the same way                    |
| Snapshot in the run without a link, or a link without a snapshot | Simpler run                   | No grouping by firmware, or old runs change when a record is corrected            | Both are needed                                                           |
| Per-project `Release` as app version                             | No new list                   | The catalog would depend on one project; duplicate names                          | Breaks decision 1                                                         |
| New project role "server team" or "catalog editor"               | Fits the members page         | The right is not about one project; the owner does not want new project roles     | A system flag, as for technicians                                         |
| One history table per entity, or only `activity_log`             | Typed columns, or nothing new | Five similar tables, or free-form entries without a model to filter by            | One table with before and after; `activity_log` still gets its usual line |

## Consequences

### Positive

- One answer per question, with proof and history. Equal firmware can be found, so fewer units are tested twice.
- Signed reports and old runs never change because of the catalog.
- The rule for system-wide data is now written down, also for the stands: project data may point to it, never the reverse as owner.

### Negative

- Many small tables (18), and statuses that must be worked out. The rules live in one place in `packages/shared`, and the data is small (about 50 models).
- Leads and managers of every project share one catalog, so one person's mistake shows everywhere. History and import preview limit this. Whoever can make someone a lead or manager also gives this right.
- Testers wait for approval before new firmware counts.

### Risks

- Statuses are only as good as the results typed in; there is no link from test cases to functions yet.
- The workbook has IDs for one class per model, and only one SW ID and one EEPROM ID (read as indoor until the owner confirms). Old runs hold only free text. Gaps must read "Not recorded" and never be guessed.
- Run codes are visible outside their project. Everything else about the project must stay hidden on every route; one shared mapper and its own tests take care of this.

## Dependencies

- Builds on ADR-003 (run snapshots) and ADR-005 (server-side Excel import).
- Later changes that this design leaves room for: server features per configuration (needs a `NULLS NOT DISTINCT` unique constraint), several units in one run, functions linked to test cases.
