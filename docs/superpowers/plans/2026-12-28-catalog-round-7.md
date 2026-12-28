# Product catalog, round 7: The unit tested in a run, and approvals

**Draft 2026-12-28, not reviewed yet.** Contract for round 7 of `2026-12-21-model-catalog.md` (sections 3.5, 3.6, 3.7, 4.4,
5, 6, 8.1, 8.4, 9 to 13; acceptance 1, 3 to 7, 18, 24, 28 to 31; ADR-011; open points 7, 11, 13 and 16 with their defaults).
Where this file is more exact, it wins. Pictures: `docs/mockups/approved-queue/product-catalog-v4.1/` 1, 3, 3c, 8, 9, 9b,
10, 10b, 10c, 12. Built on rounds 1 to 6; their rules for rights, locking, history, retire and 409 stay.

After this round a run can name the unit it tested with its exact SW/EEPROM IDs. When the IDs differ from the record, the
tester says why and a lead or manager decides. Compare SW/EEPROM shows where a unit was already tested. The unit is
optional: runs without one, old or new, work as today, and no exported form gets a new field.

The round ships in three pushed slices, in this order, so that no request can be sent that nobody can decide:

- **7a**: proposals from the Classes tab, the page Model data approvals with My proposals, decisions, notifications, menu count,
  history.
- **7b**: the unit on a run (new run, run page, copy, re-run), proposals from a reading, environment fill, corrections that
  move run links, the warning when a plan is completed.
- **7c**: earlier tests on Compare SW/EEPROM, "Used in n runs", "Tested in", the waiting count on AC models.

## Not in round 7 (do not show empty places for it)

Nothing in this round says or implies that a function or server feature was tested, or that a result counts.

| Left out                                                                                                                  | Where it is drawn or planned | Comes in    |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| Function results and server checks, the row "Function and server results", its page and routes                            | 10, plan 8.2                 | 8           |
| Every sentence such as "results count for this set", "count after approval", "do not count until it is read again"        | 9, 10, 10b                   | 8           |
| "Its 22 function results count for the corrected set" under If you approve                                                | 9                            | 8           |
| Requests of type Differs from spec and Differs from server, the quick view To review, `GET /catalog/differences`          | 9                            | 8           |
| The words "and test results that differ from the spec" in the subtitle of the approvals page                              | 9                            | 8           |
| The history view Result decisions and its rows; the line "same set, different result" on Compare                          | 8, 12                        | 8           |
| The effect of change points on results, Test again as a state, "Change points not reviewed"                               | 1, 3, 3b                     | 8           |
| Warning counts on the tabs Functions and Server features; To review, Test again and Differs in Work to do and attention   | 1, 3, 12                     | 8           |
| Link to a unit, Linked later, Change link, Remove link, "a lead links the unit", the right `managePlanUnits`, `later`     | 8 (1280), 10b                | 9           |
| Choose units to test, decisions, suggestions; "To choose units for a test, open the test plan" in the subtitle of Compare | 8                            | 9           |
| `dryRun`, retire and delete routes of a set                                                                               | plan 6                       | no need yet |

**Other work that is not approved or not built.** This round adds to the screens as they are today:

- **A38 (Test runs review)** touches the same places: the New test run dialog, Edit test run, Re-run, and the cards of the run page.
  This round adds one block to the new run form, one line to the copy and re-run dialogs, and the unit to today's
  Environment row in `RunSummary`. Nothing else there moves. The Test runs list and its filters are not touched.
- **A37 (Team page steps 2 to 4)** shares no screen with this round.
- **A27 (pinned environment values, environment bar in the expanded view)** is approved but not built. It is not built here.
  The expanded view of a run shows no unit until then.

## Data (migrations after `20261229010000`: enum values first, then tables)

- `20261230000000_catalog_run_unit_values`:
  - `NotificationKind`: `catalog_proposal`, `catalog_proposal_decided`.
  - `CatalogEntityType`: `proposal`. `CatalogAction`: `proposed`, `approved`, `rejected`, `withdrawn`.
  - `CatalogChangeSource`: `proposal`. `CatalogPeriodSource`: `run`.
- `20261230010000_catalog_run_units`:
  - **`catalog_proposals`**: `kind` (`new_configuration`, `id_correction`), `origin` (`run` = a reading typed in a run, `classes` =
    sent from the Classes tab), `class_id` (`Restrict`), `configuration_id` (`Restrict`; the wrong set, only for a correction),
    the four proposed IDs, `not_read` (the places the sender left empty), `label`, `valid_from` (null for a correction), `note`, `status` (`waiting`, `approved`, `rejected`,
    `withdrawn`), `created_by_id`, `created_at`, `updated_at`, `decided_by_id`, `decided_at`, `decision_note`.
    What was approved in the end: `decided_kind` and `decided_configuration_id` (`Restrict`). The proposed values are never overwritten.
    - Evidence: `run_id` and `run_project_id` (both `SetNull`) and copies made when it is sent: `evidence_no`, `run_code`,
      `run_plan_doc_no`, `run_project_key`, `run_tested_on`, `run_app_version`.
    - Partial unique (`class_id`, four IDs) where `status` is waiting; indexes (`status`, `created_at`), `class_id`, `run_id`.
      Checks: a correction has `configuration_id`; a waiting one has no decision; a rejected one has a `decision_note`.
  - **`run_configurations`**: `run_id` (primary key, `Cascade`), `class_id` (`Restrict`), `configuration_id` (`Restrict`, null = no set
    linked), `proposal_id` (`SetNull`), `source` (`at_test`, `copied`), `copied_from_run_id` (`SetNull`), `label` (the one that counts;
    null without a linked set). Snapshot: `model_code`, `class_code`, the four IDs as read, `label_read`. `linked_by_id`,
    `linked_at` = who saved the reading. `corrected_by_id`, `corrected_at` = the last correction that moved the link.
    Indexes `configuration_id`, `class_id`, `proposal_id`. Check: `copied` has no set, proposal, IDs or label.
  - `catalog_changes.proposal_id` and `catalog_class_configurations.proposal_id` (`SetNull`, indexed).
- The enum value `later` and its check come with round 9.
- It is an own table, so a correction never writes `test_runs`. Nothing is filled in for old runs.
- **Evidence number** = `E-` and the id of the run, on every page. One run then has one number on the approvals page, on
  Compare and in the history. `evidence_no` keeps it after the run is deleted.
- Both tables go into `ALL_TABLES` and the schema test. The demo seed gets a known set, a copied run, a waiting correction, a
  waiting first set of a class, a rejected and a corrected reading, with a run of a second project.

## Rules (pure functions in `packages/shared/src/logic/catalog/`, each with tests)

### Matching a reading (`run-unit.ts`)

The tester chooses a class in use and then a set from the list (the current one first, then the previous ones), or types what the
unit shows. IDs are compared after `normalizeCatalogId`, at least one is needed.

| Typed IDs against the sets the class uses or used                | What happens                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| All four places equal one set, empty places included             | Linked at once                                                                   |
| No ID differs, but an ID the set has was left empty              | "EEPROM outdoor was not read." The tester chooses the set that fits, or types it |
| An ID differs                                                    | The question "What happened?"                                                    |
| No ID differs, but the unit shows an ID the record does not have | The same question; the second answer reads "The record is incomplete"            |
| The class has no set at all                                      | No question: first set of the class                                              |
| A request for this class and these four IDs waits                | No question: the run joins that request, whatever its kind                       |

- An empty ID is **not read**. It is never a difference, never links a set by itself, and a correction never removes an
  ID because of it: in a correction the proposed value of an empty place is the recorded one. In a new set it stays Not
  recorded, and the approver sees "not read". The snapshot always keeps the empty place.
- The request keeps which places were not read (`not_read`), so they are never shown as read, also after a correction filled them
  from the record. When the approver changes a correction into a new set, they are empty again unless the approver types them.
- **Joining:** an empty place is filled from the record before a reading is matched with a waiting correction, so the same partial reading joins
  it. When another request with the same IDs was saved a moment earlier, the run joins that one; it is not an error.
- A set that only another class uses is not known for this class, so it asks.
- **Answers:** This unit has a new set = `new_configuration`. The recorded ID is wrong = `id_correction` of the current set. I
  typed it wrong = back to the field, nothing is saved.
- **Start of a new set:** the test date; without one, or with a date in the future, the day it is saved. The approver can change it.

### Label of a run

- A Develop set gives Develop, without a choice. A Final set gives Final, but the form asks "This unit is Develop or Final"
  without an answer filled in when the test date is before the day the set became Final (`finalisedAt`), or when a case of the
  run has a result already.
- With a new set or a correction the tester always answers. `label_read` keeps the answer.
- **On approval** the run gets Final only when the approved set is Final **and** `label_read` is Final. Each run of the
  request is worked out alone.
- **A correction** may turn Final into Develop, never Develop into Final. **Back to Develop** turns every run with the label Final
  on this set into Develop, in `CatalogSetReviewsService.reopen`. **Change to Final changes no run.**

### State of the unit of a run (`runUnitState`)

The first line that fits; the run page and the plan warning use this one function.

| State               | When                                                                  | Shown besides class and IDs as read                                                                             | Action (open plan, `execute`)            |
| ------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Not recorded        | No row                                                                | "No unit is recorded for this run."                                                                             | Record the unit                          |
| Unit not confirmed  | `copied`                                                              | Class only; "IDs of RUN-16, only offered"                                                                       | Same IDs; Type other IDs                 |
| Waiting             | The request waits                                                     | "Sent by Demo Tester, Dec 20, 2026"; for a joined run "A request with these IDs waits"                          | Withdraw (own request), Change           |
| Reading rejected    | The request was rejected                                              | Reason                                                                                                          | Read again                               |
| Request withdrawn   | The request was withdrawn                                             | The reason, when one was given                                                                                  | Read again                               |
| ID corrected later  | Linked, `corrected_at` set, and a read ID differs from the linked set | "Recorded as EE-2261, corrected to EE-2216 by Demo Lead, Dec 20, 2026. The run keeps the ID as recorded in it." | none; Change stays in the menu           |
| Approved, other IDs | Linked by a request whose approved IDs differ from the IDs as read    | "Read as EE-3301, approved as EE-3310 by Demo Lead"                                                             | Change                                   |
| Known set           | Every other linked run                                                | Label                                                                                                           | Change; Propose a correction (no `edit`) |

- Added to any linked state: "The set is now Final, but this run tested it as Develop. To test again, make a re-run." with
  Re-run, when the set is Final and `label` is Develop; and "Read as Final, corrected to Develop" when `label_read` is Final and
  `label` is Develop.
- Places that were not read are left out of every comparison with the read IDs, here and in Corrections.
- In a completed plan the state is shown without any action. Not recorded says nothing about linking it later.

### Requests

- **One request per class and four IDs waits at a time.** Several with other IDs may wait for one class.
- **From a reading:** the run belongs to the request (`run_configurations.proposal_id`). **From the Classes tab** the named run is only
  evidence: its reading, link and state do not change, whatever is decided. A run may join such a request later.
- **A new reading** (Change) or Remove unit takes the run off its request. When the request has origin `run` and no run is left on it, it is
  withdrawn in the same transaction.
- **Withdraw** is for the sender while it waits, with an optional reason. When a reading of another person has joined it is refused
  (409 `CATALOG_PROPOSAL_SHARED`): the sender can change the reading of the own run instead, or a lead rejects it.
- **A deleted run, plan or project** leaves the request waiting with its copies and "Run deleted". It can still be decided.
- A lead, admin or anybody else who types a different reading **in a run** also sends a request, which the lead or admin may
  approve at once. There is one path, and the reading and the decision are both kept. The direct correction on the Classes tab stays.

### Approval

Under the locks, with the kind, IDs, label, start and classes the approver sends (at first those of the request):

1. The request still waits and its `updatedAt` is the one seen, else 409 `CATALOG_CHANGED` with who decided.
2. The current period of the class is the one the approver saw (`currentPeriodId`), else 409 `CATALOG_CHANGED`. For a correction the
   wrong set is still recorded for every named class, except in the last case of 3. After a reload the approver decides on what is
   recorded now.
3. **Nothing to write in the catalog:** a **new set** whose IDs the class uses or used already (typed or imported meanwhile, or the approver put
   a misread ID right), or a **correction** whose IDs are those of the recorded set itself, or whose wrong set the class no longer has while
   it has the right one. Only the runs of the request are linked. No period, no label and no other class changes.
4. Else **new set:** `setClassConfiguration`. An earlier start than the current one is refused with `CATALOG_PERIOD_OVERLAP`, as when
   typing it; the message names the period, and the approver changes the date. A retired class or model is refused
   (`CATALOG_CLASS_RETIRED`); reject it or restore the class.
5. Or **correction**, also when the right IDs are those of a previous set of the class: `correctClassConfigurations` for the class of the request and those the approver ticked, retired ones too.
6. Every run of the request gets the set and its label. Its snapshot stays.

- **The label never refuses an approval.** The shared functions answer `CATALOG_SET_LABEL` when the label given is not the one an existing set
  has. So the approval gives them the label that the set really has or, for a correction, `correctedLabel`. The label asked for stays on
  the request and in `label_read`. It is used only for a new set whose IDs do not exist yet.
- **An existing Develop set keeps its label** (3.6), also when the request says Final. The page says so before the press, and after
  it offers "Change to Final". An existing Final set stays Final when the request says Develop.
- **A rejection** needs a reason. The record does not change. Rejecting is possible in every case above.
- An approver may decide the own request. Approval works while the plan of a run is completed: it writes `run_configurations`
  only, never `test_runs`, so there is no `PLAN_LOCKED`.

### Corrections move runs

- `correctClassConfigurations` also moves the links of all runs, in any project and also of completed plans, whose class is one of the
  chosen classes and whose set is the wrong one. It sets `corrected_by_id` and `corrected_at`, and clears both when the link is back at
  the IDs as read. This is inside the shared function, so a direct correction, an approval and the correction in an Excel import
  (`catalog-import-classes.ts` calls it) do the same.
- A class that is not ticked keeps its record and its runs.
- `linkWhenUnused` counts run links as well as periods: a set that a run is still linked to is not marked as corrected away.
- IDs that were corrected away and are read again for real can be requested again; approval clears the mark (as today).

### Environment (`run-unit-environment.ts`)

`TestRun.environment` stays the only source of the reports, Device under test and the generated tables.

- **Labels** are recognised by meaning, with the letters and digits of the label in lower case:

  | Value          | Labels; those with a side also with the word ID                                                        |
  | -------------- | ------------------------------------------------------------------------------------------------------ |
  | Class code     | Unit model                                                                                             |
  | SW indoor      | SW ID, SW indoor, SW IND, Software ID, Software indoor; an ID without a side is indoor                 |
  | SW outdoor     | SW outdoor, SW OD, SW ODU, Software outdoor, Software OD                                               |
  | EEPROM indoor  | EEPROM, EEPROM ID, EEPROM indoor, EEPROM IND; the spellings EPROM and EPPROM that the import knows too |
  | EEPROM outdoor | EEPROM outdoor, EEPROM OD, EEPROM ODU; the same spellings                                              |

  "SW" or "Software" alone, FW version, Adapter and everything else is never touched, as it can mean the phone or the adapter. `packages/excel/src/import/synonyms.ts` only says that a
  label is an environment label, not which value it is, so this list is new and stands in `packages/shared`.

- **Filled** only when a reading is saved in an open plan, with the values as read, and only in rows that exist and are empty.
  No row is added. The values go through `DimensionsService.canonicalize` like typed ones.
- **Replaced** only when the value is what the previous reading of this run, or the reading of the run it was copied from, had for
  that place. Otherwise a copied run would print the old IDs beside a new reading.
- Both rules compare IDs after `normalizeCatalogId` and the class code as the library spells it, so another spelling is not another value.
- **Any other text stays.** Where it differs from the reading the page says "Environment says SW-4119, the unit was read as SW-4120."
  It is a warning, never a stop, and is not printed.
- Approval, rejection, correction, Back to Develop and Change to Final never touch the environment. Neither do they touch signatures.
- When a row changed, `markReviewsChanged` runs as for an edited environment. When none changed, it does not.
- A run without a unit whose environment has recognised values gets the offer "From the environment: ACU35X, SW-4120" in the
  editor. It fills in the fields; nothing is saved until the tester saves.
- A rename or tidy in the device library changes the text only, never the link or the snapshot.

### Who sees what of a run (`catalog-evidence.mapper.ts`, API)

Every route below that returns evidence goes through this one mapper. The server leaves out what a person may not see.

| Part                                                             | Members of the run's project, admins | Others with `edit` (they decide) | Everybody else       |
| ---------------------------------------------------------------- | ------------------------------------ | -------------------------------- | -------------------- |
| Run code, evidence number, test date, class, app version         | yes                                  | yes                              | yes                  |
| On Compare: suite, the state of the cases                        | yes                                  | yes                              | yes                  |
| Who sent or read it, note, reason of a decision                  | yes                                  | yes, not on Compare              | only the own request |
| Environment (Wi-Fi adapter and the rest), project, plan, doc no. | yes                                  | no                               | no                   |
| Link to the run                                                  | yes, while the run exists            | no                               | no                   |

- Membership is checked with `run_project_id`. When the project is deleted only admins see everything.
- The note fields say "Leads and managers of other projects can read this."
- The IDs, the class, and who approved are catalog data and open to every reader.
- `runId` of a proposal is accepted only when the caller has `execute` in that project; otherwise 404, as if there were no such run.
- No evidence text is copied into `catalog_changes`, `activity_log` of the catalog or a notification to a person who may not see it.

## Words

Thai from pictures 3, 3c, 8, 9, 9b, 10, 10b, 10c and 12. Lines marked * are in no picture and are proposed here.

| English                                                             | Thai                                                                    |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Model data approvals; My proposals                                  | อนุมัติข้อมูลรุ่น; คำขอของฉัน                                           |
| Model data that testers want to change. *                           | ข้อมูลรุ่นที่ผู้ทดสอบขอเปลี่ยน                                          |
| Waiting for approval; Decided                                       | รออนุมัติ; ตัดสินแล้ว                                                   |
| Approved; Rejected; Withdrawn                                       | อนุมัติแล้ว; ปฏิเสธแล้ว; ถอนคำขอแล้ว                                    |
| Correct an ID; New SW/EEPROM set                                    | แก้เลขที่ผิด; เลขชุดใหม่                                                |
| Recorded ID and right ID; If you approve; Your decision             | เลขที่บันทึกไว้และเลขที่ถูก; ถ้าอนุมัติ; การตัดสินของคุณ                |
| Edit before approving…; Reject; Approve; Review; Withdraw           | แก้ไขก่อนอนุมัติ…; ปฏิเสธ; อนุมัติ; ตรวจ; ถอนคำขอ                       |
| Environment: unit tested                                            | สภาพแวดล้อม: เครื่องที่ทดสอบ                                            |
| Recorded; Read from this unit; Different                            | ที่บันทึกไว้; อ่านจากเครื่องนี้; ต่างกัน                                |
| EEPROM indoor is different. What happened?                          | EEPROM คอยล์เย็นไม่ตรงกัน เกิดอะไรขึ้น                                  |
| This unit has a new set; The recorded ID is wrong; I typed it wrong | เครื่องนี้ใช้เลขชุดใหม่; เลขที่บันทึกไว้ผิด; พิมพ์ผิด                   |
| The record is incomplete *                                          | เลขที่บันทึกไว้ยังไม่ครบ                                                |
| EEPROM outdoor was not read. *                                      | ยังไม่ได้อ่าน EEPROM คอยล์ร้อน                                          |
| This unit is (Develop, Final); Note (optional)                      | เครื่องนี้เป็น; หมายเหตุ (ไม่บังคับ)                                    |
| Save and send for approval; Send for approval                       | บันทึกและส่งขออนุมัติ; ส่งขออนุมัติ                                     |
| A lead or manager checks it. You can keep testing. *                | หัวหน้าทีมหรือผู้จัดการจะตรวจ ระหว่างนี้ทดสอบต่อได้                     |
| Known set; Unit not confirmed; Reading rejected; ID corrected later | มีชุดนี้ในระบบ; ยังไม่ยืนยันเครื่อง; เลขที่อ่านถูกปฏิเสธ; แก้เลขภายหลัง |
| Request withdrawn *                                                 | ถอนคำขอแล้ว                                                             |
| Same IDs; Type other IDs; Read again; Record the unit               | เลขเดิม; พิมพ์เลขอื่น; อ่านเลขใหม่; บันทึกเครื่อง                       |
| No unit is recorded for this run. *                                 | รอบนี้ยังไม่ได้บันทึกเครื่องที่ทดสอบ                                    |
| Current set; Previous set; Other IDs, type them…                    | ชุดปัจจุบัน; ชุดก่อนหน้า; เลขอื่น พิมพ์เอง…                             |
| Leads and managers of other projects can read this. *               | หัวหน้าทีมและผู้จัดการของโปรเจกต์อื่นอ่านข้อความนี้ได้                  |
| Used in 7 runs; Source and runs; Tested in                          | ใช้ใน 7 รอบการทดสอบ; ที่มาและรอบการทดสอบ; ทดสอบใน                       |
| Tested before; Tested on; App and suite; Not tested yet             | เคยทดสอบแล้ว; วันที่ทดสอบ; แอปและชุดทดสอบ; ยังไม่เคยทดสอบ               |
| Test in progress; 1 NG; All cases OK or N/A                         | กำลังทดสอบ; NG 1 เคส; ทุกเคส OK หรือ N/A                                |
| 3 cases without a result *; 2 cases N/T *; 1 OK with condition *    | ไม่มีผล 3 เคส; N/T 2 เคส; OK แบบมีเงื่อนไข 1 เคส                        |
| Run deleted *                                                       | รอบการทดสอบถูกลบแล้ว                                                    |

Class, model and set names, IDs, run codes and labels are not translated.

## 7a. Proposals and approvals

### Rights

- `catalogRights()` returns the new `propose` = admin, or lead, manager or tester of any project, never a technician. The guard gets its
  text in `REFUSED`; `MeDTO.catalog` carries it. Approving is `edit`.
- In the web only people with `propose` and without `edit` see "Propose": the others change the record directly.

### API

| Route                                                                                                                                                                             | Right   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `GET /catalog/proposals?status=waiting\|decided&mine=&q=&kind=&page=&pageSize=`: masked per person; waiting oldest first, decided newest first; page sizes of `OptionsDTO.paging` | read    |
| `GET /catalog/proposals/count`: how many wait; the menu asks for it with `edit` only                                                                                              | edit    |
| `GET /catalog/proposals/:id`: one, with its runs, the recorded set, the other classes with the wrong set and the runs that a correction moves                                     | read    |
| `POST /catalog/proposals` (`classId`, `kind`, IDs, `label`, `runId`, `note`, `currentPeriodId`)                                                                                   | propose |
| `POST /catalog/proposals/:id/withdraw` (`note`, optional): the sender only, others 403                                                                                            | propose |
| `POST /catalog/proposals/:id/approve` (`updatedAt`, `currentPeriodId`, `kind`, IDs, `label`, `validFrom`, `classIds`, `note` optional)                                            | edit    |
| `POST /catalog/proposals/:id/reject` (`updatedAt`, `note`)                                                                                                                        | edit    |

- A proposal from the Classes tab needs a run and a note (picture 3c). The runs offered are those of projects where the person has
  `execute`, newest first, with a search; `GET /projects/:projectId/runs` exists for one project, so the dialog asks for the project first when
  there is more than one. IDs the class has already are refused (422), and so are IDs that wait (409 `CATALOG_PROPOSAL_WAITING`
  with the id, so the page can point at it).
- **Locks:** `lockSets`, for an approval also `lockFunctions`, then `lockClasses`, in the order of `catalog.queries.ts`. So two people who send
  the same IDs at once create one request. New files follow `catalog-sets.service.ts`; new codes go into `CATALOG_ERRORS`.
- **Use of a class or model:** `assertClassUnused` and `assertModelUnused` count proposals of any status and, from 7b, runs. The class in
  `CatalogModelDetailDTO` says whether it can be deleted; the menu no longer works it out from the periods. Otherwise the
  foreign key would answer with a 500.
- `CatalogClassDTO` gets `waiting` (the waiting requests of the class, masked).

### History

- `CatalogOrigin` gets `{ source: 'proposal', proposalId }`, and `CatalogHistoryService.recordChange` takes the origin instead of
  always writing `TYPED`. `savePeriods` turns it into the period source `run`.
- **Rows of a request:** `proposal`, `entity_id` = the request, with model and class. `proposed` (recorded set before, proposed IDs, label and
  start after), `withdrawn`, `rejected`. An approval writes the usual `recorded` or `corrected` rows with `proposal_id`; only an approval that
  just linked runs writes an `approved` row, so that no change is counted twice.
- These rows have no reason text. Note, decision reason, sender and run are read from the request through the evidence mapper, so
  `GET /catalog/history` hides them like every other route. `userId` of a `proposed` or `withdrawn` row is hidden the same way: "A
  tester of another project".
- `correctClassConfigurations` therefore takes an optional reason: required for a direct correction as today, not for an approval.
- They stand in the views All and SW/EEPROM. A request that still waits shows "Waiting for approval" as in picture 12; the state is
  read from the request, not from the row.
- `IMPORT_RELEVANT` leaves out `proposal`. An approval that changes sets does make an open import preview stale, as any change of a set.

### Notifications

| Kind                       | To                                                                         | Says                                                       | Opens                              |
| -------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- |
| `catalog_proposal`         | Active leads and managers of the project of the run that the request names | Who sent it, class, kind                                   | `/catalog/approvals?proposal=<id>` |
| `catalog_proposal_decided` | The sender, and from 7b the readers of runs that joined                    | Approved or rejected, class; the reason only to the sender | the same, or their run             |

- `projectId` is that of the run of the person told, so the bell of that project shows it. Keys and texts stand in
  `packages/shared/src/logic/messages.ts` in both languages, with a `dedupeKey` per request and event. The person who acts is skipped, as `notifyUsers`
  does. A withdrawal tells nobody. Leads of a second project whose run joins are not told again; the menu count shows it to every lead.
- Admins and leads of other projects see only the menu count.

### Web

- **Menu:** Products gets Model data approvals (`/catalog/approvals`) after Compare SW/EEPROM, for people with `propose`. The count of waiting
  requests is shown only with `edit`; it is read with the interval of `notificationPollSeconds` and after every decision. No count at 0.
- **Page (pictures 9 and 9b), one route.** Quick views in the address: Waiting for approval, Decided, My proposals. It opens on Waiting
  with `edit`, else on My proposals. All open is not shown, because without results it would be the same list. Search by
  model or class code, and + Filter with Type. `?proposal=` opens that row, also when it is decided meanwhile.
- Rows and columns as drawn, with only the types Correct an ID and New SW/EEPROM set. My proposals has its columns of 9b with "What you
  proposed", "Read in", the answer with who and when, and Withdraw.
- **Opened row:** recorded and proposed IDs side by side, IDs not read, the note, the evidence that the person may see, and for a run of
  another project "Tested in another project: the project, plan and run page are not shown."
- **If you approve** lists only what is true now, from one shared function (`proposalEffect`): the record is corrected or the new set starts
  on a date and the recorded one becomes the previous set; which other classes use the wrong set and that they stay unless ticked; which runs
  are linked or moved and that they keep the IDs as read; "The class has this set already. Only the run is linked.", or without a run "Nothing changes."; "The set
  stays Develop."
- **Your decision:** What happened (both kinds), Reason ("required when you reject"), Edit before approving, Reject, Approve. Without
  `edit` this part is not there.
- **Edit before approving** has no picture. It opens the four IDs, for a new set the start date and, when its IDs do not exist yet, the label, and for a correction, the other classes in the same
  row, with `IdFields`, `StartField` and `OtherClassesField` of the set dialogs. The effect follows what is typed. The request keeps
  showing what was sent.
- A 409 keeps the typed reason and edits, shows who changed what (`ChangedNotice`), and works out the effect again.
- Leaving with a typed reason or edit asks first (`use-close-guard`, `use-leave-guard`).
- **Classes tab (picture 3):** under a class each waiting request with IDs, sender, date and, with `edit`, Review, which opens the page at
  that request. Withdraw for the own one. The tab shows the number of waiting requests as a warning count. The menu of a
  class has for testers "Propose a correction" and "Propose a new set" (or "Propose IDs"); both open the dialog of picture 3c with
  the answer chosen. For editors Record IDs, Add new set and Correct an ID first say that a request waits, with Review, Cancel
  and Go on. The foot is that of picture 3.
- After a decision the page refreshes models, history, proposals, the count and the run.

## 7b. The unit on a run

### API

| Route                                                                                                                     | Right                  |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `POST /projects/:projectId/plans/:planId/runs` takes an optional `unit`                                                   | `writePlans`, as today |
| `GET /projects/:projectId/runs/:runId/configuration`: state, snapshot, set, request, offered IDs, environment differences | `read`                 |
| `PUT /projects/:projectId/runs/:runId/configuration` (`unit`, `linkedAt` seen or null)                                    | `execute`              |
| `DELETE /projects/:projectId/runs/:runId/configuration?linkedAt=`: the run has no unit                                    | `execute`              |
| `GET /projects/:projectId/plans/:planId/unit-check`: runs to name before completing                                       | `read`                 |

- **`unit`**: `classId`, the four IDs as read, `configurationId` (the set chosen from the list, or null), and only when needed `label`,
  `kind` and `note`. The server matches again with the shared function and never trusts the web: an answer that is missing is 422
  `RUN_UNIT_ANSWER_REQUIRED` with what to ask (`kind`, `label` or the sets that fit); a chosen set that contradicts a read ID is 422. When the IDs
  became known meanwhile, the run is linked and `kind` is ignored.
- A set chosen from the list without typing gives its four IDs as the reading.
- **One transaction:** run, link, environment and request, or nothing. Order: `lockEditablePlan`, the run and its cases, then at the
  end `lockSets` and `lockClasses`. No catalog change locks a plan or writes `test_runs`, so the two cannot wait for each other.
- **Deleting a run or a plan** changes `run_configurations` and, through `SetNull`, `catalog_proposals`. So `remove` in `runs.service.ts` and
  `plans.service.ts` takes `lockSets` after the plan lock and before the delete, or it could deadlock with an approval.
- A completed plan answers `PLAN_LOCKED` to `PUT` and `DELETE`. A stale `linkedAt` is 409 `RUN_UNIT_CHANGED` with the new state.
- A retired class or model cannot be newly chosen (422). A run that has it already may confirm its known sets; other IDs are
  refused with the same code. A discontinued one is offered with its status.
- **Copy and re-run:** `duplicate` in `runs.service.ts` and `rerun` in `run-changes.service.ts` copy the class (`copied`, with `copied_from_run_id`; for
  an unconfirmed source the run that one came from). A re-run with "copy environment" off copies no unit. The offered
  IDs are read from the source run; when it is gone, the IDs are typed. Runs made by JUnit or Excel import have no unit.
- `RunDTO`, the runs list and every export stay as they are. Each saved, changed or removed unit writes the activity log of the project
  with the previous IDs, because the row keeps only the last reading.
- `GET /catalog/configurations/:id` and the correction dialog get the runs that will move, masked.
- `CatalogSetReviewsService.reopen` says in its dialog how many runs become Develop.

### Web

- **New test run:** the block "Unit tested (optional)" stands above the environment list, under the heading Test environment: Model, Class,
  SW/EEPROM set (picture 10c). "Other IDs, type them…" opens the grid of picture 10 with Recorded and Read from this unit. The
  hint "Read the IDs from the unit first, then choose the set that matches." stays above the select. The button of the form
  becomes "Create test run and send for approval" only when a request will be sent. The New test run dialog and the plan page use
  the same `NewRunForm`, so both have it.
- **Run page, closed Environment row:** class code, label and state before today's text, as in picture 10. A run without a unit keeps the
  row as it is today.
- **Opened:** the box of the state (10b) above today's `EnvGrid`. Change, Record the unit, Type other IDs and Read again open the
  editor in this place (10 and 10c). Only the unit is edited here; App, Wi-Fi adapter and Phone of picture 10c stay in Edit test
  run, where the environment is edited today. The editor has "Remove unit" for a run that tested none.
- The second answer names the runs it touches, as in picture 10: "Asks to correct EE-2214 to EE-2241. Also touches RUN-5 and RUN-16."
- **Propose a correction** on a known set opens the dialog of picture 3c with this run filled in. People with `edit` get "Correct an ID", which opens the class.
- **Copy and re-run dialogs:** one line, "ACU35X is copied without its IDs. Confirm them on the page of the new run."
- **Completing a plan** has a question today (`plan-detail-page.tsx`). It gets a part when runs wait for approval, were rejected or withdrawn, or are not confirmed: it names them and says "After
  completing, the unit cannot be read again until the plan is reopened. A lead or manager can still approve." Runs without a unit are
  named only when another run of the plan has one. It is a warning, never a stop.
- The editor keeps its input on 409 and 422, asks before it is left with changes, and names each field with place and side for a screen reader.
  Different and Not read are said in words, not by colour.
- **Period source on the Classes tab:** "Read in RUN-5, approved by Demo Lead".

## 7c. Earlier tests

### What counts as an earlier test (`earlier-tests.ts`)

- A run linked to a set (not waiting, rejected, withdrawn or only copied) in which at least one case is OK, OK with condition or NG.
  Blocked, N/T and N/A alone are no test.
- It belongs to **its class and its set**. A class with the same four IDs as another one is not tested because the other was
  (ACK35D in picture 8). A Develop reading counts and says "Tested as Develop" when the set is Final now.
- Newest first by test date; without one, by the day the unit was recorded; then by run id.
- **State**, the first that fits: "n NG"; "Test in progress" (cases untested or blocked, plan open); "n cases without a result" (the
  same, plan completed); "n cases N/T"; "n OK with condition"; "All cases OK or N/A". It speaks of test cases, never of functions.
- **App version** is that of the release of the plan (`releases.app_version_id`), with "test build" when the run was tested before the release day
  or the version has none. Without one: "No app version".

### API

| Route                                                                                                                                                   | Right |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `GET /catalog/compare`: for each class in use the earlier tests of its current set, newest first, else the newest one of a previous set, all masked     | read  |
| `GET /catalog/models/:modelId/runs`: the runs that name a class of the model, with class and state of the unit (never of the cases), masked             | read  |
| `GET /catalog/models` gets `waiting` (number of waiting requests) and `GET /catalog/models/:id` gets `runCount` and, for each period, its earlier tests | read  |

- The grouping stays in the web with `groupByIndoorSw` and the matrix it reads today. Only the tests come from the new route,
  because the server must hide what a person may not see. Counting cases is one query for all runs, not one per unit.

### Web

- **Compare SW/EEPROM (picture 8):** columns Tested before, Tested on, App and suite; the quick view Not tested yet = no earlier test of the
  current set. One run is shown and "and 2 more" opens the rest. A unit tested only with a previous set reads "Not tested yet" and
  below "Previous set: RUN-4, Nov 20, 2026". A run of another project is the code and evidence number without a link.
- A waiting correction shows "Waiting for approval: EE-2216" under its ID, and a unit without IDs "(IDs from RUN-18 wait for approval)".
  A waiting ID never groups, filters or compares a unit.
- Subtitle: "Look up which units share an SW number and what was already tested."
- **Model page:** "Used in 7 runs" in the head opens the list of those runs; nothing at 0. It counts every run that names a class of the
  model, whatever its state, the same number that stops a delete. The column of the Classes tab becomes "Source and runs" with "Tested in RUN-5, RUN-16".
- **AC models:** the strip gets the block Work to do with only "Waiting for approval, n models", and a model gets the pill "Waiting for
  approval 2" where "Not in the last file" stands today. Both use the new quick view `waiting` (`CATALOG_QUICK_VIEWS`). No block and
  no pill at 0. The column Needs attention of picture 1 does not exist yet; it comes in round 8, when it has more to say.
- While `GET /catalog/compare` loads or fails, the three columns say so and the comparison still works. Not tested yet is never shown before the
  answer is there.

## Options, help, docs

- `GET /options`: `values.catalogProposalKinds` and `values.catalogProposalStatuses`. Notes and reasons use `limits.catalog.maxReason`, IDs `maxUnitId`.
- Help (ⓘ) in English and Thai: Model data approvals (new), run page, New test run, model page (Classes), Compare, AC models, completing a plan,
  notifications. None of them speaks of function results, of linking old runs or of choosing units.
- `docs/architecture.md` (tables, lock order, right, evidence), `packages/database/CLAUDE.md` and root `CLAUDE.md` (migrations, counts), `docs/CHECKPOINT.md`,
  `PENDING.md`. The manuals get Server features and this round together.
- OpenAPI texts for the new routes. Services: `services/catalog-proposals.ts` and `services/run-unit.ts`; query keys under `qk.catalog` and the runs.

## Rights

| Action                                         | Admin | Lead of the run's project | Manager of the run's project | Lead or manager of another project | Tester of the run's project | Tester of another project | Developer, viewer, server team | Technician |
| ---------------------------------------------- | ----- | ------------------------- | ---------------------------- | ---------------------------------- | --------------------------- | ------------------------- | ------------------------------ | ---------- |
| Read requests, history, earlier tests (masked) | yes   | yes                       | yes                          | yes                                | yes                         | yes                       | yes                            | no (403)   |
| Record, change or remove the unit of a run     | yes   | yes                       | no (403)                     | no                                 | yes                         | no                        | no                             | no         |
| Send a request that names this run             | yes   | yes                       | no (404)                     | no (404)                           | yes                         | no (404)                  | no (403)                       | no (403)   |
| Withdraw the own request                       | yes   | yes                       | yes                          | yes                                | yes                         | yes                       | no (403)                       | no (403)   |
| Approve, edit before approving, reject         | yes   | yes                       | yes                          | yes                                | no (403)                    | no (403)                  | no (403)                       | no (403)   |
| See sender, note and reason                    | yes   | yes                       | yes                          | yes                                | yes                         | own only                  | members of the project only    | no         |
| See project, plan, environment and link        | yes   | yes                       | yes                          | no                                 | yes                         | no                        | members of the project only    | no         |
| Complete a plan with the warning               | yes   | yes                       | no                           | no                                 | yes                         | no                        | no                             | no         |

Server team is an account with only the flag. "no" on a project route is the answer of today (403 or 404). A manager who is no tester changes the record directly.

## Acceptance

### 7a

1. The rights table on the API for every new route, with a session and with an API token. A `runId` without `execute` gives 404, also for a
   manager of that project.
2. The database refuses a second waiting request with the same class and IDs, a rejection without a reason and a correction without the wrong set. Two
   people who send the same IDs at once get one request and one 409.
3. A correction and a new set from the Classes tab, both kinds, in the browser as a tester. The class keeps its set until approval. The named
   run does not change, before or after the decision.
4. Approve each kind; change the kind, an ID, the label, the start; tick a second class. The request still shows what was sent, and the
   history shows what was saved, by whom, with its run.
5. Approving a request that says Final on an existing Develop set succeeds and does not change its label; the page said so before and offers Change to Final after.
6. The set was typed or imported meanwhile: approval only links and writes no period. A correction to the IDs of a previous set does correct the record. The class got another set meanwhile: 409, then
   approve or reject. A start before the current one is refused, names the period, and passes after the date is changed.
   A retired class refuses a new set and can be rejected.
7. Two leads decide at once: one wins, the other sees who. A rejection without a reason is refused. The sender withdraws; another tester cannot.
8. Evidence on the list, one request, the model page, the history and the notification for: member, admin, lead of another project, tester of another project,
   viewer, server team, sender who left the project; and after the run and after the project is deleted. The response body itself
   holds nothing hidden.
9. The history has one entry per event in the right view, no row reads "Class" by mistake, and an open import preview survives a new request but not
   an approval that changed a set.
10. Leads and managers of the run's project get one notice, the sender one after the decision, the person who acted none. In both languages.
11. The menu entry and count for each role; the count falls after a decision. A tester sees no count.
12. A class with a request cannot be deleted: 409, never 500, and no Delete in the menu.

### 7b

13. Every line of the matching table has a test, with an ID not read (two equal partial readings join, and show no false difference after approval), an ID the record lacks, a set of another class, a previous set, a class without
    IDs and a corrected-away set. An empty place never removes a recorded ID.
14. A run with other IDs asks why. Both answers create one waiting request of the matching kind; "I typed it wrong" saves nothing. Run, link, environment
    and request are saved together or not at all. Two new runs with the same class and IDs at once join one request.
15. The label: Develop set; Final set; test date before the set became Final; a run with results. A request read as Develop and approved after the
    set became Final stays Develop. Back to Develop makes its Final runs Develop, keeps `label_read`, and the run says it. Change to Final
    changes no run.
16. After correcting EE-2261 to EE-2216 on ACU50X a run in a completed plan shows EE-2261 as recorded, is linked to the right set and says who corrected
    it and when. Its `test_runs` row, signatures and Excel report are the same as before, byte for byte in the cells. The same through an approval, a direct
    correction and an Excel import.
17. A correction of one class moves only its runs. A set that a run of another class still uses is not marked as corrected away. Correcting back clears
    the line on the run.
18. A copy and a re-run have the class and no confirmed IDs; the source IDs are offered. They wait in no list, link no set and count nowhere until
    confirmed. Copies of a copy, of a deleted source and of a retired class work as written.
19. Changing the reading of the last run withdraws its request; a request with a second run stays. Withdraw with a reading of another person on it
    is refused. Deleting the run or its plan leaves the request, which can be decided.
20. Environment: empty rows are filled, typed text stays with a warning, no row is added, a copied old ID is replaced after confirming. Signatures are
    cleared only when a row changed. An approval changes no environment.
21. **Exports of old runs and of runs without a unit** (test report, topic summary, test plan with Device under test, results) are the same before and after
    this round, compared cell by cell on the demo data. Controlled forms match their templates. With a unit only the environment text can differ.
22. Two runs that differ only in the Wi-Fi adapter are linked to one set; no period closes.
23. A completed plan refuses every change of a unit and shows no action. Completing names the runs of acceptance 18 and 19, and can go on. A plan where no run has a unit
    completes with the question of today.
24. Old and new runs without a unit look and work as before, on the run page, in the lists, copy, re-run, JUnit import and Excel import. A viewer sees the unit without actions.
25. Saving a unit, or deleting its run or plan, while a lead approves, corrects, retires or imports the same class gives a clear answer, never a 500 or a deadlock.

### 7c

26. The counting rule: waiting, rejected, copied and only blocked runs are no earlier test; same IDs in another class are not; NG, in progress, completed with open cases, N/T and
    condition read right. Order with equal and missing dates. The app version before, on and after its release day and without a release.
27. Compare shows runs of the own project with a link and others without, with suite and evidence number; two runs with the code RUN-11 can be told apart. The outsider's
    answer has no sender, note, project or plan. There is no suggestion. A waiting ID changes no group.
28. "Used in n runs" equals its list and the number that a refused delete names. "Tested in" and Compare name the same runs for one class and set.
29. AC models: the waiting number, the filter and the page of approvals agree.
30. With 300 models of 4 classes and 2,000 runs with a unit, Compare and AC models answer a quick view within 200 ms on the test machine (first rows), and
    `GET /catalog/compare` is one round of queries whatever the number of units. Measured and written down.

### All slices

31. No text speaks of function or server results, linking an old run or choosing units. Every page beside its picture in Thai and English at 1440
    and 1280 px, with every difference listed. Every action works with the keyboard and no state is told by colour alone.

## Interpreted, tell the owner

1. **Read in run and a note are required** when a tester sends a request from the Classes tab (picture 3c). The plan also allowed a request without a run.
   In a run the note stays optional (picture 10).
2. **A lead who reads other IDs in a run also sends a request** and may approve it at once, instead of a second, silent way to change the record.
3. **An ID left empty means "not read".** It never links a set by itself and never removes a recorded ID.
4. **The evidence number is that of the run**, so one run has one number everywhere. The plan spoke of the id of each row.
5. **SW ID or EEPROM ID without a side means indoor** when the environment is filled, as in the workbook. A label "Software" alone is not filled.
6. **A copied SW/EEPROM text is replaced** when the new unit is confirmed, if it is exactly the old reading. Typed text is never replaced.
7. **A re-run without the environment copies no unit.**
8. **A run can join the request of somebody else.** That person then cannot withdraw it alone.
9. **The approver sees one list, Waiting for approval**, because All open and To review would show the same or nothing until round 8.
10. **Other environment fields stay in Edit test run.** Picture 10c edits them together with the unit.
11. **Completing a plan names runs without a unit only when another run of it has one**, so projects that test no AC units are never asked.
12. **A class counts as tested only by its own runs**, also when another class has the same four IDs (as in picture 8).
13. **"Test build"** is worked out from the release day of the app version, and changing the version of a release later changes what Compare shows.
14. **A request keeps its class from being deleted for good**, also after it was rejected, because it is part of the history.
15. **Edit before approving** has no picture; it reuses the fields of Correct an ID. A picture can be made first if he wants one.
