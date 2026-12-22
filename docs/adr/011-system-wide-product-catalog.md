# ADR-011: System-wide product catalog with SW/EEPROM sets, evidence and approval

**Status:** Accepted (direction; no code yet), revised the same day after the design review and the choose-units design · **Date:** 2026-12-21 · **Feature:** product catalog · **Author:** Architect · **Plan:** [2026-12-21-model-catalog.md](../superpowers/plans/2026-12-21-model-catalog.md) · **Design:** [choose the units to test](../superpowers/specs/2026-12-21-choose-units-to-test-design.md)

## Context

The team keeps its AC models, their functions and one pair of SW and EEPROM IDs in an Excel workbook. IDs read during a test end up as free text in the run environment, with different spellings, so nobody can say which SW/EEPROM was tested, which units are really the same, or that a unit for one market was already tested as a model of another market.

Every project needs the same list, but almost all data in TMT belongs to one project and all roles are per project. The existing exception is the test stands (`apps/api/src/modules/stands`), which belong to the lab and check rights in their service. That exception was never written down.

Facts that shape the decision:

- Classes (sizes) of one model can have different SW/EEPROM, and the same SW/EEPROM can be used in several models.
- The workbook says what a unit should do. A test says what it did. The server team says what the server switched on. The app team plans which app version supports a model. These four can disagree, and the disagreement is what the testers need to see.
- New units are tested while their SW/EEPROM is still marked Develop. When it becomes Final with the same IDs, most results stay valid, but some functions changed.
- IDs are read by hand, so some records will be wrong. By then runs, and signed reports, already use them.
- In this team "firmware" means the firmware of the Wi-Fi adapter. It is part of the run environment and has nothing to do with the SW and EEPROM IDs of the unit.

## Decision

**1. One system-wide catalog; projects refer to it.** A module `catalog` with top-level routes, like the stands. Catalog tables have no owner project. Runs, test plans and releases point to catalog rows. In the other direction a result or a proposal may name the run it came from, only as evidence: the link is `SET NULL`, and deleting a project never deletes catalog data. A run code is unique only inside one test plan, so the row keeps copies of the run code, the plan document number and the project key. People outside the project see the run code, an evidence number, the date, class, result and app version, for a server check also the market, and on Choose units to test and Compare also the indoor SW number and the suite. Those who must decide (leads and managers of other projects, the server team for server checks) also see the proposer or tester and the note. Nobody outside sees the project, the plan, the run environment with the Wi-Fi adapter, or a link. The four IDs of a unit are catalog data and open to everybody.

**2. Model > class > SW/EEPROM set, with dated assignments.** A model is the code with `**`; a class is one size; a set (`configuration` in code) is four IDs (SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor), unique on the four values and labelled Develop or Final. A class uses a set for a period; the database refuses periods that overlap. Another set closes one period and opens the next, and starts as not tested. A run stores a link **and** a snapshot of the codes, the four IDs and the label (the idea of ADR-003). The Wi-Fi adapter and its firmware are not part of a set and never create one.

**3. Declared spec and tested results are separate tables.** The spec is per model, control path and function. A result is per set, model, control path and function, and keeps its evidence (decision 1). It stores what the tester saw: Read/Write, Read only, or Does not work. Status such as Confirmed, Not verified or Differs from spec is worked out when read, so a function that can be set although the spec says read only is a difference. A test never overwrites the spec; a lead or manager decides: unit bug, spec wrong, or test wrong. The review can create the defect in the project of the run, also for a manager of that project, who cannot create defects elsewhere.

**4. From Develop to Final is one step with change points.** The IDs stay the same. In the same transaction the lead or manager lists what changed and marks each point Test again or No new test, with a reason, or confirms that nothing changed. Results from Develop then count as carried over, with their run and label, except for functions marked Test again. Those wait for a result taken on Final; the older one stays readable.

**5. Three independent support sources.** Unit functions (3), app support per model, and server features per class with optional market and starting app version. No shared table, status list or label. A missing record reads "Not recorded" or "Not set", never "Off" or "Not planned", because those are decisions somebody made; a value can be cleared back to not recorded. A server value never changes because of a test.

**6. App versions are one system-level list for all projects.** Not `Release`, which belongs to one project and may exist twice with the same name. A release gets an optional link to its app version, so plans and runs know the version they test.

**7. Rights that are not tied to one project.** Admins do everything. A lead or manager of **any** project may edit and approve. The server team is a flag on the user, `is_server_team`, set by an admin like `is_technician`; it adds the right to edit server features and nothing else, and does not limit the account the way the technician flag does. One pure function in `packages/shared` works out the rights for the API guard and the web.

**8. Corrections by proposal and approval, with history.** Testers propose and say whether the unit has another set or the record is wrong; the approver can change that. A lead or manager corrects directly, with a reason and without a second person. A correction moves the chosen classes, runs and results to the right set; the snapshot in the run is not changed. Every changed value writes who, when, before, after and reason to one table, `catalog_changes`. Records in use are retired, never deleted, and can be restored.

**9. The import remembers what the last file said.** Spec cells and IDs keep the last workbook value beside the app value. Only a value that changed in the workbook is compared again, so a choice is made once and the same file twice changes nothing. The IDs of the workbook are the indoor ones.

**10. Leaving out a unit is decided in the test plan, by a person.** The plan knows the app version, so the suggestion is made there by one pure function, and the lead decides. The plan stores the decision with a copy of its evidence, the suggestion at that moment and the reason. The system never changes a decision; it only says "Check again", and only when its suggestion got worse. Keeping the unit left out after that is a new decision with a typed reason. Compare SW/EEPROM is a page to look things up and suggests nothing. The match is the indoor SW number, wider than the set, because it answers "is it worth testing again", not "what was proven on this set". Results are never copied from one set to another.

## Alternatives Considered

| Alternative                                                      | Pros                          | Cons                                                                              | Why Not                                                                         |
| ---------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Catalog per project, or inside the JSON device library           | Existing roles and screens    | The same list typed several times; no constraints or links on JSON                | The team needs one shared answer                                                |
| SW/EEPROM and functions on the model                             | Simple, matches the workbook  | Wrong as soon as two classes have different IDs                                   | The first plan did this; the owner corrected it                                 |
| Four ID columns on the class, overwritten when they change       | One table less                | Earlier IDs and the meaning of old runs are lost                                  | History is required                                                             |
| One function status that a test overwrites                       | One value to show             | The spec disappears; nobody sees that unit and spec differ                        | The difference is the finding                                                   |
| Record only "works" or "does not work"                           | One press                     | Cannot show that a read-only function can be set                                  | The owner counts that as a difference; "As the spec says" keeps it at one press |
| Results keyed by set only                                        | Fewer rows                    | Two models with the same set can behave differently                               | The owner wants both kept, with a note on both                                  |
| Test everything again on Final, or carry everything over         | No review step                | Work without use, or a changed function that nobody tests                         | The owner wants a decision per change point                                     |
| A new set when Develop becomes Final                             | Old and new results are apart | The four IDs are the same, so there would be two records for one set              | Decision 4 keeps them apart by label                                            |
| Edit the four IDs of a set in place                              | One update                    | Changes other classes that really have those IDs; clashes with an existing record | Moving the chosen uses handles both cases the same way                          |
| Snapshot in the run without a link, or a link without a snapshot | Simpler run                   | No grouping by SW/EEPROM, or old runs change when a record is corrected           | Both are needed                                                                 |
| Per-project `Release` as app version                             | No new list                   | The catalog would depend on one project; duplicate names                          | Breaks decision 1; a link is enough                                             |
| Suggest units on the Compare page                                | Works before a plan exists    | The app version must be picked by hand; the reason is not kept with the plan      | The owner picked the test plan                                                  |
| New project role "server team" or "catalog editor"               | Fits the members page         | The right is not about one project; the owner does not want new project roles     | A system flag, as for technicians                                               |
| One history table per entity, or only `activity_log`             | Typed columns, or nothing new | Several similar tables, or free-form entries without a model to filter by         | One table with before and after; `activity_log` still gets its usual line       |

## Consequences

### Positive

- One answer per question, with proof and history. A unit that was already tested under another model code can be found, so fewer units are tested twice, and the reason stays in the plan.
- A function that changed on the way to Final cannot be forgotten.
- Signed reports and old runs never change because of the catalog.
- The rule for system-wide data is now written down, also for the stands: project data may point to it, never the reverse as owner.

### Negative

- Many small tables (21) and three new columns on existing ones (`users`, `releases`, `test_plans`), and statuses that must be worked out. The rules live in one place in `packages/shared`, and the data is small (about 50 models).
- Leads and managers of every project share one catalog, so one person's mistake shows everywhere. History, the effect shown before saving and the import preview limit this. Whoever can make someone a lead or manager also gives this right.
- Testers wait for approval before a new set counts.
- Changing a set to Final takes longer, because the change points must be known at that moment.

### Risks

- Statuses are only as good as the results typed in, and Test again only as good as the change points listed; there is no link from test cases to functions yet.
- Choosing units compares the functions, not the test cases that were run. The page shows the suite, and the lead judges.
- The workbook has IDs for one class per model, and only the indoor ones. Old runs hold only free text; a lead can link them later with the number that was read then. Gaps must read "Not recorded" and never be guessed.
- Run codes are visible outside their project. Everything else about the project must stay hidden on every route and in the copies kept with a decision; one shared mapper and its own tests take care of this.

## Dependencies

- Builds on ADR-003 (run snapshots) and ADR-005 (server-side Excel import).
- Later changes that this design leaves room for: server features per set (needs a `NULLS NOT DISTINCT` unique constraint), several units in one run, functions linked to test cases, a unit list for a whole release.
