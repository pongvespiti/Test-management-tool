# Design: choose the units to test, and leave out what was already tested

Status: **approved by the owner** (2026-12-21), including section 7. No code before mockup v4.1 is approved too.
Part of the product catalog: [plan](../plans/2026-12-21-model-catalog.md),
[ADR-011](../../adr/011-system-wide-product-catalog.md). Where this document and section 4.4 of the
plan differ, this document wins; the plan is updated together with mockup v4.1.

## 1. Why

The team tests AC units from several markets. A TH model and a VN model can be different models that
carry the same SW number. When the TH model was already tested and both have the same functions,
testing the VN model again adds little. Today nobody can see this, because the numbers are looked up
with a tool during a test and are not kept in one place.

**Goal:** when choosing units for a test plan, show for each unit whether its SW number was already
tested, on which model and with which app version, so the lead can leave it out with a kept reason.

**Not a goal:** leaving units out automatically, making the unit list for a whole release, or choosing
test cases per unit.

**It has failed if** a unit is left out and nobody can later see why, or if "can be left out" is shown
when a function differs.

## 2. Approaches

| Approach                                      | For                                                      | Against                                                                     |
| --------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| **1. Start from the test plan (picked)**      | The app version is known; the reason is kept in the plan | Needs a plan first                                                          |
| 2. Start from Compare SW/EEPROM               | Works before a plan exists                               | The app version is picked by hand; one more step to send the list to a plan |
| 3. The system lists units for a whole release | Fewest clicks                                            | Largest work; mostly "Must be tested" until the SW numbers are filled in    |

The owner picked approach 1. Approach 3 can be added on top of it later.

## 3. What the user sees

### 3.1 Test plan: "Choose units to test"

```
Test plan > Choose units to test              App version: 1.1.8
Market [VN x]   SW/EEPROM [SW-4120 x]   Compare with: all markets

Unit          SW indoor  Already tested                       Suggestion
ACV25N (VN)   SW-4120    ACT25H (TH), RUN-11, 17 Dec, 1.1.8   Can be left out
              EEPROM differs. Functions: same 37 of 37  [Compare functions]
                                                      [Leave out] [Test it]
ACV50N (VN)   SW-4090    ACT50H (TH), RUN-7, 1.1.7            Please consider
              Tested with an older app version
ACV35N (VN)   SW-4150    Not tested yet                       Must be tested

In this plan: to test 2, left out 1
```

- The market filter takes several markets. It chooses which units are listed; the search for earlier
  tests always covers every market.
- The suggestion is text with an icon, not colour alone, and always has its reason under it.
- The filters look through the whole catalog. Only units the lead decided on are saved in the plan.
- Nothing is chosen in advance. The lead presses Leave out or Test it for each unit, or ticks several.
- Leaving out a unit marked "Can be left out" fills in the reason. In every other case the lead must
  type a reason.
- A unit that was left out stays in the plan's list: "Left out, uses the result of ACT25H, RUN-11,
  app 1.1.8", with who decided and when. The lead can put it back while the plan is open.

### 3.2 Compare functions

Opens from the list above and from Compare SW/EEPROM. Rows are the functions, columns are the units.
It starts with "Only differences", with a switch to all functions, App / Remote, and Spec / Test
result. Server features are a separate last group. The last line reads "Same in N of 37".

### 3.3 Catalog pages

- **Function support** and **AC models** get the same two filters: market (several) and SW/EEPROM
  number. With a number, each row shows which classes match and whether it is the indoor or outdoor
  one, and a line says how many classes have no number recorded and so cannot be found.
- **Compare SW/EEPROM** stays as a page to look things up without a plan. It shows what was tested,
  with the app version, but gives no suggestion because it does not know the target version.

## 4. Rules

An **earlier test** is a run linked to a unit whose indoor SW number, as read in that test, is the
same as the number of the unit being chosen. Corrected numbers replace misread ones, and a reading
that is waiting for approval or was rejected does not count.

An earlier test is **clean** when every case has a result, each is OK or N/A, at least one is OK, and
the run is not judged Not pass. NG, Blocked, N/T, OK with condition or an untested case make it not
clean.

The first line that fits gives the suggestion. All reasons that apply are listed.

| Order | Suggestion      | When                                                                                                                                     |
| ----- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Must be tested  | The unit has no indoor SW number recorded                                                                                                |
| 2     | Please consider | No earlier test, but a unit with the same number and the same functions is on the "to test" list of this plan                            |
| 3     | Must be tested  | No earlier test                                                                                                                          |
| 4     | Must be tested  | No tested unit with this number has the same functions: at least one differs, in the spec or in a test result (App or Remote)            |
| 5     | Please consider | The spec of a function is blank on either side, or a test result of the tested unit differs from its spec                                |
| 6     | Please consider | No clean earlier test with the app version of this plan (an older version is named)                                                      |
| 7     | Please consider | Any earlier test of this number with the app version of this plan is not clean, also on another unit                                     |
| 8     | Please consider | Both outdoor SW numbers are recorded and they differ                                                                                     |
| 9     | Please consider | A server feature works out differently at the app version of this plan, each unit in its own markets, or is not recorded for one of them |
| 10    | Please consider | The set became Final after the test and its change points are not reviewed, or one says Test again                                       |
| 11    | Can be left out | Everything else                                                                                                                          |

- **Which earlier test is the evidence:** the newest clean test with the app version of this plan, among
  the units whose functions are the same. If there is none, the newest test of a unit with the same
  functions; if there is none either, the newest test. The others open from "N more". A failed one is
  never hidden: line 7 names it.
- **Server features** are compared by their value (on, off, not recorded), not by market name. A TH unit
  and a VN unit that both have the feature on are the same.
- **Different EEPROM, or an outdoor number not recorded,** is a notice. It does not change the
  suggestion.
- **The unit used as evidence must really have been tested.** A unit that was left out is never
  evidence for another one.
- The suite of the earlier test is always shown, because a unit may have been tested with only one
  suite. The lead judges whether that is enough.
- Adapter generation and adapter firmware of the earlier test are shown as information only.
- A decision is for the class in all its markets, not for one market.

**After the decision.** The system never changes a decision. While the plan is open, a left-out unit
shows "Check again" with the reason when its suggestion would now be worse: a new NG, a deleted run, a
corrected number or spec, or the unit in the same plan that stands for it was removed, left out or
failed. Completing a plan that has "Check again" gives a warning, not a stop. A completed plan stays as
it was.

## 5. Where the data comes from

- **App version of a plan** is the version of its release; one release is one app version, and its
  builds belong to that version. A release name is free text today, so a release gets an optional link
  to the app version list, proposed when the names match. If the release has no version, the page asks
  the lead for it and saves it on the release. A plan without a release never shows "Can be left out".
- **App version of a run** is the version of its plan's release.
- **Runs made before the catalog** have no link to a unit, so on the first day nothing counts as
  tested. A lead may link an old run to a unit, also in a completed plan, and must enter the SW number
  that was read in that test; the system does not fill in today's number. The link is stored beside the
  run; the run, its report and its signatures do not change. It reads "Linked later" with name and date.
- **Decision.** `test_plan_units` in the plan gets the decision (test, left out), the evidence run
  with text copies of its details or the unit of the same plan that stands for it, the suggestion and
  reasons at that moment, the typed reason, who and when. This replaces the `covers` column.

## 6. Who may do what

- Deciding is for the lead of the project and the admin (`managePlanUnits` in the plan). Everybody who
  can read the plan sees the list and the reasons.
- When the earlier test is in a project the user cannot open, they see the model, SW number, app
  version, date, suite, run code and suggestion, but no project name, plan, document number or link.
  This also holds for the details kept with the decision.

Added by the owner on 2026-12-22:

- The four SW/EEPROM IDs of a unit are catalog data, so everybody may see and compare them, also when the
  unit was tested in another project.
- The plan remembers every market that was in the filter when a decision was saved. That is how it knows
  how many units are not decided yet.
- After "Check again", _Keep left out_ is a new decision and needs a newly typed reason.
- When several units are ticked, one reason is enough. It is saved with each unit.

## 7. Calls made while writing, for the owner to check

1. OK with condition and N/T in the earlier test give "Please consider", like NG and Blocked.
2. Outdoor SW numbers that differ give "Please consider". The workbook has only indoor numbers, so a
   missing outdoor number is only a notice.
3. A server feature that differs (it can be on in TH and off in VN) gives "Please consider".
4. The EEPROM rule also holds for one model: if only its EEPROM changes, a test with the same SW still
   counts here. The function results in the catalog stay with the old set.
5. A lead may link old runs to units, so that earlier tests can be used from the first day.
6. A unit is left out for all its markets, not for one of them.
7. The page shows which suite was tested but does not compare test cases.

## 8. Left to the builder

Component split, query shape, page size (from the backend), and exact wording within the terms above.
The suggestion is one pure function in `packages/shared` with a test for every line of the table.

## 9. Build order

This page needs the app version list, server features, run links, test results and change points, so it
is built after those rounds of the plan. Filters and Compare functions can come earlier. Change points
are not in the plan yet; they are added when the plan is updated for v4.1.

## 10. Accepted when

1. TH tested OK on 1.1.8, VN has the same indoor SW and functions, plan is 1.1.8: Can be left out.
2. Same, but tested on 1.1.7: Please consider, naming 1.1.7.
3. Same, but one function differs: Must be tested, naming the function.
4. Same, but EEPROM differs: Can be left out, with a notice.
5. A left-out unit is never offered as evidence.
6. A tester can read the list but not decide.
7. A lead without access to the TH project sees no project name and no link to the run.
8. TH has a clean test and a newer NG on the same SW and version: Please consider, naming the NG run.
9. Every case of the TH run is N/T: Please consider.
10. ACT25H is on sale in TH and ACV25N in VN, and the server has the same features on for both: no
    "Please consider" because of the market.
11. Two units with the same number were tested; the newer one has other functions, the older one has the
    same: the older one is the evidence.
