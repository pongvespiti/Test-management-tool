# Product catalog mockups v4 (draft, waiting for owner approval 2026-12-21)

Plan: `docs/superpowers/plans/2026-12-21-model-catalog.md`. Decision record: `docs/adr/011-system-wide-product-catalog.md`. Drawn with fictional data. The approved decisions behind them:

Three levels of thinking, two of which users see as a hierarchy:

- MODEL = the code with `**`, e.g. ACU**X (one row pair in the workbook). Shared by all projects (system-wide catalog).
- CLASS (Thai: คลาส) = a size inside the model: ACU25X, ACU35X, ACU50X.
- CONFIGURATION = one set of 4 IDs (SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor), unique on the 4 values. A class uses a configuration for a period (from / to), history kept. Label "Develop" or "Final": new models may run non-final firmware; results on Develop do not count as final.

Function support (unit functions: modes, special modes, swing ...):

- Control paths App and Remote stay separate.
- DECLARED SPEC per model x path x function, from the workbook: O = Read/Write, triangle = Read only, X = Not supported, blank = Spec not known yet. Never overwritten by a test.
- TESTED RESULT per configuration x model x path x function: Supported / Not supported / Not verified (nothing tested, spec shown beside it) / Planned. Comes from a run and records which run.
- Tested = spec -> "Confirmed" with run key. Tested differs from spec -> flag "Differs from spec", goes to lead/manager review: unit bug (create defect) or spec wrong (correct spec).
- Same configuration with different results in two models -> warning only, both kept.
- Do not show O/X/triangle glyphs as the status on screens (only as a legend in the import screen). Status never by colour alone.

App support (per MODEL, not per class): two independent facts

- Market status: New / Current / Discontinued (class may override if it differs).
- App status: Supported since vX / Planned for vX / Not planned. All combinations valid, e.g. Current + Planned for 1.1.8.
- The planned version can be moved later or earlier, with a history of who/when/from/to/reason. Versions come from one system-level app version list (admin/lead/manager maintain it), NOT the per-project Release.

Server features (third source, separate from unit and app): Energy monitoring, Air card, GPS Interlock, Service linkage; list is editable.

- Stored per CLASS (as the server registers it), shown rolled up per model; "Some classes" (บางคลาส) when classes differ. Structure must allow keying by configuration later.
- Optional market on each enablement; filter by market when viewing.
- "On from app version" (off in 1.1.7, on in 1.1.8), also for older models. History kept.
- Tester can record "works / does not work in RUN-x"; if it disagrees with the server value show "Test differs from server", never change the server value.

Permissions (all changes keep who, when, before, after):

- Admin: everything.
- Lead or Manager of ANY project: edit and approve everything in the catalog.
- Server team: NEW SYSTEM-LEVEL FLAG set by an admin (same pattern as isTechnician). Edits server features on/off per class or whole model, market, app version; adds/renames features; may only Retire a used feature, never delete. No approval needed. Read-only on everything else.
- Tester: proposes a configuration read during a run and proposes corrections; waits for lead/manager approval. Records test findings.
- Viewer: read only.
- Wrong IDs can be corrected through a proposal + lead/manager approval, edit history visible. Runs that used the wrong record must stay traceable.

Compare SW/EEPROM: group classes by same SW + same EEPROM, or same SW + different EEPROM, suggest one unit per group; suggestion only, lead decides; "Use in test plan" adds the units to the plan as a list (does not create runs). Unrecorded IDs are never "covered". Cross-model warning when functions differ.

Import from Excel, repeatable: preview first; workbook has IDs for one class only (reference class, admin/lead can change which); if workbook and typed IDs conflict the person importing picks; a model missing from a later file is only flagged; a class not in the size list is a warning; blank cell never erases a known value silently.

A run must identify the exact configuration used (snapshot on the run + link).

Deliberately out of scope: requirements/test-case links per function, new project roles.

Hard rules: no company names, real model names or real people. Use ACU**X, ACK**D, FAM-xx, SW-4120, EE-2214, MK-B, Demo Lead, Demo Tester, Demo Server. Never open or quote the lab workbook. English for repo files.
