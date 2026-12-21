# Reports release summary

The Reports page opens on "Release summary": the quality gate verdict for one release (READY to release or NOT READY) with the four criteria, four tiles (Test progress, Defects found, Open Critical / Major, Closure rate), defect charts, and a toolbar to choose the release, the builds and the statuses that are not counted, with Print / PDF and Excel.

Approved mockup to compare with: `docs/mockups/approved-queue/A20-Release-summary-EN.png` (TH: `-TH`).

## Sub-features

- `release-gate` the "Quality gate · release v1.0" card with the verdict badge and "N of 4 criteria met".
- `release-criteria` four cards: Open Critical, Open Major, Cases executed, Pass rate, each passed or failed.
- `release-tiles` the four stat tiles with the numbers of the release.
- `release-scope` toolbar: Release picker, "Builds: All 3", "Not counted: Rejected (1)".
- `release-export` Print / PDF and Excel buttons.

## How to get to it (user POV)

- Sidebar `Reports`; "Release summary" is the first tab.
- Open `/projects/1/reports?tab=release`.

## Driving it with drive.cjs

Preconditions:

- Launch is `READY`; the demo release `v1.0` has three builds and 15 defects, so the gate reads NOT READY.

- **Open.** `d.go(page,'/projects/1/reports?tab=release')`. The tab `Release summary` (Thai: สรุป release) is selected.
- **Gate.** Text "NOT READY" (Thai: ยังไม่พร้อมปล่อย) with "1 of 4 criteria met", the cards `Open Critical = 0 passed` and the other three failed in the demo.
- **Tiles.** "Test progress", "Defects found 15", "Open Critical / Major", "Closure rate".
- **Scope.** `getByLabel('Release')` shows `Release v1.0`; `Builds: All 3`.
- **Read back.** The numbers are the API's: `d.api(page,'GET','/projects/1/reports/release-summary?releaseId=1')` returns `defects.found` (15 in the demo), `defects.closed` (5), `defects.closureRate` and `gate.criteria[]` with `passed` per criterion. The tiles and the cards show the same numbers.
- **Proof.** `d.shot(page,'f4-en-release-summary')` (`fullPage` for the charts) and the read-back values; compare with the mockup.

## Gotchas

- Percentages and dates depend on the seed run; compare layout and labels with the mockup, not numbers.
- The tab list scrolls horizontally on narrow widths; at 1440 px the last tabs are cut off but still reachable.
- If a project has no releases the page shows "No releases yet" instead; the demo project has one.
- The Excel and Print / PDF buttons download or open a print view: this recipe only checks they are present, not their files (not proved).
